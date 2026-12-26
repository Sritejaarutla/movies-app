"""The tables."""
from datetime import datetime
from uuid import UUID

from sqlalchemy import CheckConstraint, Index
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base, Created, Id, belongs_to, now


class User(Base):
    __tablename__ = "users"
    id: Mapped[Id]
    name: Mapped[str]
    email: Mapped[str] = mapped_column(unique=True)
    password_hash: Mapped[str | None]  # empty for people who use Google
    firebase_uid: Mapped[str | None] = mapped_column(unique=True)
    token_version: Mapped[int] = mapped_column(default=0)  # raising it signs out every device
    created_at: Mapped[Created]


class Movie(Base):
    __tablename__ = "movies"
    # Genres and actors are plain lists of names, so they are arrays rather than
    # tables of their own. The GIN index keeps "films in this genre" fast.
    __table_args__ = (Index("ix_movies_genres", "genres", postgresql_using="gin"),)
    id: Mapped[Id]
    slug: Mapped[str] = mapped_column(unique=True)
    title: Mapped[str]
    year: Mapped[int]
    runtime: Mapped[int]  # minutes
    certificate: Mapped[str]
    language: Mapped[str]
    director: Mapped[str]
    genres: Mapped[list[str]]
    actors: Mapped[list[str]]
    overview: Mapped[str]
    scene: Mapped[str]  # which poster drawing to use, and in which colours
    colors: Mapped[list[str]]
    video: Mapped[str]
    popularity: Mapped[int] = mapped_column(index=True)
    # Kept up to date with every rating, so lists never have to add up all ratings.
    rating_sum: Mapped[int] = mapped_column(default=0)
    rating_count: Mapped[int] = mapped_column(default=0)


class WatchlistItem(Base):
    __tablename__ = "watchlist"
    user_id: Mapped[UUID] = belongs_to("users", primary_key=True)
    movie_id: Mapped[UUID] = belongs_to("movies", primary_key=True)
    created_at: Mapped[Created]


class Rating(Base):
    __tablename__ = "ratings"
    __table_args__ = (CheckConstraint("value BETWEEN 1 AND 5", name="stars"),)
    user_id: Mapped[UUID] = belongs_to("users", primary_key=True)
    movie_id: Mapped[UUID] = belongs_to("movies", primary_key=True)
    value: Mapped[int]


class Progress(Base):
    __tablename__ = "progress"
    user_id: Mapped[UUID] = belongs_to("users", primary_key=True)
    movie_id: Mapped[UUID] = belongs_to("movies", primary_key=True)
    seconds: Mapped[float]
    duration: Mapped[float]
    updated_at: Mapped[datetime] = mapped_column(default=now)
