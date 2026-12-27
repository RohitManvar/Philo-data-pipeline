"""Turn raw Wikipedia and Wikidata facts into clean rows."""
import re
import unicodedata
from datetime import datetime, timezone

import mwparserfromhell

SEPARATOR = " · "

# Upper bound (exclusive) of the year each era was at work.
ERAS = [
    (500, "Ancient"),
    (1400, "Medieval"),
    (1600, "Renaissance"),
    (1800, "Early Modern"),
    (1900, "Modern"),
    (9999, "Contemporary"),
]


class QualityError(Exception):
    """The collected data is too poor to publish."""


def create_slug(name: str) -> str:
    ascii_name = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", ascii_name.lower()).strip("-")


# ── Dates ────────────────────────────────────────────────────────────────────

def parse_year(time: str) -> int:
    """Wikidata counts 1 BC as year 0, so -0427 is 428 BC. Returned as -428."""
    year = int(re.match(r"[+-]?\d+", time).group())
    return year if year > 0 else year - 1


def format_year(year: int) -> str:
    if year < 0:
        return f"{-year} BC"
    return f"{year} AD" if year < 1000 else str(year)


def ordinal(n: int) -> str:
    suffix = "th" if 10 <= n % 100 <= 20 else {1: "st", 2: "nd", 3: "rd"}.get(n % 10, "th")
    return f"{n}{suffix}"


def summarise_date(values: set[tuple[str, int]]) -> tuple[str | None, int | None]:
    """Text to show, and a year to calculate with. Precision: 9+ year, 8 decade, 7 century."""
    usable = sorted((-p, parse_year(t)) for t, p in values if p >= 7)
    if not usable:
        # Too vague to show, but any BC date still settles the era.
        bc = [parse_year(t) for t, _ in values if parse_year(t) < 0]
        return None, (max(bc) if bc else None)
    best = -usable[0][0]
    years = sorted({y for p, y in usable if (-p >= 9) == (best >= 9)})
    year = years[len(years) // 2]
    if best >= 9:
        return ("c. " if len(years) > 1 else "") + format_year(year), year
    if best == 8:
        decade = abs(year) // 10 * 10
        return f"{decade}s" + (" BC" if year < 0 else " AD" if year < 1000 else ""), year
    century = (abs(year) - 1) // 100 + 1
    middle = century * 100 - 50
    if year < 0:
        return f"{ordinal(century)} century BC", -middle
    return f"{ordinal(century)} century", middle


def era_of(birth: int | None, death: int | None) -> str | None:
    """Place a thinker by when they were at work, around the age of forty."""
    if birth is None and death is None:
        return None
    if birth is None:
        active = death - 20
    else:
        active = birth + 40
        if death is not None:
            active = min(active, death)
    return next(name for end, name in ERAS if active < end)


# ── Infoboxes ────────────────────────────────────────────────────────────────

LIST_TEMPLATES = re.compile(r"list|^ubl|^hlist|^unbulleted|^br separated", re.I)
KEEP_LAST = re.compile(r"^(nowrap|lang|small|nobold|longitem|nobr|abbr|transl)", re.I)
MAX_ITEM = 70


def flatten(code) -> str:
    """Render wikitext as plain text with one list item per line."""
    out = []
    for node in mwparserfromhell.parse(code).nodes:
        kind = type(node).__name__
        if kind == "Text":
            out.append(str(node))
        elif kind == "Wikilink":
            if not re.match(r"(File|Image|Category):", str(node.title), re.I):
                out.append(flatten(node.text if node.text is not None else node.title))
        elif kind == "ExternalLink":
            out.append(flatten(node.title) if node.title else "")
        elif kind == "HTMLEntity":
            out.append(node.normalize())
        elif kind == "Tag":
            tag = str(node.tag).lower()
            if tag in ("br", "li"):
                out.append("\n")
            if tag not in ("ref", "br") and node.contents:
                out.append(flatten(node.contents))
        elif kind == "Template":
            name = str(node.name).strip()
            positional = [p.value for p in node.params if not p.showkey]
            if LIST_TEMPLATES.search(name):
                out.append("\n" + "\n".join(flatten(v) for v in positional) + "\n")
            elif KEEP_LAST.search(name) and positional:
                out.append(flatten(positional[-1]))
    return "".join(out)


def list_items(code) -> list[str]:
    text = flatten(code)
    parts = [p for p in re.split(r"[\n•·*]+", text) if p.strip(" ,;")]
    if len(parts) == 1:
        parts = re.split(r"[,;]\s", parts[0])
    items = []
    for part in parts:
        item = re.sub(r"\s+", " ", part.replace("'''", "").replace("''", "")).strip(" ,;.")
        heading = item.endswith(":") or re.search(r"\b(other|see) (schools|ideas|more|below|list)", item, re.I)
        if item.startswith("(") and item.endswith(")"):
            continue  # a gloss on the item before it
        if 2 < len(item) <= MAX_ITEM and not heading and item.count("(") == item.count(")"):
            items.append(item[0].upper() + item[1:])
    return list(dict.fromkeys(items))


NOT_SCHOOLS = {
    "western philosophy", "eastern philosophy", "chinese philosophy", "french philosophy", "philosopher",
    "educator", "atheism", "social movement", "contemporary philosophy", "ancient philosophy",
}
SCHOOL_NAMES = {
    "analytic": "Analytic philosophy", "continental": "Continental philosophy",
    "enlightenment": "Age of Enlightenment", "enlightenment philosophy": "Age of Enlightenment",
    "eleatic": "Eleatics", "sophist": "Sophism", "postanalytic": "Postanalytic philosophy",
    "existential philosophy": "Existentialism", "german idealism": "German idealism",
    "nyaya school of indian philosophy": "Nyaya", "bhakti": "Bhakti movement",
    "skepticism": "Philosophical skepticism", "natural law theory": "Natural law",
}


def clean_schools(items, people: set[str]) -> list[str]:
    """One spelling per school, without qualifiers, people or labels too broad to mean anything."""
    schools = []
    for item in items:
        for part in re.split(r"\s*/\s*", re.sub(r"\s*\([^)]*\)", "", item)):
            part = SCHOOL_NAMES.get(part.strip().lower(), part.strip())
            if len(part) > 2 and part.lower() not in NOT_SCHOOLS and part not in people:
                schools.append(part[0].upper() + part[1:])
    return list(dict.fromkeys(schools))


def infobox_lists(wikitext: str, *fields: str) -> list[str]:
    for template in mwparserfromhell.parse(wikitext).filter_templates(recursive=True):
        if not str(template.name).strip().lower().startswith("infobox"):
            continue
        for field in fields:
            if template.has(field, ignore_empty=True):
                items = list_items(template.get(field).value)
                if items:
                    return items
    return []


# ── Text ─────────────────────────────────────────────────────────────────────

def clean_intro(text: str) -> str:
    """Keep paragraphs, tidy the gaps that removed pronunciations and footnotes leave."""
    paragraphs = []
    for paragraph in text.split("\n"):
        paragraph = re.sub(r"\s+", " ", paragraph)
        paragraph = re.sub(r"\(\s*[;,]\s*|\(\s+(?=[^\s)])", "(", paragraph)
        paragraph = re.sub(r"\s*\(\s*\)", "", paragraph)
        paragraph = re.sub(r"\s+([,.;:)])", r"\1", paragraph).strip()
        if len(paragraph) > 30:
            paragraphs.append(paragraph)
    return "\n\n".join(paragraphs)


def join(items) -> str | None:
    return SEPARATOR.join(items) or None


def display_name(title: str) -> str:
    return re.sub(r"\s+\([^)]*\)$", "", title)


# ── Rows ─────────────────────────────────────────────────────────────────────

def choose_slugs(raw: dict) -> tuple[dict[str, str], dict[str, str]]:
    """Keep every article at the address it already has.

    Older scrapes stored some people twice under different names. The best-named
    page wins; the others are returned as {duplicate slug: main slug}.
    """
    pages: dict[str, list[str]] = {}
    for slug, title in raw["existing"].items():
        pages.setdefault(title, []).append(slug)

    slugs, duplicates = {}, {}
    taken = set(raw["existing"])
    for title in raw["articles"]:
        ideal = create_slug(raw["curated"].get(title) or display_name(title))
        if title in pages:
            options = pages[title]
            slug = min(options, key=lambda s: (s != ideal, s != create_slug(title), s))
            duplicates.update({s: slug for s in options if s != slug})
        else:
            slug = ideal if ideal not in taken else create_slug(title)
            taken.add(slug)
        slugs[title] = slug
    return slugs, duplicates


def run_transform(raw: dict) -> tuple[list[dict], dict[str, str]]:
    articles, facts = raw["articles"], raw["facts"]
    names = {a["qid"]: raw["curated"].get(t) or display_name(t) for t, a in articles.items()}
    influenced: dict[str, list[str]] = {}
    for qid, fact in facts.items():
        for source in fact["influenced_by"]:
            influenced.setdefault(source, []).append(qid)

    def by_fame(qids):
        return sorted(qids, key=lambda q: -facts.get(q, {}).get("popularity", 0))

    people = {*names.values(), *(n.split()[-1] for n in names.values())}
    slugs, duplicates = choose_slugs(raw)
    now = datetime.now(timezone.utc).replace(tzinfo=None).isoformat()
    rows = []
    for title, article in articles.items():
        intro = clean_intro(article["intro"])
        if not intro:
            print(f"  SKIP (no introduction): {title}")
            continue
        qid = article["qid"]
        fact = facts[qid]
        birth, birth_year = summarise_date(fact["birth"])
        death, death_year = summarise_date(fact["death"])
        schools = clean_schools(sorted(fact["movements"], key=str.lower), people) or clean_schools(
            infobox_lists(article["wikitext"], "school_tradition", "school tradition"), people)
        rows.append({
            "philosopher_name": names[qid],
            "slug": slugs[title],
            "intro": intro,
            "birth": birth,
            "death": death,
            "era": era_of(birth_year, death_year),
            "school": join(schools[:6]),
            "main_ideas": join(infobox_lists(article["wikitext"], "notable_ideas", "notable ideas")[:16]),
            "influenced_by": join(names.get(q) or fact["influenced_by"][q] for q in by_fame(fact["influenced_by"])),
            "influenced": join(names[q] for q in by_fame(influenced.get(qid, []))),
            "image_url": (article["image_url"] or "").split("?")[0] or None,
            "wikipedia_url": article["wikipedia_url"],
            # Curated thinkers always come before the rest of the archive.
            "popularity": fact["popularity"] + (1000 if title in raw["curated"] else 0),
            "scraped_at": now,
        })
    print(f"[TRANSFORM] {len(rows)} rows, {len(duplicates)} duplicate pages")
    return rows, duplicates


def check_quality(rows: list[dict], raw: dict) -> None:
    """Refuse to publish a run that lost much of its data."""
    curated = [r for r in rows if r["popularity"] >= 1000]
    wanted = len(raw["curated"]) + len(raw["missing"])
    rules = {
        "found": (len(curated) / wanted, 0.95),
        "era": (sum(bool(r["era"]) for r in curated) / max(1, len(curated)), 0.90),
        "portrait": (sum(bool(r["image_url"]) for r in curated) / max(1, len(curated)), 0.75),
        "school": (sum(bool(r["school"]) for r in curated) / max(1, len(curated)), 0.60),
    }
    failed = []
    for name, (share, minimum) in rules.items():
        print(f"[QUALITY] Curated thinkers with {name}: {share:.0%} (minimum {minimum:.0%})")
        if share < minimum:
            failed.append(name)
    if failed:
        raise QualityError(f"Too little data for: {', '.join(failed)}. Nothing was published.")
