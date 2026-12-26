import re
from typing import Annotated, Literal

from fastapi import APIRouter, Query
from pydantic import BaseModel

from .auth import Visitor
from .db import db
from .errors import ApiError
from .recommend import similarity

router = APIRouter(prefix="/movies", tags=["films"])
CARD = ("slug", "title", "year", "runtime", "certificate", "genres", "overview", "art", "language", "ratingCount")
AVERAGE = {"$divide": ["$ratingSum", {"$max": ["$ratingCount", 1]}]}
SORTS = {
    "popular": {"popularity": -1, "_id": 1},
    "newest": {"year": -1, "popularity": -1, "_id": 1},
    "title": {"title": 1, "_id": 1},
    "rating": {"average": -1, "ratingCount": -1, "_id": 1},
}


class Filters(BaseModel):
    q: Annotated[str, Query(max_length=80)] = ""
    genre: Annotated[str, Query(max_length=30)] = ""
    sort: Literal["popular", "newest", "title", "rating"] = "popular"
    page: Annotated[int, Query(ge=1, le=1000)] = 1
    limit: Annotated[int, Query(ge=1, le=48)] = 24


def card(movie: dict) -> dict:
    count = movie["ratingCount"]
    rating = round(movie["ratingSum"] / count, 1) if count else None
    return {"id": str(movie["_id"]), **{key: movie[key] for key in CARD}, "rating": rating}


async def find_movie(slug: str) -> dict:
    movie = await db.movies.find_one({"slug": slug})
    if not movie:
        raise ApiError(404, "We could not find that film")
    return movie


@router.get("")
async def search(filters: Annotated[Filters, Query()]):
    match: dict = {"genres": filters.genre} if filters.genre else {}
    # Every word has to match somewhere, so "meera thriller" narrows the search.
    if words := filters.q.split():
        match["$and"] = [
            {"$or": [{field: {"$regex": re.escape(word), "$options": "i"}} for field in ("title", "genres", "director", "cast", "language")]}
            for word in words
        ]
    total = await db.movies.count_documents(match)
    found = await db.movies.aggregate([
        {"$match": match},
        {"$addFields": {"average": AVERAGE}},
        {"$sort": SORTS[filters.sort]},
        {"$skip": (filters.page - 1) * filters.limit},
        {"$limit": filters.limit},
    ])
    return {
        "movies": [card(m) async for m in found],
        "total": total, "page": filters.page, "pages": -(-total // filters.limit),
    }


@router.get("/genres")
async def genres():
    return {"genres": sorted(await db.movies.distinct("genres"))}


@router.get("/{slug}")
async def details(slug: str, user: Visitor):
    movie = await find_movie(slug)
    others = await db.movies.find({"_id": {"$ne": movie["_id"]}, "genres": {"$in": movie["genres"]}}).to_list()
    others.sort(key=lambda m: (similarity(movie, m), m["popularity"]), reverse=True)
    rating = progress = None
    if user:
        mine = {"user": user["_id"], "movie": movie["_id"]}
        rating = await db.ratings.find_one(mine)
        progress = await db.progress.find_one(mine)
    return {
        "movie": {**card(movie), "director": movie["director"], "cast": movie["cast"]},
        "similar": [card(m) for m in others[:6]],
        "myRating": rating and rating["value"],
        "progress": progress and {"seconds": progress["seconds"], "duration": progress["duration"]},
    }
