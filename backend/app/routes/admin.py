from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..auth import hash_password
from ..database import get_db
from ..models import Empleado, PermisosEmpleado, PermisosUsuario, Usuario, Videojuego
from ..permissions import (
    CUSTOMER_PERMISSION_FIELDS,
    EMPLOYEE_PERMISSION_FIELDS,
    get_permission_settings,
    serialize_account_permissions,
    serialize_permissions,
)
from ..schemas import (
    AdminLogin,
    EmpleadoCreate,
    EmpleadoResponse,
    EmpleadoUpdate,
    PermisosEmpleadoResponse,
    PermisosEmpleadoUpdate,
    PermisosUsuarioResponse,
    PermisosUsuarioUpdate,
    PermisosResponse,
    PermisosUpdate,
    UsuarioAdminCreate,
    UsuarioResponse,
    VideojuegoResponse,
    VideojuegoCreate,
)
from ..security import (
    ACCESS_TOKEN_MINUTES,
    authenticate_admin,
    get_current_admin,
    require_staff_permission,
)
from .empleados import crear_empleado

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
    dependencies=[Depends(require_staff_permission("customers"))],
)
def crear_usuario_administrador(
    datos: UsuarioAdminCreate,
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


@router.get(
    "/permisos",
    response_model=PermisosResponse,
    dependencies=[Depends(get_current_admin)],
)
def consultar_permisos_administrador(db: Session = Depends(get_db)):
    return serialize_permissions(get_permission_settings(db))


@router.patch(
    "/permisos",
    response_model=PermisosResponse,
    dependencies=[Depends(get_current_admin)],
)
def actualizar_permisos_administrador(
    datos: PermisosUpdate,
    db: Session = Depends(get_db),
):
    settings = get_permission_settings(db)
    for field, value in datos.model_dump(exclude_unset=True).items():
        setattr(settings, field, value)
    db.commit()
    db.refresh(settings)
    return serialize_permissions(settings)


def _obtener_usuario(db: Session, usuario_id: int) -> Usuario:
    user = db.get(Usuario, usuario_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuario no encontrado.",
        )
    return user


@router.get(
    "/usuarios/{usuario_id}/permisos",
    response_model=PermisosUsuarioResponse,
    dependencies=[Depends(get_current_admin)],
)
def consultar_permisos_usuario(usuario_id: int, db: Session = Depends(get_db)):
    _obtener_usuario(db, usuario_id)
    settings = db.get(PermisosUsuario, usuario_id)
    defaults = serialize_permissions(get_permission_settings(db))
    return serialize_account_permissions(
        settings,
        CUSTOMER_PERMISSION_FIELDS.values(),
        defaults,
    )


@router.patch(
    "/usuarios/{usuario_id}/permisos",
    response_model=PermisosUsuarioResponse,
    dependencies=[Depends(get_current_admin)],
)
def actualizar_permisos_usuario(
    usuario_id: int,
    datos: PermisosUsuarioUpdate,
    db: Session = Depends(get_db),
):
    _obtener_usuario(db, usuario_id)
    settings = db.get(PermisosUsuario, usuario_id)
    if settings is None:
        defaults = serialize_permissions(get_permission_settings(db))
        settings = PermisosUsuario(
            usuario_id=usuario_id,
            **{
                field: defaults[field]
                for field in CUSTOMER_PERMISSION_FIELDS.values()
            },
        )
        db.add(settings)
    for field, value in datos.model_dump(exclude_unset=True).items():
        setattr(settings, field, value)
    db.commit()
    db.refresh(settings)
    return serialize_account_permissions(
        settings,
        CUSTOMER_PERMISSION_FIELDS.values(),
        serialize_permissions(get_permission_settings(db)),
    )


def _obtener_empleado(db: Session, empleado_id: int) -> Empleado:
    employee = db.get(Empleado, empleado_id)
    if employee is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Empleado no encontrado.",
        )
    return employee


@router.get(
    "/empleados/{empleado_id}/permisos",
    response_model=PermisosEmpleadoResponse,
    dependencies=[Depends(get_current_admin)],
)
def consultar_permisos_empleado(empleado_id: int, db: Session = Depends(get_db)):
    _obtener_empleado(db, empleado_id)
    settings = db.get(PermisosEmpleado, empleado_id)
    defaults = serialize_permissions(get_permission_settings(db))
    return serialize_account_permissions(
        settings,
        EMPLOYEE_PERMISSION_FIELDS.values(),
        defaults,
    )


@router.patch(
    "/empleados/{empleado_id}/permisos",
    response_model=PermisosEmpleadoResponse,
    dependencies=[Depends(get_current_admin)],
)
def actualizar_permisos_empleado(
    empleado_id: int,
    datos: PermisosEmpleadoUpdate,
    db: Session = Depends(get_db),
):
    _obtener_empleado(db, empleado_id)
    settings = db.get(PermisosEmpleado, empleado_id)
    if settings is None:
        defaults = serialize_permissions(get_permission_settings(db))
        settings = PermisosEmpleado(
            empleado_id=empleado_id,
            **{
                field: defaults[field]
                for field in EMPLOYEE_PERMISSION_FIELDS.values()
            },
        )
        db.add(settings)
    for field, value in datos.model_dump(exclude_unset=True).items():
        setattr(settings, field, value)
    db.commit()
    db.refresh(settings)
    return serialize_account_permissions(
        settings,
        EMPLOYEE_PERMISSION_FIELDS.values(),
        serialize_permissions(get_permission_settings(db)),
    )


@router.get(
    "/empleados",
    response_model=list[EmpleadoResponse],
    dependencies=[Depends(get_current_admin)],
)
def listar_empleados(db: Session = Depends(get_db)):
    return db.scalars(select(Empleado).order_by(Empleado.id)).all()


@router.post(
    "/empleados",
    response_model=EmpleadoResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(get_current_admin)],
)
def crear_empleado_administrador(
    datos: EmpleadoCreate,
    db: Session = Depends(get_db),
):
    employee = crear_empleado(datos.nombre, str(datos.email), datos.password, db)
    return employee


@router.patch(
    "/empleados/{empleado_id}",
    response_model=EmpleadoResponse,
    dependencies=[Depends(get_current_admin)],
)
def actualizar_empleado(
    empleado_id: int,
    datos: EmpleadoUpdate,
    db: Session = Depends(get_db),
):
    employee = _obtener_empleado(db, empleado_id)
    changes = datos.model_dump(exclude_unset=True)
    if "nombre" in changes:
        employee.nombre = changes["nombre"]
    if "email" in changes:
        employee.email = changes["email"]
    if "password" in changes:
        employee.password_hash = hash_password(changes["password"])
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe una cuenta de empleado con ese correo electrónico.",
        ) from error
    db.refresh(employee)
    return employee


@router.delete(
    "/empleados/{empleado_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(get_current_admin)],
)
def eliminar_empleado(empleado_id: int, db: Session = Depends(get_db)):
    employee = _obtener_empleado(db, empleado_id)
    db.delete(employee)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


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
    dependencies=[Depends(require_staff_permission("catalog"))],
)
def listar_videojuegos_administrador(db: Session = Depends(get_db)):
    return db.scalars(select(Videojuego).order_by(Videojuego.id)).all()


@router.post(
    "/videojuegos",
    response_model=VideojuegoResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_staff_permission("catalog"))],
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
    dependencies=[Depends(require_staff_permission("catalog"))],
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
    dependencies=[Depends(require_staff_permission("catalog"))],
)
def eliminar_videojuego(videojuego_id: int, db: Session = Depends(get_db)):
    videojuego = _obtener_videojuego(db, videojuego_id)
    db.delete(videojuego)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
