import asyncio
from typing import Annotated

from fastapi import APIRouter, Response
from google.auth.exceptions import GoogleAuthError
from google.auth.transport import requests
from google.oauth2 import id_token
from pydantic import BaseModel, Field
from pymongo import ReturnDocument

from .auth import start_session
from .config import config
from .db import db
from .errors import ApiError
from .users import new_user, public_user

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
async def firebase(body: FirebaseBody, response: Response):
    if not config.firebase:
        raise ApiError(404, "Google sign-in is not set up on this server")
    try:
        claims = await asyncio.to_thread(verify, body.idToken)
    except (ValueError, GoogleAuthError):
        raise ApiError(401, "Google sign-in failed. Please try again.") from None
    if not claims.get("email") or not claims.get("email_verified"):
        raise ApiError(401, "That Google email is not verified")
    uid, email = claims["sub"], claims["email"].lower()

    user = await db.users.find_one({"firebaseUid": uid})
    if not user:
        # Password sign-ups never prove they own the email. When Google does prove
        # it, the old password and sessions stop working, so nobody can register
        # someone else's address first and keep access to the account.
        user = await db.users.find_one_and_update(
            {"email": email},
            {"$set": {"firebaseUid": uid}, "$unset": {"passwordHash": ""}, "$inc": {"tokenVersion": 1}},
            return_document=ReturnDocument.AFTER,
        )
    if not user:
        user = new_user(claims.get("name") or email.split("@")[0], email, firebaseUid=uid)
        await db.users.insert_one(user)
    start_session(response, user)
    return {"user": public_user(user)}
