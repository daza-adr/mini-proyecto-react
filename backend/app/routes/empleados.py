from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..auth import hash_password, verify_password
from ..database import get_db
from ..models import Empleado
from ..schemas import EmpleadoLogin, EmpleadoResponse
from ..security import ACCESS_TOKEN_MINUTES, create_employee_token

router = APIRouter(prefix="/empleados", tags=["empleados"])


@router.post("/login")
def iniciar_sesion_empleado(
    datos: EmpleadoLogin,
    db: Session = Depends(get_db),
):
    employee = db.scalar(select(Empleado).where(Empleado.email == datos.email))
    if employee is None or not verify_password(datos.password, employee.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Correo electrónico o contraseña incorrectos.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return {
        "access_token": create_employee_token(employee.id),
        "token_type": "bearer",
        "expires_in": ACCESS_TOKEN_MINUTES * 60,
        "employee": EmpleadoResponse.model_validate(employee),
    }


def crear_empleado(
    nombre: str,
    email: str,
    password: str,
    db: Session,
) -> Empleado:
    employee = Empleado(
        nombre=nombre,
        email=email,
        password_hash=hash_password(password),
    )
    db.add(employee)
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
