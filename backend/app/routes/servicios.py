import json

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Servicio
from ..schemas import ServicioCreate, ServicioResponse, ServicioUpdate
from ..security import require_staff_permission

router = APIRouter(tags=["servicios"])


def _serialize_service(service: Servicio) -> dict:
    features = json.loads(service.caracteristicas_json)
    if not isinstance(features, list) or not all(
        isinstance(feature, str) for feature in features
    ):
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Las características guardadas para este servicio no son válidas.",
        )
    return {
        "id": service.id,
        "nombre": service.nombre,
        "descripcion": service.descripcion,
        "caracteristicas": features,
        "condiciones": service.condiciones,
        "precio_centavos": service.precio_centavos,
        "icono": service.icono,
        "activo": service.activo,
    }


def _get_service(db: Session, service_id: int) -> Servicio:
    service = db.get(Servicio, service_id)
    if service is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Servicio no encontrado.",
        )
    return service


def _apply_service_fields(service: Servicio, fields: dict) -> None:
    if "caracteristicas" in fields:
        service.caracteristicas_json = json.dumps(
            fields.pop("caracteristicas"),
            ensure_ascii=False,
        )
    for field, value in fields.items():
        setattr(service, field, value)


@router.get("/servicios", response_model=list[ServicioResponse])
def listar_servicios(db: Session = Depends(get_db)):
    services = db.scalars(
        select(Servicio)
        .where(Servicio.activo.is_(True))
        .order_by(Servicio.id)
    ).all()
    return [_serialize_service(service) for service in services]


@router.get("/servicios/{service_id}", response_model=ServicioResponse)
def ver_servicio(service_id: int, db: Session = Depends(get_db)):
    service = _get_service(db, service_id)
    if not service.activo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Servicio no encontrado.",
        )
    return _serialize_service(service)


@router.get(
    "/admin/servicios",
    response_model=list[ServicioResponse],
    dependencies=[Depends(require_staff_permission("services"))],
)
def listar_servicios_administrador(db: Session = Depends(get_db)):
    services = db.scalars(select(Servicio).order_by(Servicio.id)).all()
    return [_serialize_service(service) for service in services]


@router.post(
    "/admin/servicios",
    response_model=ServicioResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_staff_permission("services"))],
)
def crear_servicio(
    datos: ServicioCreate,
    db: Session = Depends(get_db),
):
    fields = datos.model_dump()
    features = fields.pop("caracteristicas")
    service = Servicio(
        **fields,
        caracteristicas_json=json.dumps(features, ensure_ascii=False),
    )
    db.add(service)
    db.commit()
    db.refresh(service)
    return _serialize_service(service)


@router.put(
    "/admin/servicios/{service_id}",
    response_model=ServicioResponse,
    dependencies=[Depends(require_staff_permission("services"))],
)
def reemplazar_servicio(
    service_id: int,
    datos: ServicioCreate,
    db: Session = Depends(get_db),
):
    service = _get_service(db, service_id)
    _apply_service_fields(service, datos.model_dump())
    db.commit()
    db.refresh(service)
    return _serialize_service(service)


@router.patch(
    "/admin/servicios/{service_id}",
    response_model=ServicioResponse,
    dependencies=[Depends(require_staff_permission("services"))],
)
def actualizar_servicio(
    service_id: int,
    datos: ServicioUpdate,
    db: Session = Depends(get_db),
):
    service = _get_service(db, service_id)
    _apply_service_fields(service, datos.model_dump(exclude_unset=True))
    db.commit()
    db.refresh(service)
    return _serialize_service(service)


@router.delete(
    "/admin/servicios/{service_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_staff_permission("services"))],
)
def desactivar_servicio(service_id: int, db: Session = Depends(get_db)):
    service = _get_service(db, service_id)
    service.activo = False
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
