from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..auth import hash_password
from ..database import get_db
from ..models import Usuario
from ..schemas import UsuarioCreate, UsuarioResponse, UsuarioUpdate

router = APIRouter(prefix="/usuarios", tags=["usuarios"])


def _obtener_usuario(db: Session, usuario_id: int) -> Usuario:
    usuario = db.get(Usuario, usuario_id)
    if usuario is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuario no encontrado.",
        )
    return usuario


def _guardar_usuario(db: Session, usuario: Usuario) -> Usuario:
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


@router.post(
    "",
    response_model=UsuarioResponse,
    status_code=status.HTTP_201_CREATED,
)
def crear_usuario(datos: UsuarioCreate, db: Session = Depends(get_db)):
    usuario = Usuario(
        nombre=datos.nombre,
        email=datos.email,
        password_hash=hash_password(datos.password),
    )
    db.add(usuario)
    return _guardar_usuario(db, usuario)


@router.get("", response_model=list[UsuarioResponse])
def listar_usuarios(db: Session = Depends(get_db)):
    return db.scalars(select(Usuario).order_by(Usuario.id)).all()


@router.get("/{usuario_id}", response_model=UsuarioResponse)
def ver_usuario(usuario_id: int, db: Session = Depends(get_db)):
    return _obtener_usuario(db, usuario_id)


@router.put("/{usuario_id}", response_model=UsuarioResponse)
def reemplazar_usuario(
    usuario_id: int,
    datos: UsuarioCreate,
    db: Session = Depends(get_db),
):
    usuario = _obtener_usuario(db, usuario_id)
    usuario.nombre = datos.nombre
    usuario.email = datos.email
    usuario.password_hash = hash_password(datos.password)
    return _guardar_usuario(db, usuario)


@router.patch("/{usuario_id}", response_model=UsuarioResponse)
def editar_usuario(
    usuario_id: int,
    datos: UsuarioUpdate,
    db: Session = Depends(get_db),
):
    usuario = _obtener_usuario(db, usuario_id)
    cambios = datos.model_dump(exclude_unset=True)

    if "nombre" in cambios:
        usuario.nombre = cambios["nombre"]
    if "email" in cambios:
        usuario.email = cambios["email"]
    if "password" in cambios:
        usuario.password_hash = hash_password(cambios["password"])

    return _guardar_usuario(db, usuario)


@router.delete("/{usuario_id}", status_code=status.HTTP_204_NO_CONTENT)
def eliminar_usuario(usuario_id: int, db: Session = Depends(get_db)):
    usuario = _obtener_usuario(db, usuario_id)
    db.delete(usuario)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
