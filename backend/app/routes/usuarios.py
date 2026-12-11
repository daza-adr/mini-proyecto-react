import hashlib
import logging
import secrets
import time
from urllib.error import HTTPError

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..auth import hash_password, verify_password
from ..database import get_db
from ..models import PasswordResetToken, PermisosUsuario, Usuario
from ..password_reset import send_password_reset_email, validate_email_configuration
from ..permissions import (
    customer_account_permission_enabled,
    get_permission_settings,
    require_customer_feature,
    serialize_account_permissions,
    serialize_permissions,
)
from ..schemas import (
    PasswordResetConfirm,
    PasswordResetRequest,
    PermisosUsuarioResponse,
    UsuarioCreate,
    UsuarioLogin,
    UsuarioResponse,
    UsuarioUpdate,
)
from ..security import (
    ACCESS_TOKEN_MINUTES,
    create_user_token,
    get_current_user,
    require_staff_permission,
)
from ..permissions import (
    get_permission_settings,
    serialize_account_permissions,
    serialize_permissions,
)

router = APIRouter(prefix="/usuarios", tags=["usuarios"])
logger = logging.getLogger(__name__)
PASSWORD_RESET_TOKEN_SECONDS = 30 * 60


def _delete_password_reset_token(db: Session, token_hash: str) -> None:
    db.execute(
        delete(PasswordResetToken).where(
            PasswordResetToken.token_hash == token_hash,
        ),
    )
    db.commit()


def _resend_rejection_message(status_code: int) -> str:
    if status_code == 401:
        return (
            "Resend rechazó la API key. Revisa RESEND_API_KEY en Render "
            "y confirma que siga activa."
        )
    if status_code == 403:
        return (
            "Resend no autorizó el envío. Verifica que RESEND_FROM_EMAIL "
            "use un dominio validado en Resend."
        )
    if status_code in {400, 422}:
        return (
            "Resend rechazó los datos del remitente o destinatario. "
            "Verifica RESEND_FROM_EMAIL y que el dominio esté validado."
        )
    if status_code == 429:
        return "Resend limitó temporalmente los envíos. Espera e inténtalo más tarde."
    return (
        f"Resend rechazó el envío (HTTP {status_code}). "
        "Revisa la configuración del correo en Render."
    )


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
    dependencies=[Depends(require_customer_feature("registration_login"))],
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
    if not customer_account_permission_enabled(
        db,
        usuario.id,
        "registration_login",
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="El acceso está desactivado para esta cuenta.",
        )

    return {
        "access_token": create_user_token(usuario.id),
        "token_type": "bearer",
        "expires_in": ACCESS_TOKEN_MINUTES * 60,
        "user": UsuarioResponse.model_validate(usuario),
    }


@router.post("/solicitar-recuperacion", status_code=status.HTTP_202_ACCEPTED)
def solicitar_recuperacion(
    datos: PasswordResetRequest,
    db: Session = Depends(get_db),
):
    validate_email_configuration()
    usuario = db.scalar(select(Usuario).where(Usuario.email == datos.email))
    if usuario is None or not customer_account_permission_enabled(
        db,
        usuario.id,
        "registration_login",
    ):
        return {
            "message": (
                "Si existe una cuenta con ese correo, recibirás instrucciones "
                "para restablecer la contraseña."
            ),
        }

    token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    db.execute(
        delete(PasswordResetToken).where(
            PasswordResetToken.user_id == usuario.id,
        ),
    )
    db.add(PasswordResetToken(
        token_hash=token_hash,
        user_id=usuario.id,
        expires_at=int(time.time()) + PASSWORD_RESET_TOKEN_SECONDS,
    ))
    db.commit()

    try:
        send_password_reset_email(usuario.email, token)
    except HTTPException:
        _delete_password_reset_token(db, token_hash)
        raise
    except HTTPError as error:
        logger.error(
            "Resend rechazó el correo de recuperación (HTTP %s).",
            error.code,
        )
        error.close()
        _delete_password_reset_token(db, token_hash)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=_resend_rejection_message(error.code),
        ) from error
    except OSError as error:
        logger.exception("No se pudo conectar con el proveedor de correo.")
        _delete_password_reset_token(db, token_hash)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="No fue posible conectar con el servicio de correo. Inténtalo más tarde.",
        ) from error

    return {
        "message": (
            "Si existe una cuenta con ese correo, recibirás instrucciones "
            "para restablecer la contraseña."
        ),
    }


@router.post("/restablecer-contrasena")
def restablecer_contrasena(
    datos: PasswordResetConfirm,
    db: Session = Depends(get_db),
):
    token_hash = hashlib.sha256(datos.token.encode("utf-8")).hexdigest()
    reset_token = db.scalar(
        select(PasswordResetToken)
        .where(PasswordResetToken.token_hash == token_hash)
        .with_for_update(),
    )
    if reset_token is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El enlace no es válido o ya fue utilizado.",
        )
    if reset_token.expires_at <= int(time.time()):
        db.delete(reset_token)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El enlace venció. Solicita uno nuevo.",
        )

    usuario = db.get(Usuario, reset_token.user_id)
    if usuario is None:
        db.delete(reset_token)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El enlace no es válido o ya fue utilizado.",
        )
    if not customer_account_permission_enabled(
        db,
        usuario.id,
        "registration_login",
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="El acceso está desactivado para esta cuenta.",
        )

    usuario.password_hash = hash_password(datos.password)
    db.delete(reset_token)
    db.commit()
    return {"message": "La contraseña se restableció correctamente."}


@router.get("/me/permisos", response_model=PermisosUsuarioResponse)
def consultar_permisos_de_mi_cuenta(
    usuario_id: int = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = db.get(PermisosUsuario, usuario_id)
    defaults = serialize_permissions(get_permission_settings(db))
    return serialize_account_permissions(
        settings,
        (
            "cliente_registro_inicio_sesion",
            "cliente_compras",
            "cliente_historial_pedidos",
            "cliente_chatbot",
        ),
        defaults,
    )


@router.get(
    "",
    response_model=list[UsuarioResponse],
    dependencies=[Depends(require_staff_permission("customers"))],
)
def listar_usuarios(db: Session = Depends(get_db)):
    return db.scalars(select(Usuario).order_by(Usuario.id)).all()


@router.get(
    "/{usuario_id}",
    response_model=UsuarioResponse,
    dependencies=[Depends(require_staff_permission("customers"))],
)
def ver_usuario(usuario_id: int, db: Session = Depends(get_db)):
    return _obtener_usuario(db, usuario_id)


@router.put(
    "/{usuario_id}",
    response_model=UsuarioResponse,
    dependencies=[Depends(require_staff_permission("customers"))],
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
    dependencies=[Depends(require_staff_permission("customers"))],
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
    dependencies=[Depends(require_staff_permission("customers"))],
)
def eliminar_usuario(usuario_id: int, db: Session = Depends(get_db)):
    usuario = _obtener_usuario(db, usuario_id)
    db.delete(usuario)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
