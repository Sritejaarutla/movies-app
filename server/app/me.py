from typing import Annotated

from fastapi import APIRouter
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert

from .auth import Member
from .db import Db, now
from .models import Movie, Progress, Rating, WatchlistItem
from .movies import card, find_movie
from .recommend import build_signals, recommend
from .users import watchlist_ids

router = APIRouter(prefix="/me", tags=["my films"])
FINISHED = 0.95


class RatingBody(BaseModel):
    value: Annotated[int, Field(ge=1, le=5, strict=True)]


class ProgressBody(BaseModel):
    seconds: Annotated[float, Field(ge=0, le=86_400)]
    duration: Annotated[float, Field(gt=0, le=86_400)]

    @model_validator(mode="after")
    def inside_the_film(self):
        if self.seconds > self.duration + 1:
            raise ValueError("That is past the end of the film")
        return self


@router.get("/home")
async def home(user: Member, db: Db):
    movies = list(await db.scalars(select(Movie)))
    ratings = await db.scalars(select(Rating).where(Rating.user_id == user.id))
    progress = list(await db.scalars(select(Progress).where(Progress.user_id == user.id).order_by(Progress.updated_at.desc())))
    by_id = {movie.id: movie for movie in movies}
    watching = [p for p in progress if p.seconds < p.duration * FINISHED]
    signals = build_signals(ratings, await watchlist_ids(db, user), progress)
    return {
        "continueWatching": [{**card(by_id[p.movie_id]), "progress": p.seconds / p.duration} for p in watching[:12]],
        "recommended": [{**card(movie), "because": because} for movie, because in recommend(movies, signals)],
    }


@router.get("/watchlist")
async def watchlist(user: Member, db: Db):
    saved = (
        select(Movie).join(WatchlistItem, WatchlistItem.movie_id == Movie.id)
        .where(WatchlistItem.user_id == user.id).order_by(WatchlistItem.created_at.desc())
    )
    return {"movies": [card(movie) for movie in await db.scalars(saved)]}


@router.put("/watchlist/{slug}", status_code=204)
async def save(slug: str, user: Member, db: Db):
    movie = await find_movie(db, slug)
    await db.execute(insert(WatchlistItem).values(user_id=user.id, movie_id=movie.id).on_conflict_do_nothing())
    await db.commit()


@router.delete("/watchlist/{slug}", status_code=204)
async def unsave(slug: str, user: Member, db: Db):
    movie = await find_movie(db, slug)
    await db.execute(delete(WatchlistItem).where(WatchlistItem.user_id == user.id, WatchlistItem.movie_id == movie.id))
    await db.commit()


@router.put("/ratings/{slug}", status_code=204)
async def rate(slug: str, body: RatingBody, user: Member, db: Db):
    # Locking the film makes ratings that arrive together take turns, so its
    # running total always equals the ratings in the table.
    movie = await find_movie(db, slug, lock=True)
    rating = await db.get(Rating, (user.id, movie.id))
    if rating:
        movie.rating_sum += body.value - rating.value
        rating.value = body.value
    else:
        movie.rating_sum += body.value
        movie.rating_count += 1
        db.add(Rating(user_id=user.id, movie_id=movie.id, value=body.value))
    await db.commit()


@router.put("/progress/{slug}", status_code=204)
async def save_progress(slug: str, body: ProgressBody, user: Member, db: Db):
    movie = await find_movie(db, slug)
    latest = {**body.model_dump(), "updated_at": now()}
    row = insert(Progress).values(user_id=user.id, movie_id=movie.id, **latest)
    await db.execute(row.on_conflict_do_update(index_elements=["user_id", "movie_id"], set_=latest))
    await db.commit()
