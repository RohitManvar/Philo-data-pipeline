import os
import sys
from pathlib import Path

os.environ["DATABASE_URL"] = "sqlite://"
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from database import Base, get_db
from main import app
from models import Philosopher

SECRET = "test-secret"
AUTH = {"X-Internal-Secret": SECRET}
PLATO = {"user_email": "reader@example.com", "slug": "plato", "philosopher_name": "Plato"}


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("INTERNAL_API_SECRET", SECRET)
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    session = sessionmaker(bind=engine)

    with session() as db:
        db.add_all(
            Philosopher(philosopher_name=f"P{i}", slug=f"p{i}", intro="Intro", era="Ancient")
            for i in range(25)
        )
        db.commit()

    def override():
        with session() as db:
            yield db

    app.dependency_overrides[get_db] = override
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.mark.parametrize("headers", [{}, {"X-Internal-Secret": "wrong"}])
def test_reading_lists_refuse_outsiders(client, headers):
    base = "/saved/reader@example.com"
    assert client.get(base, headers=headers).status_code == 401
    assert client.post("/saved", json=PLATO, headers=headers).status_code == 401
    assert client.patch(f"{base}/plato/note", json={"note": "x"}, headers=headers).status_code == 401
    assert client.delete(f"{base}/plato", headers=headers).status_code == 401


def test_reading_lists_closed_when_secret_is_unset(client, monkeypatch):
    monkeypatch.delenv("INTERNAL_API_SECRET")
    assert client.get("/saved/reader@example.com", headers=AUTH).status_code == 503


def test_save_note_and_remove(client):
    base = "/saved/reader@example.com"
    assert client.post("/saved", json=PLATO, headers=AUTH).status_code == 201
    assert client.patch(f"{base}/plato/note", json={"note": "Caves"}, headers=AUTH).status_code == 200
    assert client.get(base, headers=AUTH).json()[0]["note"] == "Caves"
    assert client.delete(f"{base}/plato", headers=AUTH).status_code == 200
    assert client.get(base, headers=AUTH).json() == []


def test_search_puts_name_matches_first(client):
    with next(app.dependency_overrides[get_db]()) as db:
        db.add(Philosopher(philosopher_name="Socrates", slug="socrates", intro="Taught Plato."))
        db.add(Philosopher(philosopher_name="Plato", slug="plato", intro="Founded the Academy."))
        db.commit()
    data = client.get("/philosophers/search?q=plato").json()["data"]
    assert [p["slug"] for p in data] == ["plato", "socrates"]


def test_daily_prefers_complete_entries(client):
    assert client.get("/philosophers/daily").status_code == 200
    with next(app.dependency_overrides[get_db]()) as db:
        db.add(Philosopher(philosopher_name="Kant", slug="kant", intro="x", image_url="i", main_ideas="m"))
        db.commit()
    assert client.get("/philosophers/daily").json()["slug"] == "kant"


def test_pages_cover_every_philosopher_once(client):
    slugs = []
    for page in (1, 2, 3):
        slugs += [p["slug"] for p in client.get(f"/philosophers?page={page}&limit=10").json()["data"]]
    assert slugs == [f"p{i}" for i in range(25)]


def add(**fields):
    with next(app.dependency_overrides[get_db]()) as db:
        db.add(Philosopher(**{"intro": "x", **fields}))
        db.commit()


def test_famous_thinkers_come_first_and_duplicates_are_hidden(client):
    add(philosopher_name="Kant", slug="kant", popularity=1257)
    add(philosopher_name="I. Kant", slug="i-kant", duplicate_of="kant")
    listing = client.get("/philosophers?limit=100").json()
    assert listing["data"][0]["slug"] == "kant"
    assert listing["total"] == 26
    assert client.get("/philosophers/i-kant").json()["slug"] == "kant"


def test_era_filter_is_exact(client):
    add(philosopher_name="Locke", slug="locke", era="Early Modern")
    add(philosopher_name="Mill", slug="mill", era="Modern")
    data = client.get("/philosophers/filter?era=Modern").json()["data"]
    assert [p["slug"] for p in data] == ["mill"]


def test_schools_are_split_counted_and_matched_whole(client):
    for i in range(3):
        add(philosopher_name=f"S{i}", slug=f"s{i}", school="Ethics · Platonism")
    add(philosopher_name="Plotinus", slug="plotinus", school="Neoplatonism")
    assert client.get("/categories/schools").json() == ["Ethics", "Platonism"]
    assert client.get("/philosophers/filter?school=Platonism").json()["total"] == 3


def test_influences_link_to_pages_that_exist(client):
    add(philosopher_name="Plato", slug="plato", influenced_by="Socrates · Homer")
    add(philosopher_name="Socrates", slug="socrates")
    assert client.get("/philosophers/plato").json()["people"] == {"Socrates": "socrates"}
