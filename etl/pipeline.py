from extract import run_extract
from load import fetch_existing, get_connection, prepare_schema, run_load
from transform import check_quality, run_transform


def run_pipeline() -> None:
    # Fail fast on database problems before spending minutes collecting.
    conn = get_connection()
    prepare_schema(conn)
    existing = fetch_existing(conn)
    conn.close()  # Neon drops idle connections, so reconnect to publish.

    raw = run_extract(existing)
    rows, duplicates = run_transform(raw)
    check_quality(rows, raw)

    conn = get_connection()
    run_load(conn, rows, duplicates)
    conn.close()


if __name__ == "__main__":
    run_pipeline()
