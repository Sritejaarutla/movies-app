from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter
from pydantic import BaseModel, Field, model_validator
from pymongo import ReturnDocument

from .auth import Member
from .db import db
from .movies import card, find_movie
from .recommend import build_signals, recommend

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
async def home(user: Member):
    mine = {"user": user["_id"]}
    movies = await db.movies.find().to_list()
    ratings = await db.ratings.find(mine).to_list()
    progress = await db.progress.find(mine).sort("updatedAt", -1).to_list()
    by_id = {m["_id"]: m for m in movies}
    watching = [p for p in progress if p["seconds"] < p["duration"] * FINISHED and p["movie"] in by_id]
    signals = build_signals(ratings, user["watchlist"], progress)
    return {
        "continueWatching": [{**card(by_id[p["movie"]]), "progress": p["seconds"] / p["duration"]} for p in watching[:12]],
        "recommended": [{**card(movie), "because": because} for movie, because in recommend(movies, signals)],
    }


@router.get("/watchlist")
async def watchlist(user: Member):
    found = {m["_id"]: m async for m in db.movies.find({"_id": {"$in": user["watchlist"]}})}
    return {"movies": [card(found[i]) for i in reversed(user["watchlist"]) if i in found]}


@router.put("/watchlist/{slug}", status_code=204)
async def save(slug: str, user: Member):
    movie = await find_movie(slug)
    await db.users.update_one({"_id": user["_id"]}, {"$addToSet": {"watchlist": movie["_id"]}})


@router.delete("/watchlist/{slug}", status_code=204)
async def unsave(slug: str, user: Member):
    movie = await find_movie(slug)
    await db.users.update_one({"_id": user["_id"]}, {"$pull": {"watchlist": movie["_id"]}})


@router.put("/ratings/{slug}", status_code=204)
async def rate(slug: str, body: RatingBody, user: Member):
    movie = await find_movie(slug)
    # The old rating comes back atomically, so the running total stays right
    # even when the same person rates twice at once.
    old = await db.ratings.find_one_and_update(
        {"user": user["_id"], "movie": movie["_id"]},
        {"$set": {"value": body.value, "updatedAt": datetime.now(UTC)}},
        upsert=True, return_document=ReturnDocument.BEFORE,
    )
    change = {"ratingSum": body.value - (old["value"] if old else 0), "ratingCount": 0 if old else 1}
    await db.movies.update_one({"_id": movie["_id"]}, {"$inc": change})


@router.put("/progress/{slug}", status_code=204)
async def save_progress(slug: str, body: ProgressBody, user: Member):
    movie = await find_movie(slug)
    await db.progress.update_one(
        {"user": user["_id"], "movie": movie["_id"]},
        {"$set": {**body.model_dump(), "updatedAt": datetime.now(UTC)}}, upsert=True,
    )
