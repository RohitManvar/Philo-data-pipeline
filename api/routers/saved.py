import os
import secrets

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field
from database import get_db
from models import SavedPhilosopher


def require_internal_secret(x_internal_secret: str | None = Header(None)) -> None:
    """Only the Next.js server may call these routes.

    It signs users in, takes the email from their session, and proves itself
    with a shared secret. Without a configured secret, every call is refused.
    """
    expected = os.getenv("INTERNAL_API_SECRET")
    if not expected:
        raise HTTPException(status_code=503, detail="Reading lists are not configured")
    if not x_internal_secret or not secrets.compare_digest(
        x_internal_secret.encode(), expected.encode()
    ):
        raise HTTPException(status_code=401, detail="Unauthorized")


router = APIRouter(
    prefix="/saved",
    tags=["saved"],
    dependencies=[Depends(require_internal_secret)],
)


class SaveIn(BaseModel):
    user_email: str
    slug: str
    philosopher_name: str
    era: str | None = None
    school: str | None = None


class NoteIn(BaseModel):
    note: str = Field(max_length=200)


@router.get("/{user_email}")
def get_saved(user_email: str, db: Session = Depends(get_db)):
    items = db.query(SavedPhilosopher).filter(
        SavedPhilosopher.user_email == user_email
    ).order_by(SavedPhilosopher.saved_at.desc()).all()
    return [
        {
            "slug": i.slug,
            "name": i.philosopher_name,
            "era": i.era,
            "school": i.school,
            "note": i.note or "",
            "savedAt": i.saved_at.isoformat() if i.saved_at else "",
        }
        for i in items
    ]


@router.post("", status_code=201)
def save_philosopher(body: SaveIn, db: Session = Depends(get_db)):
    existing = db.query(SavedPhilosopher).filter(
        SavedPhilosopher.user_email == body.user_email,
        SavedPhilosopher.slug == body.slug,
    ).first()
    if existing:
        return {"saved": True}
    item = SavedPhilosopher(
        user_email=body.user_email,
        slug=body.slug,
        philosopher_name=body.philosopher_name,
        era=body.era,
        school=body.school,
    )
    db.add(item)
    db.commit()
    return {"saved": True}


@router.patch("/{user_email}/{slug}/note")
def update_note(user_email: str, slug: str, body: NoteIn, db: Session = Depends(get_db)):
    item = db.query(SavedPhilosopher).filter(
        SavedPhilosopher.user_email == user_email,
        SavedPhilosopher.slug == slug,
    ).first()
    if not item:
        raise HTTPException(status_code=404, detail="Not found")
    item.note = body.note
    db.commit()
    return {"note": item.note}


@router.delete("/{user_email}/{slug}")
def unsave_philosopher(user_email: str, slug: str, db: Session = Depends(get_db)):
    item = db.query(SavedPhilosopher).filter(
        SavedPhilosopher.user_email == user_email,
        SavedPhilosopher.slug == slug,
    ).first()
    if not item:
        raise HTTPException(status_code=404, detail="Not found")
    db.delete(item)
    db.commit()
    return {"saved": False}
