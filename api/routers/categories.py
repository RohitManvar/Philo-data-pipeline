from collections import Counter

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from database import get_db
from models import Philosopher

router = APIRouter(prefix="/categories", tags=["categories"])

SEPARATOR = " · "
MIN_THINKERS = 3  # a school with fewer isn't worth browsing


def values(db: Session, column) -> list[str]:
    rows = db.query(column).filter(column.isnot(None), Philosopher.duplicate_of.is_(None))
    return [r[0] for r in rows]


@router.get("/eras")
def list_eras(db: Session = Depends(get_db)):
    return sorted(set(values(db, Philosopher.era)))


@router.get("/schools")
def list_schools(db: Session = Depends(get_db)):
    counts = Counter(s for v in values(db, Philosopher.school) for s in v.split(SEPARATOR))
    return sorted(s for s, n in counts.items() if n >= MIN_THINKERS)
