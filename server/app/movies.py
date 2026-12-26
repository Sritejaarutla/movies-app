from typing import Annotated, Literal

from fastapi import APIRouter, Query
from pydantic import BaseModel
from sqlalchemy import Float, case, cast, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from .auth import Visitor
from .db import Db
from .errors import ApiError
from .models import Movie, Progress, Rating
from .recommend import similarity

router = APIRouter(prefix="/movies", tags=["films"])

average = case((Movie.rating_count > 0, cast(Movie.rating_sum, Float) / Movie.rating_count), else_=0)
SORTS = {
    "popular": [Movie.popularity.desc()],
    "newest": [Movie.year.desc(), Movie.popularity.desc()],
    "title": [Movie.title],
    "rating": [average.desc(), Movie.rating_count.desc()],
}
SEARCHED = (Movie.title, Movie.director, Movie.language, func.array_to_string(Movie.genres, ","), func.array_to_string(Movie.actors, ","))


class Filters(BaseModel):
    q: Annotated[str, Query(max_length=80)] = ""
    genre: Annotated[str, Query(max_length=30)] = ""
    sort: Literal["popular", "newest", "title", "rating"] = "popular"
    page: Annotated[int, Query(ge=1, le=1000)] = 1
    limit: Annotated[int, Query(ge=1, le=48)] = 24


def card(movie: Movie) -> dict:
    return {
        "id": str(movie.id), "slug": movie.slug, "title": movie.title, "year": movie.year, "runtime": movie.runtime,
        "certificate": movie.certificate, "language": movie.language, "genres": movie.genres, "overview": movie.overview,
        "art": {"scene": movie.scene, "colors": movie.colors},
        "rating": round(movie.rating_sum / movie.rating_count, 1) if movie.rating_count else None,
        "ratingCount": movie.rating_count,
    }


async def find_movie(db: AsyncSession, slug: str, lock: bool = False) -> Movie:
    query = select(Movie).where(Movie.slug == slug)
    movie = await db.scalar(query.with_for_update() if lock else query)
    if not movie:
        raise ApiError(404, "We could not find that film")
    return movie


@router.get("")
async def search(filters: Annotated[Filters, Query()], db: Db):
    found = select(Movie)
    if filters.genre:
        found = found.where(Movie.genres.contains([filters.genre]))
    # Every word has to match somewhere, so "meera thriller" narrows the search.
    for word in filters.q.split():
        found = found.where(or_(*(column.icontains(word, autoescape=True) for column in SEARCHED)))
    total = await db.scalar(select(func.count()).select_from(found.subquery()))
    page = found.order_by(*SORTS[filters.sort], Movie.id).offset((filters.page - 1) * filters.limit).limit(filters.limit)
    return {
        "movies": [card(m) for m in await db.scalars(page)],
        "total": total, "page": filters.page, "pages": -(-total // filters.limit),
    }


@router.get("/genres")
async def genres(db: Db):
    names = select(func.unnest(Movie.genres).label("name")).distinct().subquery()
    return {"genres": list(await db.scalars(select(names.c.name).order_by(names.c.name)))}


@router.get("/{slug}")
async def details(slug: str, user: Visitor, db: Db):
    movie = await find_movie(db, slug)
    others = list(await db.scalars(select(Movie).where(Movie.id != movie.id, Movie.genres.overlap(movie.genres))))
    others.sort(key=lambda m: (similarity(movie, m), m.popularity), reverse=True)
    rating = await db.get(Rating, (user.id, movie.id)) if user else None
    progress = await db.get(Progress, (user.id, movie.id)) if user else None
    return {
        "movie": {**card(movie), "director": movie.director, "cast": movie.actors},
        "similar": [card(m) for m in others[:6]],
        "myRating": rating and rating.value,
        "progress": progress and {"seconds": progress.seconds, "duration": progress.duration},
    }
