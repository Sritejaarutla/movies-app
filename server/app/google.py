import asyncio
from typing import Annotated

from fastapi import APIRouter, Response
from google.auth.exceptions import GoogleAuthError
from google.auth.transport import requests
from google.oauth2 import id_token
from pydantic import BaseModel, Field
from sqlalchemy import select

from .auth import start_session
from .config import config
from .db import Db
from .errors import ApiError
from .models import User
from .users import public_user

router = APIRouter(prefix="/auth", tags=["accounts"])


class FirebaseBody(BaseModel):
    idToken: Annotated[str, Field(min_length=1, max_length=5000)]


def verify(token: str) -> dict:
    """Checks a Firebase token's signature, expiry and project against Google's public keys."""
    project = config.firebase["projectId"]
    claims = id_token.verify_firebase_token(token, requests.Request(), audience=project)
    if claims.get("iss") != f"https://securetoken.google.com/{project}" or not claims.get("sub"):
        raise ValueError("Wrong issuer")
    return claims


@router.post("/firebase")
async def firebase(body: FirebaseBody, response: Response, db: Db):
    if not config.firebase:
        raise ApiError(404, "Google sign-in is not set up on this server")
    try:
        claims = await asyncio.to_thread(verify, body.idToken)
    except (ValueError, GoogleAuthError):
        raise ApiError(401, "Google sign-in failed. Please try again.") from None
    if not claims.get("email") or not claims.get("email_verified"):
        raise ApiError(401, "That Google email is not verified")
    uid, email = claims["sub"], claims["email"].lower()

    user = await db.scalar(select(User).where(User.firebase_uid == uid))
    if not user:
        # Password sign-ups never prove they own the email. When Google does prove
        # it, the old password and sessions stop working, so nobody can register
        # someone else's address first and keep access to the account.
        user = await db.scalar(select(User).where(User.email == email).with_for_update())
        if user:
            user.firebase_uid, user.password_hash = uid, None
            user.token_version += 1
        else:
            user = User(name=claims.get("name") or email.split("@")[0], email=email, firebase_uid=uid)
            db.add(user)
        await db.commit()
    start_session(response, user)
    return {"user": await public_user(db, user)}
