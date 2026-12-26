import asyncio
from types import SimpleNamespace

from sqlalchemy import func, select

from app import google
from app.config import config
from app.models import Movie, User
from app.recommend import recommend


async def test_search_matches_title_cast_and_genre_and_treats_symbols_as_text(guest):
    async def find(q):
        return (await guest.get("/api/movies", params={"q": q})).json()

    assert (await find("copper"))["movies"][0]["title"] == "Copper Sky"
    both = await find("ruby science")
    assert both["total"] > 0
    assert all("Science Fiction" in m["genres"] for m in both["movies"])
    assert (await find(".*"))["total"] == 0
    assert (await find("("))["total"] == 0
    assert (await find("%"))["total"] == 0


async def test_genre_filter_and_film_page(guest, me):
    scary = (await guest.get("/api/movies?genre=Horror&limit=48")).json()
    assert 0 < scary["total"] < 39
    assert all("Horror" in m["genres"] for m in scary["movies"])
    assert "Horror" in (await guest.get("/api/movies/genres")).json()["genres"]
    await me.put("/api/me/ratings/blackout-raga", json={"value": 4})
    page = (await me.get("/api/movies/blackout-raga")).json()
    assert (page["movie"]["director"], page["myRating"], page["progress"]) == ("Anitha Gowda", 4, None)
    assert len(page["similar"]) == 6
    assert all(set(m["genres"]) & {"Drama", "Romance"} for m in page["similar"])
    assert (await guest.get("/api/movies/blackout-raga")).json()["myRating"] is None


async def test_pages_do_not_overlap_and_bad_queries_are_refused(guest):
    slugs = []
    for page in (1, 2):
        reply = await guest.get("/api/movies", params={"limit": 10, "sort": "rating", "page": page})
        slugs += [m["slug"] for m in reply.json()["movies"]]
    assert len(set(slugs)) == 20
    assert (await guest.get("/api/movies?limit=5000")).status_code == 400
    assert (await guest.get("/api/movies/nope")).json()["error"] == "We could not find that film"


async def test_ratings_replace_each_other_and_the_total_survives_a_rush(me, sign_up, db):
    async def total():
        row = await db.execute(select(Movie.rating_count, Movie.rating_sum).where(Movie.slug == "freight"))
        await db.rollback()
        return row.one()

    async def rate(person, value):
        return (await person.put("/api/me/ratings/freight", json={"value": value})).status_code

    count, stars = await total()
    assert [await rate(me, 2), await rate(me, 5), await rate(me, 9)] == [204, 204, 400]
    assert await total() == (count + 1, stars + 5)
    crowd = [await sign_up() for _ in range(6)]
    assert await asyncio.gather(*(rate(person, 3) for person in crowd)) == [204] * 6
    assert await total() == (count + 7, stars + 23)
    # The same person tapping several stars at once still counts once.
    assert set(await asyncio.gather(*(rate(crowd[0], value) for value in (1, 2, 4)))) == {204}
    assert (await total())[0] == count + 7


async def test_watchlist_progress_and_recommendations_follow_what_someone_does(me):
    assert (await me.get("/api/me/home")).json()["recommended"] == []
    for _ in range(2):
        assert (await me.put("/api/me/watchlist/mango-season")).status_code == 204
    assert len((await me.get("/api/me/watchlist")).json()["movies"]) == 1
    await me.put("/api/me/ratings/house-of-small-hours", json={"value": 5})
    assert (await me.put("/api/me/progress/freight", json={"seconds": 10, "duration": 40})).status_code == 204
    past_end = await me.put("/api/me/progress/freight", json={"seconds": 90, "duration": 40})
    assert past_end.json()["error"] == "That is past the end of the film"
    home = (await me.get("/api/me/home")).json()
    assert (home["continueWatching"][0]["slug"], home["continueWatching"][0]["progress"]) == ("freight", 0.25)
    assert "house-of-small-hours" not in [m["slug"] for m in home["recommended"]]
    assert any("Horror" in m["genres"] for m in home["recommended"][:5])
    await me.put("/api/me/progress/freight", json={"seconds": 40, "duration": 40})
    assert (await me.get("/api/me/home")).json()["continueWatching"] == []


def test_disliked_films_push_similar_ones_out():
    films = [
        SimpleNamespace(id=i, title=i, genres=[genre], actors=[], director=i, popularity=50)
        for i, genre in [("a", "Horror"), ("b", "Comedy"), ("c", "Horror"), ("d", "Comedy")]
    ]
    assert [(film.title, because) for film, because in recommend(films, {"a": -1.5, "b": 1.5})] == [("d", "b")]


async def test_streaming_needs_an_account_and_supports_seeking(guest, me):
    assert (await guest.get("/api/stream/freight")).status_code == 401
    part = await me.get("/api/stream/freight", headers={"range": "bytes=100-199"})
    assert part.status_code == 206
    assert part.headers["content-type"] == "video/mp4"
    assert len(part.content) == 100


async def test_google_sign_in_takes_over_an_unproven_password_account(guest, sign_up, db, monkeypatch):
    squatter = await sign_up()
    email = squatter.user["email"]

    def verify(token):
        if token == "forged":
            raise ValueError("bad signature")
        return {"sub": f"google-{token}", "email": email, "email_verified": token != "unverified", "name": "Owner"}

    async def google_sign_in(token):
        return (await guest.post("/api/auth/firebase", json={"idToken": token})).status_code

    assert await google_sign_in("good") == 404
    config.firebase = {"projectId": "p"}
    monkeypatch.setattr(google, "verify", verify)
    assert [await google_sign_in(t) for t in ("forged", "unverified")] == [401, 401]
    assert (await squatter.get("/api/auth/me")).json()["user"]
    assert await google_sign_in("good") == 200
    assert (await squatter.get("/api/auth/me")).json()["user"] is None
    login = {"email": email, "password": "password123"}
    assert (await guest.post("/api/auth/login", json=login)).status_code == 401
    assert await google_sign_in("good") == 200
    assert await db.scalar(select(func.count()).select_from(User).where(User.email == email)) == 1
