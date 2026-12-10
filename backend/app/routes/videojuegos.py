from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Videojuego
from ..schemas import VideojuegoResponse

router = APIRouter(prefix="/videojuegos", tags=["videojuegos"])


@router.get("", response_model=list[VideojuegoResponse])
def listar_videojuegos(db: Session = Depends(get_db)):
    return db.scalars(select(Videojuego).order_by(Videojuego.id)).all()


@router.get("/{videojuego_id}", response_model=VideojuegoResponse)
def ver_videojuego(videojuego_id: int, db: Session = Depends(get_db)):
    videojuego = db.get(Videojuego, videojuego_id)
    if videojuego is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Videojuego no encontrado.",
        )
    return videojuego
