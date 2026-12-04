from sqlalchemy import Column, Integer, String, Text

from .database import Base


class Usuario(Base):
    __tablename__ = "usuarios"

    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(80), nullable=False)
    email = Column(String(254), unique=True, index=True, nullable=False)
    password_hash = Column(String(60), nullable=False)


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
