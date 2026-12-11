import re
from typing import Literal
from urllib.parse import urlparse

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

TipoDocumento = Literal["CC", "TI", "CE", "PA"]


def _validate_password_requirements(value: str | None) -> str:
    if value is None:
        raise ValueError("La contraseña no puede ser nula.")
    if len(value.encode("utf-8")) > 72:
        raise ValueError("La contraseña no puede superar 72 bytes.")
    if not any("A" <= character <= "Z" for character in value):
        raise ValueError("La contraseña debe incluir una letra mayúscula (A-Z).")
    if not any("a" <= character <= "z" for character in value):
        raise ValueError("La contraseña debe incluir una letra minúscula (a-z).")
    if not any("0" <= character <= "9" for character in value):
        raise ValueError("La contraseña debe incluir un número (0-9).")
    return value


class AdminLogin(BaseModel):
    username: str = Field(min_length=1, max_length=80)
    password: str = Field(min_length=1, max_length=256)


class UsuarioLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=72)

    @field_validator("email")
    @classmethod
    def normalizar_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()

    @field_validator("password")
    @classmethod
    def limitar_password_bcrypt(cls, value: str) -> str:
        if len(value.encode("utf-8")) > 72:
            raise ValueError("La contraseña no puede superar 72 bytes.")
        return value


class PasswordResetRequest(BaseModel):
    email: EmailStr

    @field_validator("email")
    @classmethod
    def normalizar_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class PasswordResetConfirm(BaseModel):
    token: str = Field(min_length=1, max_length=256)
    password: str = Field(min_length=8)

    @field_validator("password")
    @classmethod
    def validar_password(cls, value: str) -> str:
        return _validate_password_requirements(value)


class UsuarioCreate(BaseModel):
    nombre: str = Field(min_length=2, max_length=30)
    apellido: str = Field(min_length=2, max_length=30)
    tipo_documento: TipoDocumento
    numero_documento: str = Field(min_length=4, max_length=30)
    direccion: str = Field(min_length=3, max_length=200)
    telefono: str = Field(min_length=7, max_length=20)
    email: EmailStr
    password: str = Field(min_length=8)
    acepta_tratamiento_datos: Literal[True]
    acepta_tratamiento_datos: Literal[True]

    @field_validator("nombre", "apellido")
    @classmethod
    def nombre_no_vacio(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 2:
            raise ValueError("El nombre debe tener al menos 2 caracteres.")
        return value

    @field_validator("numero_documento", "direccion", "telefono")
    @classmethod
    def texto_requerido_no_vacio(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Este campo no puede estar vacío.")
        return value

    @field_validator("email")
    @classmethod
    def normalizar_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()

    @field_validator("password")
    @classmethod
    def limitar_password_bcrypt(cls, value: str) -> str:
        return _validate_password_requirements(value)


class UsuarioAdminCreate(UsuarioCreate):
    acepta_tratamiento_datos: Literal[True] = True


class UsuarioUpdate(BaseModel):
    nombre: str | None = Field(default=None, min_length=2, max_length=30)
    apellido: str | None = Field(default=None, min_length=2, max_length=30)
    tipo_documento: TipoDocumento | None = None
    numero_documento: str | None = Field(default=None, min_length=4, max_length=30)
    direccion: str | None = Field(default=None, min_length=3, max_length=200)
    telefono: str | None = Field(default=None, min_length=7, max_length=20)
    email: EmailStr | None = None
    password: str | None = Field(default=None, min_length=8)

    @field_validator("nombre", "apellido")
    @classmethod
    def nombre_no_vacio(cls, value: str | None) -> str:
        if value is None:
            raise ValueError("El nombre y apellido no pueden ser nulos.")
        value = value.strip()
        if len(value) < 2:
            raise ValueError("El nombre y apellido deben tener al menos 2 caracteres.")
        return value

    @field_validator("numero_documento", "direccion", "telefono")
    @classmethod
    def texto_requerido_no_nulo(cls, value: str | None) -> str:
        if value is None:
            raise ValueError("Este campo no puede ser nulo.")
        value = value.strip()
        if not value:
            raise ValueError("Este campo no puede estar vacío.")
        return value

    @field_validator("tipo_documento")
    @classmethod
    def tipo_documento_no_nulo(cls, value: TipoDocumento | None) -> TipoDocumento:
        if value is None:
            raise ValueError("El tipo de documento no puede ser nulo.")
        return value

    @field_validator("email")
    @classmethod
    def normalizar_email(cls, value: EmailStr | None) -> str:
        if value is None:
            raise ValueError("El correo no puede ser nulo.")
        return str(value).strip().lower()

    @field_validator("password")
    @classmethod
    def limitar_password_bcrypt(cls, value: str | None) -> str:
        return _validate_password_requirements(value)

    @model_validator(mode="after")
    def requiere_algun_campo(self):
        if not self.model_fields_set:
            raise ValueError("Debes enviar al menos un campo para actualizar.")
        return self


class UsuarioResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nombre: str
    apellido: str | None
    tipo_documento: str | None
    numero_documento: str | None
    direccion: str | None
    telefono: str | None
    email: EmailStr


def _validate_public_url(value: str | None, field_name: str) -> str | None:
    if value is None:
        return None
    value = value.strip()
    parsed = urlparse(value)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise ValueError(f"{field_name} debe ser una URL pública HTTP o HTTPS.")
    return value


class VideojuegoCreate(BaseModel):
    nombre: str = Field(min_length=2, max_length=120)
    plataforma: str = Field(min_length=1, max_length=100)
    genero: str = Field(min_length=1, max_length=100)
    anio: int = Field(ge=1970, le=2100)
    descripcion: str = Field(min_length=1, max_length=1200)
    imagen_url: str = Field(min_length=1, max_length=2048)
    precio_referencia: int = Field(gt=0)
    precio_tienda: int = Field(gt=0)
    copias: str | None = Field(default=None, max_length=100)
    ventas_fecha: str | None = Field(default=None, max_length=120)
    url_oficial: str | None = Field(default=None, max_length=2048)

    @field_validator("nombre", "plataforma", "genero", "descripcion")
    @classmethod
    def texto_no_vacio(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Este campo no puede estar vacío.")
        return value

    @field_validator("imagen_url")
    @classmethod
    def validar_imagen_url(cls, value: str) -> str:
        value = value.strip()
        if value.startswith("asset:") and value[6:] and all(
            character.isalnum() or character == "-"
            for character in value[6:]
        ):
            return value
        validated_url = _validate_public_url(value, "La imagen")
        if validated_url is None:
            raise ValueError("La imagen debe ser una URL pública HTTP o HTTPS.")
        return validated_url

    @field_validator("copias", "ventas_fecha")
    @classmethod
    def normalizar_texto_opcional(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        return value or None

    @field_validator("url_oficial")
    @classmethod
    def validar_url_oficial(cls, value: str | None) -> str | None:
        return _validate_public_url(value, "El enlace oficial")


class VideojuegoResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nombre: str
    plataforma: str
    genero: str
    anio: int
    descripcion: str
    imagen_url: str
    precio_referencia: int
    precio_tienda: int
    copias: str | None
    ventas_fecha: str | None
    url_oficial: str | None


class ServicioCreate(BaseModel):
    nombre: str = Field(min_length=2, max_length=120)
    descripcion: str = Field(min_length=1, max_length=2000)
    caracteristicas: list[str] = Field(min_length=1, max_length=12)
    condiciones: str = Field(min_length=1, max_length=2000)
    precio_centavos: int | None = Field(default=None, ge=0)
    icono: str = Field(default="◈", min_length=1, max_length=16)
    activo: bool = True

    @field_validator("nombre", "descripcion", "condiciones", "icono")
    @classmethod
    def texto_no_vacio(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Este campo no puede estar vacío.")
        return value

    @field_validator("caracteristicas")
    @classmethod
    def normalizar_caracteristicas(cls, values: list[str]) -> list[str]:
        normalized = [value.strip() for value in values]
        if any(not value for value in normalized):
            raise ValueError("Las características no pueden estar vacías.")
        return normalized


class ServicioUpdate(BaseModel):
    nombre: str | None = Field(default=None, min_length=2, max_length=120)
    descripcion: str | None = Field(default=None, min_length=1, max_length=2000)
    caracteristicas: list[str] | None = Field(default=None, min_length=1, max_length=12)
    condiciones: str | None = Field(default=None, min_length=1, max_length=2000)
    precio_centavos: int | None = Field(default=None, ge=0)
    icono: str | None = Field(default=None, min_length=1, max_length=16)
    activo: bool = True

    @field_validator("nombre", "descripcion", "condiciones", "icono")
    @classmethod
    def normalizar_texto_opcional(cls, value: str | None) -> str | None:
        if value is None:
            raise ValueError("Este campo no puede ser nulo.")
        value = value.strip()
        if not value:
            raise ValueError("Este campo no puede estar vacío.")
        return value

    @field_validator("caracteristicas")
    @classmethod
    def normalizar_caracteristicas_opcionales(
        cls,
        values: list[str] | None,
    ) -> list[str]:
        if values is None:
            raise ValueError("Las características no pueden ser nulas.")
        normalized = [value.strip() for value in values]
        if any(not value for value in normalized):
            raise ValueError("Las características no pueden estar vacías.")
        return normalized

    @model_validator(mode="after")
    def requiere_algun_campo(self):
        if not self.model_fields_set:
            raise ValueError("Debes enviar al menos un campo para actualizar.")
        return self


class ServicioResponse(BaseModel):
    id: int
    nombre: str
    descripcion: str
    caracteristicas: list[str]
    condiciones: str
    precio_centavos: int | None
    icono: str
    activo: bool


class CheckoutItem(BaseModel):
    product_id: int = Field(gt=0)
    quantity: int = Field(ge=1, le=5)


class CheckoutRequest(BaseModel):
    nombre_completo: str = Field(min_length=2, max_length=120)
    email: EmailStr
    telefono: str = Field(min_length=7, max_length=20)
    direccion: str = Field(min_length=3, max_length=200)
    ciudad: str = Field(min_length=2, max_length=100)
    departamento: str = Field(min_length=2, max_length=100)
    items: list[CheckoutItem] = Field(min_length=1, max_length=20)

    @field_validator("nombre_completo", "telefono", "direccion", "ciudad", "departamento")
    @classmethod
    def normalizar_datos_cliente(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 2:
            raise ValueError("Ingresa al menos 2 caracteres.")
        return value

    @field_validator("telefono")
    @classmethod
    def validar_telefono_contacto(cls, value: str) -> str:
        if not 7 <= len(re.sub(r"\D", "", value)) <= 15:
            raise ValueError("El número de contacto debe tener entre 7 y 15 dígitos.")
        return value

    @field_validator("direccion")
    @classmethod
    def validar_direccion_entrega(cls, value: str) -> str:
        if len(value) < 3:
            raise ValueError("La dirección debe tener al menos 3 caracteres.")
        return value

    @field_validator("email")
    @classmethod
    def normalizar_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()

    @model_validator(mode="after")
    def productos_unicos(self):
        ids = [item.product_id for item in self.items]
        if len(ids) != len(set(ids)):
            raise ValueError("No repitas un videojuego en el carrito.")
        return self


class PedidoEstadoUpdate(BaseModel):
    estado_pedido: Literal[
        "PENDING",
        "PROCESSING",
        "SHIPPED",
        "DELIVERED",
        "CANCELLED",
    ]


class ChatbotMensaje(BaseModel):
    rol: Literal["user", "assistant"]
    texto: str = Field(min_length=1, max_length=500)


class ChatbotConsulta(BaseModel):
    pregunta: str = Field(min_length=2, max_length=500)
    historial: list[ChatbotMensaje] = Field(default_factory=list, max_length=12)

    @field_validator("pregunta")
    @classmethod
    def pregunta_no_vacia(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 2:
            raise ValueError("Escribe una pregunta de al menos dos caracteres.")
        return value


class ChatbotRespuesta(BaseModel):
    respuesta: str
    accion_texto: str | None = None
    accion_url: str | None = None


class EmpleadoLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=72)

    @field_validator("email")
    @classmethod
    def normalizar_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class EmpleadoCreate(BaseModel):
    nombre: str = Field(min_length=2, max_length=60)
    email: EmailStr
    password: str = Field(min_length=8)

    @field_validator("nombre")
    @classmethod
    def nombre_no_vacio(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 2:
            raise ValueError("El nombre debe tener al menos 2 caracteres.")
        return value

    @field_validator("email")
    @classmethod
    def normalizar_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()

    @field_validator("password")
    @classmethod
    def validar_password(cls, value: str) -> str:
        return _validate_password_requirements(value)


class EmpleadoUpdate(BaseModel):
    nombre: str | None = Field(default=None, min_length=2, max_length=60)
    email: EmailStr | None = None
    password: str | None = Field(default=None, min_length=8)

    @field_validator("nombre")
    @classmethod
    def validar_nombre(cls, value: str | None) -> str:
        if value is None:
            raise ValueError("El nombre no puede ser nulo.")
        value = value.strip()
        if len(value) < 2:
            raise ValueError("El nombre debe tener al menos 2 caracteres.")
        return value

    @field_validator("email")
    @classmethod
    def normalizar_email(cls, value: EmailStr | None) -> str:
        if value is None:
            raise ValueError("El correo no puede ser nulo.")
        return str(value).strip().lower()

    @field_validator("password")
    @classmethod
    def validar_password(cls, value: str | None) -> str:
        return _validate_password_requirements(value)

    @model_validator(mode="after")
    def requiere_algun_campo(self):
        if not self.model_fields_set:
            raise ValueError("Debes enviar al menos un campo para actualizar.")
        return self


class EmpleadoResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nombre: str
    email: EmailStr


class PermisosResponse(BaseModel):
    empleado_dashboard: bool
    empleado_pedidos: bool
    empleado_catalogo: bool
    empleado_clientes: bool
    empleado_servicios: bool
    cliente_registro_inicio_sesion: bool
    cliente_compras: bool
    cliente_historial_pedidos: bool
    cliente_chatbot: bool


class PermisosUpdate(BaseModel):
    empleado_dashboard: bool | None = None
    empleado_pedidos: bool | None = None
    empleado_catalogo: bool | None = None
    empleado_clientes: bool | None = None
    empleado_servicios: bool | None = None
    cliente_registro_inicio_sesion: bool | None = None
    cliente_compras: bool | None = None
    cliente_historial_pedidos: bool | None = None
    cliente_chatbot: bool | None = None

    @model_validator(mode="after")
    def requiere_algun_permiso(self):
        if not self.model_fields_set:
            raise ValueError("Debes enviar al menos un permiso para actualizar.")
        if any(getattr(self, field) is None for field in self.model_fields_set):
            raise ValueError("Los permisos no pueden ser nulos.")
        return self


class PermisosEmpleadoResponse(BaseModel):
    empleado_dashboard: bool
    empleado_pedidos: bool
    empleado_catalogo: bool
    empleado_clientes: bool
    empleado_servicios: bool


class PermisosEmpleadoUpdate(BaseModel):
    empleado_dashboard: bool | None = None
    empleado_pedidos: bool | None = None
    empleado_catalogo: bool | None = None
    empleado_clientes: bool | None = None
    empleado_servicios: bool | None = None

    @model_validator(mode="after")
    def requiere_algun_permiso(self):
        if not self.model_fields_set:
            raise ValueError("Debes enviar al menos un permiso para actualizar.")
        if any(getattr(self, field) is None for field in self.model_fields_set):
            raise ValueError("Los permisos no pueden ser nulos.")
        return self


class PermisosUsuarioResponse(BaseModel):
    cliente_registro_inicio_sesion: bool
    cliente_compras: bool
    cliente_historial_pedidos: bool
    cliente_chatbot: bool


class PermisosUsuarioUpdate(BaseModel):
    cliente_registro_inicio_sesion: bool | None = None
    cliente_compras: bool | None = None
    cliente_historial_pedidos: bool | None = None
    cliente_chatbot: bool | None = None

    @model_validator(mode="after")
    def requiere_algun_permiso(self):
        if not self.model_fields_set:
            raise ValueError("Debes enviar al menos un permiso para actualizar.")
        if any(getattr(self, field) is None for field in self.model_fields_set):
            raise ValueError("Los permisos no pueden ser nulos.")
        return self
