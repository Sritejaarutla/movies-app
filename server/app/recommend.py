"""Content-based recommendations.

Every rating, watchlist entry and watched film is a signal with a weight (a
5-star rating pulls towards similar films, a 1-star rating pushes away). Signals
add up to a taste profile over genres, directors and cast, and unseen films are
ranked by how well they match it, with popularity as a tie breaker.
"""
from collections import defaultdict
from math import sqrt

RATING_WEIGHT = {1: -1.5, 2: -0.75, 3: 0.25, 4: 1, 5: 1.5}
FEATURE_WEIGHT = {"genre": 1, "director": 1.4, "cast": 0.8}


def features(movie: dict) -> list[tuple[str, str]]:
    return [
        *(("genre", g) for g in movie["genres"]),
        ("director", movie["director"]),
        *(("cast", c) for c in movie["cast"]),
    ]


def similarity(a: dict, b: dict) -> float:
    own = set(features(a))
    return sum(FEATURE_WEIGHT[f[0]] for f in features(b) if f in own)


def build_signals(ratings=(), watchlist=(), progress=()) -> dict:
    signals = {movie: 0.6 for movie in watchlist}
    for p in progress:
        share = min(p["seconds"] / p["duration"], 1) if p["duration"] else 0
        signals[p["movie"]] = max(signals.get(p["movie"], 0), 0.3 + share * 0.5)
    for r in ratings:
        signals[r["movie"]] = RATING_WEIGHT[r["value"]]
    return signals


def recommend(movies: list[dict], signals: dict, limit: int = 12) -> list[tuple[dict, str]]:
    """Returns (film, title of the liked film it is closest to)."""
    profile = defaultdict(float)
    liked = []
    for movie in movies:
        weight = signals.get(movie["_id"], 0)
        if weight > 0:
            liked.append((movie, weight))
        for feature in features(movie):
            profile[feature] += weight
    if not liked:
        return []

    ranked = []
    for movie in movies:
        if movie["_id"] in signals:
            continue
        own = features(movie)
        match = sum(profile[f] * FEATURE_WEIGHT[f[0]] for f in own) / sqrt(len(own))
        if match > 0:
            ranked.append((match + movie["popularity"] / 200, movie))
    ranked.sort(key=lambda r: r[0], reverse=True)
    return [
        (movie, max(liked, key=lambda pair: similarity(pair[0], movie) * pair[1])[0]["title"])
        for _, movie in ranked[:limit]
    ]
