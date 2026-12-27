"""Polite, batched access to Wikipedia and Wikidata."""
import os
import time

import requests

WIKIPEDIA_API = "https://en.wikipedia.org/w/api.php"
WIKIDATA_SPARQL = "https://query.wikidata.org/sparql"
USER_AGENT = os.getenv(
    "ETL_USER_AGENT",
    "PhiloDataBot/2.0 (https://github.com/RohitManvar/Philo-data-pipeline)",
)
MAX_ATTEMPTS = 6

session = requests.Session()
session.headers["User-Agent"] = USER_AGENT


def _request(method: str, url: str, **kwargs) -> dict:
    """Send a request, waiting as long as the server asks when it pushes back."""
    for attempt in range(1, MAX_ATTEMPTS + 1):
        try:
            resp = session.request(method, url, timeout=60, **kwargs)
        except requests.RequestException as e:
            if attempt == MAX_ATTEMPTS:
                raise
            print(f"  {type(e).__name__}, retrying")
            time.sleep(5 * attempt)
            continue
        if (resp.status_code == 429 or resp.status_code >= 500) and attempt < MAX_ATTEMPTS:
            wait = resp.headers.get("Retry-After", "")
            wait = int(wait) + 1 if wait.isdigit() else 5 * attempt
            print(f"  {resp.status_code} from {url}, waiting {wait}s")
            time.sleep(wait)
            continue
        resp.raise_for_status()
        return resp.json()
    raise RuntimeError("unreachable")


def batches(items: list, size: int):
    for i in range(0, len(items), size):
        yield items[i:i + size]


def query_pages(titles: list[str], **params) -> tuple[list[dict], dict[str, str]]:
    """Look up pages by title. Returns them with a map from each title asked for to the page's own."""
    base = {
        "action": "query", "format": "json", "formatversion": 2,
        "redirects": 1, "titles": "|".join(titles), **params,
    }
    pages: dict[str, dict] = {}
    renamed: dict[str, str] = {}
    cont: dict = {}
    while True:
        data = _request("POST", WIKIPEDIA_API, data={**base, **cont})
        if "error" in data:
            raise RuntimeError(f"Wikipedia API: {data['error'].get('info')}")
        query = data["query"]
        for step in ("normalized", "redirects"):
            renamed.update({r["from"]: r["to"] for r in query.get(step, [])})
        for page in query["pages"]:
            pages.setdefault(page["title"], {}).update(page)
        if "continue" not in data:
            break
        cont = data["continue"]

    resolved = {}
    for title in titles:
        final = title
        for _ in range(4):  # normalised, then redirected
            if final not in renamed:
                break
            final = renamed[final]
        resolved[title] = final
    return list(pages.values()), resolved


def sparql(query: str) -> list[dict[str, str]]:
    data = _request("POST", WIKIDATA_SPARQL, data={"query": query, "format": "json"})
    return [{k: v["value"] for k, v in row.items()} for row in data["results"]["bindings"]]
