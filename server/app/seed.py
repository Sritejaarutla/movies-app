"""Adds the catalogue: python -m app.seed"""
import asyncio

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from .auth import hash_password
from .catalogue import CATALOGUE
from .config import config
from .db import database
from .models import Movie, User


async def seed(db: AsyncSession):
    """Adds missing films. Films that already exist keep their ratings."""
    await db.execute(insert(Movie).values(CATALOGUE).on_conflict_do_nothing())
    if config.demo:
        demo = {"name": "Demo", "email": "demo@example.com", "password_hash": hash_password("demo-password")}
        await db.execute(insert(User).values(**demo).on_conflict_do_nothing())
    await db.commit()


async def seed_if_empty():
    async with database.session() as db:
        if not await db.scalar(select(func.count()).select_from(Movie)):
            await seed(db)


async def main():
    database.connect(config.database_url)
    await database.migrate()
    async with database.session() as db:
        await seed(db)
        print(f"Catalogue ready: {await db.scalar(select(func.count()).select_from(Movie))} films")
    await database.close()


if __name__ == "__main__":
    asyncio.run(main())
