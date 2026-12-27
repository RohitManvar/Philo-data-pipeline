import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pytest

from extract import read_list
from transform import (
    QualityError, check_quality, choose_slugs, clean_intro, clean_schools, era_of, infobox_lists, summarise_date,
)


@pytest.mark.parametrize("values, expected", [
    ({("1724-04-22T00:00:00Z", 11)}, ("1724", 1724)),
    ({("-0427-01-01T00:00:00Z", 9)}, ("428 BC", -428)),
    ({("0354-11-13T00:00:00Z", 11)}, ("354 AD", 354)),
    ({("-0427-01-01T00:00:00Z", 9), ("-0423-01-01T00:00:00Z", 9)}, ("c. 424 BC", -424)),
    ({("0150-01-01T00:00:00Z", 7)}, ("2nd century", 150)),
    ({("-0350-01-01T00:00:00Z", 7)}, ("4th century BC", -350)),
    ({("1340-01-01T00:00:00Z", 8)}, ("1340s", 1340)),
    ({("-0428-01-01T00:00:00Z", 8)}, ("420s BC", -429)),
    ({("-0500-01-01T00:00:00Z", 6)}, (None, -501)),
    (set(), (None, None)),
])
def test_dates(values, expected):
    assert summarise_date(values) == expected


@pytest.mark.parametrize("birth, death, era", [
    (-428, -348, "Ancient"), (354, 430, "Ancient"), (1225, 1274, "Medieval"),
    (1469, 1527, "Renaissance"), (1596, 1650, "Early Modern"), (1724, 1804, "Early Modern"),
    (1844, 1900, "Modern"), (1929, None, "Contemporary"), (None, None, None),
])
def test_eras(birth, death, era):
    assert era_of(birth, death) == era


@pytest.mark.parametrize("markup", [
    "* [[Theory of forms]]\n* [[Form of the Good|Form of the good]]<ref>x</ref>",
    "{{hlist|[[Theory of forms]]|[[Form of the good]]}}",
    "{{flatlist|\n* [[Theory of forms]]\n* Form of the good\n}}",
    "[[Theory of forms]]<br />Form of the good",
    "[[Theory of forms]], ''Form of the good''",
    "{{collapsible list|title={{nobold|Ideas}}|Theory of forms|Form of the good}}",
])
def test_infobox_lists(markup):
    page = "{{short description|x}}\n{{Infobox philosopher\n| notable_ideas = " + markup + "\n}}"
    assert infobox_lists(page, "notable_ideas") == ["Theory of forms", "Form of the good"]


def test_schools_are_normalised():
    found = ["Analytic", "Analytic philosophy (early)", "Western philosophy", "Marxism/post-Marxism", "Kant"]
    assert clean_schools(found, {"Kant"}) == ["Analytic philosophy", "Marxism", "Post-Marxism"]


def test_intro_keeps_paragraphs_and_drops_empty_brackets():
    text = "Plato ( ; 428 BC) was a philosopher of Classical Athens.\nHe founded the Academy ( ), a famous school ."
    assert clean_intro(text) == (
        "Plato (428 BC) was a philosopher of Classical Athens.\n\nHe founded the Academy, a famous school."
    )


def test_pages_keep_their_address_and_duplicates_point_to_the_main_one():
    raw = {
        "existing": {"arabinda-ghosh": "Sri Aurobindo", "sri-aurobindo": "Sri Aurobindo", "ga-ge-a": "Gaṅgeśa"},
        "articles": {"Sri Aurobindo": {}, "Gaṅgeśa": {}, "Émilie du Châtelet": {}},
        "curated": {},
    }
    slugs, duplicates = choose_slugs(raw)
    assert slugs == {
        "Sri Aurobindo": "sri-aurobindo", "Gaṅgeśa": "ga-ge-a", "Émilie du Châtelet": "emilie-du-chatelet",
    }
    assert duplicates == {"arabinda-ghosh": "sri-aurobindo"}


def test_a_poor_run_is_refused():
    row = {"popularity": 1200, "era": None, "image_url": None, "school": None}
    with pytest.raises(QualityError):
        check_quality([row], {"curated": {"Plato": None}, "missing": []})


def test_the_list_has_no_repeats():
    lines = Path(__file__).resolve().parents[1].joinpath("philosophers.txt").read_text().splitlines()
    assert len(read_list()) == len([x for x in lines if x.strip() and not x.startswith("#")])
