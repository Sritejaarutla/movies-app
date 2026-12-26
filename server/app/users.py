from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from .models import User, WatchlistItem


async def watchlist_ids(db: AsyncSession, user: User) -> list[UUID]:
    """Newest first."""
    newest = WatchlistItem.created_at.desc()
    return list(await db.scalars(select(WatchlistItem.movie_id).where(WatchlistItem.user_id == user.id).order_by(newest)))


async def public_user(db: AsyncSession, user: User) -> dict:
    saved = await watchlist_ids(db, user)
    return {"id": str(user.id), "name": user.name, "email": user.email, "watchlist": [str(i) for i in saved]}
