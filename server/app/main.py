from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse

from . import auth, google, me, movies
from .auth import Member
from .config import config
from .db import Db, database
from .errors import add_error_handlers
from .security import SecurityHeaders
from .seed import seed_if_empty
from .site import serve_site

VIDEOS = Path(__file__).resolve().parents[1] / "media"


@asynccontextmanager
async def lifespan(_: FastAPI):
    database.connect(config.database_url)
    await database.migrate()
    if config.demo:
        await seed_if_empty()
    print(f"Movies App is running at http://localhost:{config.port}", flush=True)
    yield
    await database.close()


show_docs = config.demo or not config.production
app = FastAPI(
    title="Movies App", version="3.0.0", lifespan=lifespan, redoc_url=None,
    docs_url="/api/docs" if show_docs else None, openapi_url="/api/openapi.json" if show_docs else None,
)
add_error_handlers(app)


@app.get("/api/health", tags=["server"])
async def health():
    return {"ok": True}


@app.get("/api/config", tags=["server"])
async def public_config():
    return {"firebase": config.firebase, "demo": config.demo}


@app.get("/api/stream/{slug}", tags=["films"])
async def stream(slug: str, _: Member, db: Db):
    movie = await movies.find_movie(db, slug)
    # Gives the database connection back now. Otherwise every viewer would hold
    # one for as long as their video takes to send.
    await db.close()
    # FileResponse answers Range requests, which is what makes seeking work.
    return FileResponse(VIDEOS / movie.video, headers={"Cache-Control": "private, max-age=3600"})


for module in (auth, google, movies, me):
    app.include_router(module.router, prefix="/api")
serve_site(app)

google_popup = {
    "script-src": "'self' https://apis.google.com",
    "connect-src": "'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com",
    "frame-src": f"https://{config.firebase['authDomain']}",
} if config.firebase else None
app.add_middleware(SecurityHeaders, policy=google_popup, headers={"Cross-Origin-Opener-Policy": "same-origin-allow-popups"})
