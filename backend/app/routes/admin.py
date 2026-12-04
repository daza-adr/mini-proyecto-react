from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..auth import hash_password
from ..database import get_db
from ..models import Usuario, Videojuego
from ..schemas import (
    AdminLogin,
    UsuarioCreate,
    UsuarioResponse,
    VideojuegoResponse,
    VideojuegoCreate,
)
from ..security import ACCESS_TOKEN_MINUTES, authenticate_admin, get_current_admin

router = APIRouter(prefix="/admin", tags=["administración"])


@router.post("/login")
def iniciar_sesion(datos: AdminLogin):
    token = authenticate_admin(datos.username, datos.password)
    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_in": ACCESS_TOKEN_MINUTES * 60,
    }


@router.post(
    "/usuarios",
    response_model=UsuarioResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(get_current_admin)],
)
def crear_usuario_administrador(
    datos: UsuarioCreate,
    db: Session = Depends(get_db),
):
    usuario = Usuario(
        nombre=datos.nombre,
        apellido=datos.apellido,
        tipo_documento=datos.tipo_documento,
        numero_documento=datos.numero_documento,
        direccion=datos.direccion,
        telefono=datos.telefono,
        email=datos.email,
        password_hash=hash_password(datos.password),
    )
    db.add(usuario)
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe una cuenta con ese correo electrónico.",
        ) from error
    db.refresh(usuario)
    return usuario


def _obtener_videojuego(db: Session, videojuego_id: int) -> Videojuego:
    videojuego = db.get(Videojuego, videojuego_id)
    if videojuego is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Videojuego no encontrado.",
        )
    return videojuego


@router.get(
    "/videojuegos",
    response_model=list[VideojuegoResponse],
    dependencies=[Depends(get_current_admin)],
)
def listar_videojuegos_administrador(db: Session = Depends(get_db)):
    return db.scalars(select(Videojuego).order_by(Videojuego.id)).all()


@router.post(
    "/videojuegos",
    response_model=VideojuegoResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(get_current_admin)],
)
def crear_videojuego(
    datos: VideojuegoCreate,
    db: Session = Depends(get_db),
):
    videojuego = Videojuego(**datos.model_dump())
    db.add(videojuego)
    db.commit()
    db.refresh(videojuego)
    return videojuego


@router.put(
    "/videojuegos/{videojuego_id}",
    response_model=VideojuegoResponse,
    dependencies=[Depends(get_current_admin)],
)
def actualizar_videojuego(
    videojuego_id: int,
    datos: VideojuegoCreate,
    db: Session = Depends(get_db),
):
    videojuego = _obtener_videojuego(db, videojuego_id)
    for campo, valor in datos.model_dump().items():
        setattr(videojuego, campo, valor)
    db.commit()
    db.refresh(videojuego)
    return videojuego


@router.delete(
    "/videojuegos/{videojuego_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(get_current_admin)],
)
def eliminar_videojuego(videojuego_id: int, db: Session = Depends(get_db)):
    videojuego = _obtener_videojuego(db, videojuego_id)
    db.delete(videojuego)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
