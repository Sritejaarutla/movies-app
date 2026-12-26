import os
import secrets
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[2]

# Variables that are already set win over the file. Tests never read it.
if os.getenv("APP_ENV") != "test":
    load_dotenv(ROOT / ".env")


class Config:
    def __init__(self):
        env = os.environ.get
        self.production = env("APP_ENV") == "production"
        self.demo = env("DEMO_MODE") == "true"
        self.host = env("HOST") or "127.0.0.1"
        self.port = int(env("PORT") or 4000)
        self.database_url = env("DATABASE_URL") or "postgresql://postgres:postgres@127.0.0.1:5432/movies_app"
        self.jwt_secret = env("JWT_SECRET") or ""
        # A real deployment must bring its own secret. Demo and development get a
        # random one per start, so there is never a known default to forge tokens with.
        if self.production and not self.demo and len(self.jwt_secret) < 32:
            raise SystemExit("Set JWT_SECRET to a random string of at least 32 characters")
        self.jwt_secret = self.jwt_secret or secrets.token_hex(32)
        self.cookie_secure = (env("COOKIE_SECURE") or str(self.production)).lower() == "true"
        self.trust_proxy = int(env("TRUST_PROXY") or 0)
        # Public web config from the Firebase console. Google sign-in stays hidden without it.
        project = env("FIREBASE_PROJECT_ID")
        self.firebase = {
            "projectId": project,
            "apiKey": env("FIREBASE_API_KEY"),
            "authDomain": env("FIREBASE_AUTH_DOMAIN") or f"{project}.firebaseapp.com",
        } if project and env("FIREBASE_API_KEY") else None


config = Config()
