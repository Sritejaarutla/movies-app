# Movies App

A film streaming site: search the catalogue, watch, pick up where you left off, and get recommendations that explain themselves.

![Movies App home page](docs/home.png)

## What it does

- **Accounts** with email and password, or Google through Firebase
- **Search** across titles, cast, directors, genres and languages, with filters, sorting and pages
- **Streaming** over HTTP range requests, so seeking is instant. Progress is saved every few seconds and films resume where you stopped
- **Recommendations** from your ratings, watchlist and viewing, each with a reason ("Because you liked Zero Kilometre")

## Built with

- **Frontend:** React 19, Redux Toolkit (RTK Query), Vite.
- **Backend:** Python, FastAPI, Pydantic, PostgreSQL with SQLAlchemy 2 and Alembic migrations. Firebase Authentication.
- **Tests:** pytest and Vitest.

## How the interesting parts work

**The database** (`server/app/models.py`). Ratings, watchlists and progress each have a table whose key is "this person, this film", so duplicates cannot exist. Genres and actors are PostgreSQL arrays, with an index that keeps "films in this genre" fast. Table changes are Alembic migrations that run when the server starts.

**Recommendations** (`server/app/recommend.py`). Every rating, watchlist entry and watched film adds weight to a taste profile over genres, directors and cast. Low ratings subtract. Unseen films are ranked against that profile, and the closest film you liked becomes the reason shown.

**Ratings** keep a running sum and count on each film. Changing a rating locks the film for a moment, so people rating at the same time take turns and the average cannot drift.

**Google sign-in.** The browser gets an ID token from Firebase and the server checks its signature. If a password account already uses that email, Google's proof of ownership wins: the old password and sessions stop working. That blocks someone from registering your address first and keeping access.

**Sessions** are signed tokens in an `HttpOnly`, `SameSite` cookie that page scripts cannot read.

## Run it

You need [Node 22+](https://nodejs.org) and [Python 3.11+](https://www.python.org/downloads/). The demo sets up its own Python environment and temporary database.

On Windows, double-click `start-windows.bat`. Or, on any system:

```bash
npm install
npm run demo
```

Open http://localhost:4000 and press **Use the demo account**. The first run takes a few minutes: it installs the Python packages. Data is gone when you stop it.

FastAPI's interactive API page is at http://localhost:4000/api/docs.

To keep data, use Docker (`docker compose up --build`), or your own PostgreSQL (create an empty database called `movies_app` first):

```bash
cp .env.example .env     # set DATABASE_URL
npm run seed
npm run dev              # http://localhost:5173, reloads as you edit
```

## Google sign-in (optional)

In the [Firebase console](https://console.firebase.google.com), create a project, turn on Google under Authentication, add a web app, and copy its values into `.env` as `FIREBASE_PROJECT_ID` and `FIREBASE_API_KEY`. The button appears by itself.

## Tests

```bash
npm test
```

The API tests run against a real PostgreSQL started just for them. GitHub Actions runs them on Windows and Linux on every push.

After changing `server/app/models.py`, write a migration with `npm run migration -- "what changed"` (needs `DATABASE_URL`).

## Put it online

The `Dockerfile` builds one container that serves both the API and the site, so it runs on Render, Railway, Fly.io, Azure App Service or AWS. Set these there:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | A PostgreSQL address, from Neon, Supabase, Amazon RDS or your host |
| `JWT_SECRET` | `python -c "import secrets; print(secrets.token_hex(32))"`. The server will not start without it |
| `TRUST_PROXY` | `1` behind the host's load balancer |
| `FIREBASE_*` | Optional, for Google sign-in. Add your domain under Authentication > Settings |

Leave `DEMO_MODE` unset: it creates accounts with public passwords. Run `python -m app.seed` in the container once to add the catalogue.

## Good to know

The films are invented and the posters are drawn in code. The videos in `server/media` are short sample reels made by `tools/make-sample-reels.sh`. To stream real films, put `.mp4` files you have the rights to in that folder and set each film's `video` column.

![Movies App film page](docs/film.png)
