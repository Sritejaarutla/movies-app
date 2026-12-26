"""Adds the catalogue: python -m app.seed"""
import asyncio

from pymongo import UpdateOne

from .auth import hash_password
from .catalogue import CATALOGUE
from .config import config
from .db import db
from .users import new_user


async def seed():
    """Adds missing films. Films that already exist keep their ratings."""
    await db.movies.bulk_write([UpdateOne({"slug": f["slug"]}, {"$setOnInsert": f}, upsert=True) for f in CATALOGUE])
    if config.demo:
        user = new_user("Demo", "demo@example.com", passwordHash=hash_password("demo-password"))
        await db.users.update_one({"email": user["email"]}, {"$setOnInsert": user}, upsert=True)


async def main():
    db.connect(config.mongo_uri)
    await seed()
    print(f"Catalogue ready: {await db.movies.count_documents({})} films")
    await db.close()


if __name__ == "__main__":
    asyncio.run(main())
