from sqlalchemy import Column, ForeignKey, Integer, String, Text

from .database import Base


class Usuario(Base):
    __tablename__ = "usuarios"

    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(30), nullable=False)
    apellido = Column(String(30), nullable=True)
    tipo_documento = Column(String(2), nullable=True)
    numero_documento = Column(String(30), nullable=True)
    direccion = Column(String(200), nullable=True)
    telefono = Column(String(20), nullable=True)
    email = Column(String(254), unique=True, index=True, nullable=False)
    password_hash = Column(String(60), nullable=False)


class PasswordResetToken(Base):
    __tablename__ = "password_reset_tokens"

    token_hash = Column(String(64), primary_key=True)
    user_id = Column(
        Integer,
        ForeignKey("usuarios.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    expires_at = Column(Integer, nullable=False, index=True)


class Videojuego(Base):
    __tablename__ = "videojuegos"

    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(120), nullable=False)
    plataforma = Column(String(100), nullable=False)
    genero = Column(String(100), nullable=False)
    anio = Column(Integer, nullable=False)
    descripcion = Column(Text, nullable=False)
    imagen_url = Column(String(2048), nullable=False)
    precio_referencia = Column(Integer, nullable=False)
    precio_tienda = Column(Integer, nullable=False)
    copias = Column(String(100), nullable=True)
    ventas_fecha = Column(String(120), nullable=True)
    url_oficial = Column(String(2048), nullable=True)


class EstadoCatalogo(Base):
    __tablename__ = "estado_catalogo"

    id = Column(Integer, primary_key=True)


class OrdenPago(Base):
    __tablename__ = "ordenes_pago"

    referencia = Column(String(64), primary_key=True)
    monto_centavos = Column(Integer, nullable=False)
    estado = Column(String(20), nullable=False, default="PENDING")
    transaccion_wompi_id = Column(String(100), nullable=True, unique=True)
