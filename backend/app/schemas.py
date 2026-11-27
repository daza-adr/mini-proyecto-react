from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator


class UsuarioCreate(BaseModel):
    nombre: str = Field(min_length=2, max_length=80)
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
    def limitar_password_bcrypt(cls, value: str) -> str:
        if len(value.encode("utf-8")) > 72:
            raise ValueError("La contraseña no puede superar 72 bytes.")
        return value


class UsuarioUpdate(BaseModel):
    nombre: str | None = Field(default=None, min_length=2, max_length=80)
    email: EmailStr | None = None
    password: str | None = Field(default=None, min_length=8)

    @field_validator("nombre")
    @classmethod
    def nombre_no_vacio(cls, value: str | None) -> str:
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
    def limitar_password_bcrypt(cls, value: str | None) -> str:
        if value is None:
            raise ValueError("La contraseña no puede ser nula.")
        if len(value.encode("utf-8")) > 72:
            raise ValueError("La contraseña no puede superar 72 bytes.")
        return value

    @model_validator(mode="after")
    def requiere_algun_campo(self):
        if not self.model_fields_set:
            raise ValueError("Debes enviar al menos un campo para actualizar.")
        return self


class UsuarioResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nombre: str
    email: EmailStr
