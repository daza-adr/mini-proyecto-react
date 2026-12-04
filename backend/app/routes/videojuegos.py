from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Videojuego
from ..schemas import VideojuegoResponse

router = APIRouter(prefix="/videojuegos", tags=["videojuegos"])


@router.get("", response_model=list[VideojuegoResponse])
def listar_videojuegos(db: Session = Depends(get_db)):
    return db.scalars(select(Videojuego).order_by(Videojuego.id)).all()
