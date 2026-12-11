import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from . import models
from .database import Base, SessionLocal, engine
from .routes.admin import router as admin_router
from .routes.chatbot import router as chatbot_router
from .routes.checkout import router as checkout_router
from .routes.empleados import router as empleados_router
from .routes.pedidos import router as pedidos_router
from .routes.servicios import router as servicios_router
from .routes.usuarios import router as usuarios_router
from .routes.videojuegos import router as videojuegos_router
from .permissions import get_permission_settings, router as permissions_router
from .seed import seed_servicios, seed_videojuegos

app = FastAPI(title="API de registro", version="1.0.0")

allowed_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]
allowed_origins.extend(
    origin.strip().rstrip("/")
    for origin in os.getenv("CORS_ORIGINS", "").split(",")
    if origin.strip()
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Content-Type", "Authorization"],
)

app.include_router(usuarios_router)
app.include_router(admin_router)
app.include_router(empleados_router)
app.include_router(permissions_router)
app.include_router(chatbot_router)
app.include_router(checkout_router)
app.include_router(pedidos_router)
app.include_router(servicios_router)
app.include_router(videojuegos_router)


@app.on_event("startup")
def crear_tablas():
    Base.metadata.create_all(bind=engine)
    with engine.begin() as connection:
        connection.execute(text(
            "ALTER TABLE usuarios "
            "ADD COLUMN IF NOT EXISTS apellido VARCHAR(30), "
            "ADD COLUMN IF NOT EXISTS tipo_documento VARCHAR(2), "
            "ADD COLUMN IF NOT EXISTS numero_documento VARCHAR(30), "
            "ADD COLUMN IF NOT EXISTS direccion VARCHAR(200), "
            "ADD COLUMN IF NOT EXISTS telefono VARCHAR(20)"
        ))
        connection.execute(text(
            "ALTER TABLE ordenes_pago "
            "ADD COLUMN IF NOT EXISTS subtotal_centavos INTEGER NOT NULL DEFAULT 0, "
            "ADD COLUMN IF NOT EXISTS costos_adicionales_centavos INTEGER NOT NULL DEFAULT 0, "
            "ADD COLUMN IF NOT EXISTS detalle_pedido TEXT NOT NULL DEFAULT '[]', "
            "ADD COLUMN IF NOT EXISTS usuario_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL, "
            "ADD COLUMN IF NOT EXISTS fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT NOW(), "
            "ADD COLUMN IF NOT EXISTS estado_pedido VARCHAR(20) NOT NULL DEFAULT 'PENDING', "
            "ADD COLUMN IF NOT EXISTS nombre_completo VARCHAR(120), "
            "ADD COLUMN IF NOT EXISTS correo_cliente VARCHAR(254), "
            "ADD COLUMN IF NOT EXISTS telefono_cliente VARCHAR(20), "
            "ADD COLUMN IF NOT EXISTS direccion_entrega VARCHAR(200), "
            "ADD COLUMN IF NOT EXISTS ciudad VARCHAR(100), "
            "ADD COLUMN IF NOT EXISTS departamento VARCHAR(100)"
        ))
    with SessionLocal() as db:
        get_permission_settings(db)
        seed_videojuegos(db)
        seed_servicios(db)


@app.get("/")
def inicio():
    return {"mensaje": "API de registro activa", "documentacion": "/docs"}
