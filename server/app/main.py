from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse

from . import auth, google, me, movies
from .auth import Member
from .config import config
from .db import db
from .errors import add_error_handlers
from .security import SecurityHeaders
from .seed import seed
from .site import serve_site

VIDEOS = Path(__file__).resolve().parents[1] / "media"


async def create_indexes():
    await db.users.create_index("email", unique=True)
    await db.users.create_index("firebaseUid", unique=True, sparse=True)
    await db.movies.create_index("slug", unique=True)
    await db.movies.create_index("genres")
    await db.movies.create_index("popularity")
    for name in ("ratings", "progress"):
        await db[name].create_index({"user": 1, "movie": 1}, unique=True)


@asynccontextmanager
async def lifespan(_: FastAPI):
    db.connect(config.mongo_uri)
    await create_indexes()
    if config.demo and not await db.movies.estimated_document_count():
        await seed()
    print(f"Movies App is running at http://localhost:{config.port}", flush=True)
    yield
    await db.close()


show_docs = config.demo or not config.production
app = FastAPI(
    title="Movies App", version="2.0.0", lifespan=lifespan, redoc_url=None,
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
async def stream(slug: str, _: Member):
    # FileResponse answers Range requests, which is what makes seeking work.
    movie = await movies.find_movie(slug)
    return FileResponse(VIDEOS / movie["video"], headers={"Cache-Control": "private, max-age=3600"})


for module in (auth, google, movies, me):
    app.include_router(module.router, prefix="/api")
serve_site(app)

google_popup = {
    "script-src": "'self' https://apis.google.com",
    "connect-src": "'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com",
    "frame-src": f"https://{config.firebase['authDomain']}",
} if config.firebase else None
app.add_middleware(SecurityHeaders, policy=google_popup, headers={"Cross-Origin-Opener-Policy": "same-origin-allow-popups"})
