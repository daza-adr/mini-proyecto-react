from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..auth import hash_password, verify_password
from ..database import get_db
from ..models import Usuario
from ..schemas import UsuarioCreate, UsuarioLogin, UsuarioResponse, UsuarioUpdate
from ..security import ACCESS_TOKEN_MINUTES, create_user_token, get_current_admin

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
        apellido=datos.apellido,
        tipo_documento=datos.tipo_documento,
        numero_documento=datos.numero_documento,
        direccion=datos.direccion,
        telefono=datos.telefono,
        email=datos.email,
        password_hash=hash_password(datos.password),
    )
    db.add(usuario)
    return _guardar_usuario(db, usuario)


@router.post("/login")
def iniciar_sesion_usuario(datos: UsuarioLogin, db: Session = Depends(get_db)):
    usuario = db.scalar(select(Usuario).where(Usuario.email == datos.email))
    if usuario is None or not verify_password(datos.password, usuario.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Correo electrónico o contraseña incorrectos.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return {
        "access_token": create_user_token(usuario.id),
        "token_type": "bearer",
        "expires_in": ACCESS_TOKEN_MINUTES * 60,
        "user": UsuarioResponse.model_validate(usuario),
    }


@router.get(
    "",
    response_model=list[UsuarioResponse],
    dependencies=[Depends(get_current_admin)],
)
def listar_usuarios(db: Session = Depends(get_db)):
    return db.scalars(select(Usuario).order_by(Usuario.id)).all()


@router.get(
    "/{usuario_id}",
    response_model=UsuarioResponse,
    dependencies=[Depends(get_current_admin)],
)
def ver_usuario(usuario_id: int, db: Session = Depends(get_db)):
    return _obtener_usuario(db, usuario_id)


@router.put(
    "/{usuario_id}",
    response_model=UsuarioResponse,
    dependencies=[Depends(get_current_admin)],
)
def reemplazar_usuario(
    usuario_id: int,
    datos: UsuarioCreate,
    db: Session = Depends(get_db),
):
    usuario = _obtener_usuario(db, usuario_id)
    usuario.nombre = datos.nombre
    usuario.apellido = datos.apellido
    usuario.tipo_documento = datos.tipo_documento
    usuario.numero_documento = datos.numero_documento
    usuario.direccion = datos.direccion
    usuario.telefono = datos.telefono
    usuario.email = datos.email
    usuario.password_hash = hash_password(datos.password)
    return _guardar_usuario(db, usuario)


@router.patch(
    "/{usuario_id}",
    response_model=UsuarioResponse,
    dependencies=[Depends(get_current_admin)],
)
def editar_usuario(
    usuario_id: int,
    datos: UsuarioUpdate,
    db: Session = Depends(get_db),
):
    usuario = _obtener_usuario(db, usuario_id)
    cambios = datos.model_dump(exclude_unset=True)

    if "nombre" in cambios:
        usuario.nombre = cambios["nombre"]
    if "apellido" in cambios:
        usuario.apellido = cambios["apellido"]
    if "tipo_documento" in cambios:
        usuario.tipo_documento = cambios["tipo_documento"]
    if "numero_documento" in cambios:
        usuario.numero_documento = cambios["numero_documento"]
    if "direccion" in cambios:
        usuario.direccion = cambios["direccion"]
    if "telefono" in cambios:
        usuario.telefono = cambios["telefono"]
    if "email" in cambios:
        usuario.email = cambios["email"]
    if "password" in cambios:
        usuario.password_hash = hash_password(cambios["password"])

    return _guardar_usuario(db, usuario)


@router.delete(
    "/{usuario_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(get_current_admin)],
)
def eliminar_usuario(usuario_id: int, db: Session = Depends(get_db)):
    usuario = _obtener_usuario(db, usuario_id)
    db.delete(usuario)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
