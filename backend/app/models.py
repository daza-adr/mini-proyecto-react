from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text, func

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


class Empleado(Base):
    __tablename__ = "empleados"

    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(60), nullable=False)
    email = Column(String(254), unique=True, index=True, nullable=False)
    password_hash = Column(String(60), nullable=False)


class ConfiguracionPermisos(Base):
    __tablename__ = "configuracion_permisos"

    id = Column(Integer, primary_key=True)
    empleado_dashboard = Column(Boolean, nullable=False, default=True)
    empleado_pedidos = Column(Boolean, nullable=False, default=True)
    empleado_catalogo = Column(Boolean, nullable=False, default=True)
    empleado_clientes = Column(Boolean, nullable=False, default=True)
    empleado_servicios = Column(Boolean, nullable=False, default=True)
    cliente_registro_inicio_sesion = Column(Boolean, nullable=False, default=True)
    cliente_compras = Column(Boolean, nullable=False, default=True)
    cliente_historial_pedidos = Column(Boolean, nullable=False, default=True)
    cliente_chatbot = Column(Boolean, nullable=False, default=True)


class PermisosEmpleado(Base):
    __tablename__ = "permisos_empleados"

    empleado_id = Column(
        Integer,
        ForeignKey("empleados.id", ondelete="CASCADE"),
        primary_key=True,
    )
    empleado_dashboard = Column(Boolean, nullable=False, default=True)
    empleado_pedidos = Column(Boolean, nullable=False, default=True)
    empleado_catalogo = Column(Boolean, nullable=False, default=True)
    empleado_clientes = Column(Boolean, nullable=False, default=True)
    empleado_servicios = Column(Boolean, nullable=False, default=True)


class PermisosUsuario(Base):
    __tablename__ = "permisos_usuarios"

    usuario_id = Column(
        Integer,
        ForeignKey("usuarios.id", ondelete="CASCADE"),
        primary_key=True,
    )
    cliente_registro_inicio_sesion = Column(Boolean, nullable=False, default=True)
    cliente_compras = Column(Boolean, nullable=False, default=True)
    cliente_historial_pedidos = Column(Boolean, nullable=False, default=True)
    cliente_chatbot = Column(Boolean, nullable=False, default=True)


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


class Servicio(Base):
    __tablename__ = "servicios"

    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(120), nullable=False)
    descripcion = Column(Text, nullable=False)
    caracteristicas_json = Column(Text, nullable=False, default="[]")
    condiciones = Column(Text, nullable=False)
    precio_centavos = Column(Integer, nullable=True)
    icono = Column(String(16), nullable=False, default="◈")
    activo = Column(Boolean, nullable=False, default=True)


class EstadoCatalogo(Base):
    __tablename__ = "estado_catalogo"

    id = Column(Integer, primary_key=True)


class OrdenPago(Base):
    __tablename__ = "ordenes_pago"

    referencia = Column(String(64), primary_key=True)
    usuario_id = Column(
        Integer,
        ForeignKey("usuarios.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    fecha_creacion = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    estado_pedido = Column(String(20), nullable=False, default="PENDING")
    monto_centavos = Column(Integer, nullable=False)
    estado = Column(String(20), nullable=False, default="PENDING")
    subtotal_centavos = Column(Integer, nullable=False, default=0)
    costos_adicionales_centavos = Column(Integer, nullable=False, default=0)
    detalle_pedido = Column(Text, nullable=False, default="[]")
    nombre_completo = Column(String(120), nullable=True)
    correo_cliente = Column(String(254), nullable=True)
    telefono_cliente = Column(String(20), nullable=True)
    direccion_entrega = Column(String(200), nullable=True)
    ciudad = Column(String(100), nullable=True)
    departamento = Column(String(100), nullable=True)
