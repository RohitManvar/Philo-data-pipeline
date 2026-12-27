"""Collect raw facts about each thinker: text from Wikipedia, facts from Wikidata."""
from collections import defaultdict
from pathlib import Path
from urllib.parse import quote, unquote

from wiki import batches, query_pages, sparql

LIST_FILE = Path(__file__).with_name("philosophers.txt")
ARTICLE = "https://en.wikipedia.org/wiki/"


def read_list() -> dict[str, str | None]:
    """The curated thinkers: article title -> display name, if one is given."""
    titles = {}
    for line in LIST_FILE.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#"):
            title, _, name = (part.strip() for part in line.partition("|"))
            titles[title] = name or None
    return titles


def title_from_url(url: str) -> str:
    return unquote(url.split("/wiki/", 1)[1]).replace("_", " ")


def fetch_articles(titles: list[str]) -> tuple[dict[str, dict], dict[str, str]]:
    """Introductions, portraits, infoboxes and Wikidata ids, keyed by the article's own title."""
    articles: dict[str, dict] = defaultdict(dict)
    resolved: dict[str, str] = {}
    # The API returns at most 20 introductions per request.
    for batch in batches(titles, 20):
        pages, names = query_pages(
            batch,
            prop="extracts|pageimages|pageprops|revisions",
            exintro=1, explaintext=1, exlimit=20,
            piprop="thumbnail", pithumbsize=500, pilimit=50,
            ppprop="wikibase_item|disambiguation",
            rvprop="content", rvslots="main", rvsection=0,
        )
        resolved.update(names)
        for page in pages:
            props = page.get("pageprops", {})
            if page.get("missing") or "disambiguation" in props or "wikibase_item" not in props:
                continue
            revisions = page.get("revisions") or [{}]
            articles[page["title"]] = {
                "title": page["title"],
                "qid": props["wikibase_item"],
                "intro": page.get("extract", ""),
                "image_url": page.get("thumbnail", {}).get("source"),
                "wikitext": revisions[0].get("slots", {}).get("main", {}).get("content", ""),
                "wikipedia_url": ARTICLE + quote(page["title"].replace(" ", "_"), safe="/:(),'"),
            }
        print(f"[EXTRACT] Articles: {len(articles)}/{len(titles)}")
    return dict(articles), resolved


def fetch_facts(qids: list[str]) -> dict[str, dict]:
    """Dates, movements, influences and a popularity measure from Wikidata."""
    facts: dict[str, dict] = {
        q: {"birth": set(), "death": set(), "movements": set(), "influenced_by": {}, "popularity": 0}
        for q in qids
    }
    # Small ordered queries: a combined one makes the service time out.
    ordered = "hint:Query hint:optimizer 'None' ."
    for batch in batches(qids, 150):
        people = "VALUES ?p { " + " ".join(f"wd:{q}" for q in batch) + " }"

        def each(query: str):
            for row in sparql(query):
                yield facts[row["p"].rsplit("/", 1)[1]], row

        for fact, row in each(f"SELECT ?p ?links WHERE {{ {people} ?p wikibase:sitelinks ?links }}"):
            fact["popularity"] = int(row["links"])

        for kind, prop in (("birth", "P569"), ("death", "P570")):
            for fact, row in each(f"""
                SELECT ?p ?time ?precision WHERE {{ {ordered} {people}
                  ?p p:{prop} ?s . ?s a wikibase:BestRank ; psv:{prop} ?v .
                  ?v wikibase:timeValue ?time ; wikibase:timePrecision ?precision . }}"""):
                fact[kind].add((row["time"], int(row["precision"])))

        for kind, prop in (("movements", "P135"), ("influenced_by", "P737")):
            for fact, row in each(f"""
                SELECT ?p ?value ?label WHERE {{ {ordered} {people}
                  ?p wdt:{prop} ?value . ?value rdfs:label ?label . FILTER(LANG(?label) = "en") }}"""):
                if kind == "movements":
                    fact[kind].add(row["label"])
                else:
                    fact[kind][row["value"].rsplit("/", 1)[1]] = row["label"]
    print(f"[EXTRACT] Facts for {len(facts)} thinkers")
    return facts


def run_extract(existing: list[dict]) -> dict:
    """`existing` holds the slug and wikipedia_url of every page the site already has."""
    curated = read_list()
    old_titles = {row["slug"]: title_from_url(row["wikipedia_url"]) for row in existing if row["wikipedia_url"]}
    titles = list(dict.fromkeys([*curated, *old_titles.values()]))
    print(f"[EXTRACT] {len(curated)} curated thinkers, {len(titles)} articles in all")

    articles, resolved = fetch_articles(titles)
    facts = fetch_facts([a["qid"] for a in articles.values()])

    missing = [t for t in curated if resolved.get(t, t) not in articles]
    if missing:
        print(f"[EXTRACT] WARNING: not found on Wikipedia: {', '.join(missing)}")

    return {
        "articles": articles,
        "facts": facts,
        "curated": {resolved.get(t, t): name for t, name in curated.items() if t not in missing},
        "missing": missing,
        "existing": {slug: resolved.get(t, t) for slug, t in old_titles.items()},
    }
