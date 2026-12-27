import time

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from sqlalchemy import text
from database import engine
from models import Base
from routers import philosophers, categories
from routers import saved


MIGRATIONS = [
    "ALTER TABLE saved_philosophers ADD COLUMN IF NOT EXISTS note TEXT",
    "ALTER TABLE philosophers ADD COLUMN IF NOT EXISTS popularity INTEGER",
    "ALTER TABLE philosophers ADD COLUMN IF NOT EXISTS duplicate_of TEXT",
]


def migrate() -> None:
    """Bring the database up to date. Safe to run repeatedly."""
    Base.metadata.create_all(bind=engine)
    with engine.begin() as conn:
        for statement in MIGRATIONS:
            conn.execute(text(statement))


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Neon may be waking up, and queries fail without these columns, so keep trying.
    for attempt in range(1, 4):
        try:
            migrate()
            break
        except Exception as e:
            print(f"Warning: migration attempt {attempt} failed ({e})")
            time.sleep(2 * attempt)
    yield

app = FastAPI(title="Enlyghten API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(philosophers.router)
app.include_router(categories.router)
app.include_router(saved.router)


@app.get("/")
def root():
    return {"message": "Enlyghten API is running"}
