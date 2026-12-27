import os
import time
from pathlib import Path

import psycopg2
import psycopg2.extras


def _check_host(host: str) -> None:
    """Sanity-check DB_HOST without echoing the secret itself."""
    if "://" in host:
        print("[LOAD] WARNING: DB_HOST looks like a full URL. It must be "
              "only the hostname (no postgres://, user, or port).")
    import socket
    try:
        addr = socket.getaddrinfo(host, None)[0][4][0]
        print(f"[LOAD] DB_HOST resolves to {addr}")
    except OSError as e:
        print(f"[LOAD] DB_HOST does not resolve ({e}). Check the hostname in "
              f"the GitHub secret (length={len(host)}, dots={host.count('.')}).")


def get_connection():
    base = dict(
        host=os.getenv("DB_HOST", "localhost").strip(),
        port=int(os.getenv("DB_PORT", "5434").strip()),
        dbname=os.getenv("DB_NAME", "philo_db").strip(),
        user=os.getenv("DB_USER", "postgres").strip(),
        password=os.getenv("DB_PASSWORD", "password").strip(),
        connect_timeout=15,
    )

    if base["host"] in ("localhost", "127.0.0.1"):
        return psycopg2.connect(sslmode="prefer", **base)

    _check_host(base["host"])

    last_err = None
    for attempt in range(1, 4):
        print(f"[LOAD] Connecting (attempt {attempt}: sslmode=require)")
        try:
            return psycopg2.connect(sslmode="require", **base)
        except psycopg2.OperationalError as e:
            last_err = e
            print(f"[LOAD] Connection failed: {e}")
        time.sleep(5 * attempt)
    raise last_err


COLUMNS = [
    "philosopher_name", "slug", "intro", "birth", "death", "era", "school",
    "main_ideas", "influenced", "influenced_by", "image_url", "wikipedia_url",
    "popularity", "scraped_at",
]
# Sources sometimes drop these; an older value beats none.
KEEP_IF_MISSING = {"birth", "death", "main_ideas", "image_url"}

UPSERT_SQL = """
INSERT INTO philosophers ({columns}) VALUES ({values})
ON CONFLICT (slug) DO UPDATE SET {updates}, duplicate_of = NULL
""".format(
    columns=", ".join(COLUMNS),
    values=", ".join(f"%({c})s" for c in COLUMNS),
    updates=", ".join(
        f"{c} = COALESCE(EXCLUDED.{c}, philosophers.{c})" if c in KEEP_IF_MISSING else f"{c} = EXCLUDED.{c}"
        for c in COLUMNS if c != "slug"
    ),
)

SCHEMA_FILE = Path(__file__).resolve().parents[1] / "database" / "schema.sql"


def prepare_schema(conn) -> None:
    with conn, conn.cursor() as cur:
        cur.execute(SCHEMA_FILE.read_text())


def fetch_existing(conn) -> list[dict]:
    with conn, conn.cursor() as cur:
        cur.execute("SELECT slug, wikipedia_url FROM philosophers ORDER BY id")
        return [{"slug": slug, "wikipedia_url": url} for slug, url in cur.fetchall()]


def run_load(conn, records: list[dict], duplicates: dict[str, str]) -> None:
    """Publish everything in one transaction: readers see the old data or the new, never a mix."""
    with conn, conn.cursor() as cur:
        psycopg2.extras.execute_batch(cur, UPSERT_SQL, records)
        psycopg2.extras.execute_batch(
            cur,
            "UPDATE philosophers SET duplicate_of = %s WHERE slug = %s",
            [(main, slug) for slug, main in duplicates.items()],
        )
    print(f"[LOAD] Published {len(records)} thinkers; hid {len(duplicates)} duplicate pages")
