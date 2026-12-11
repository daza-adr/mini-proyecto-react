import os
import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database import Base
from app.models import Empleado, PermisosEmpleado, PermisosUsuario, Usuario
from app.permissions import require_customer_feature
from app.routes.admin import (
    actualizar_permisos_administrador,
    actualizar_permisos_empleado,
    actualizar_permisos_usuario,
    consultar_permisos_administrador,
    consultar_permisos_empleado,
    consultar_permisos_usuario,
)
from app.routes.empleados import crear_empleado, iniciar_sesion_empleado
from app.schemas import (
    EmpleadoLogin,
    PermisosEmpleadoUpdate,
    PermisosUpdate,
    PermisosUsuarioUpdate,
    UsuarioAdminCreate,
)
from app.security import (
    create_admin_token,
    create_employee_token,
    get_current_employee,
    require_staff_permission,
)


class EmployeeSecurityTests(unittest.TestCase):
    def setUp(self):
        self.environment = patch.dict(
            os.environ,
            {
                "ADMIN_USERNAME": "admin",
                "SECRET_KEY": "test-secret-key-with-at-least-32-bytes",
            },
        )
        self.environment.start()
        self.addCleanup(self.environment.stop)

    def test_employee_token_resolves_existing_employee(self):
        employee = Empleado(id=7, nombre="Equipo", email="staff@example.com")
        db = Mock()
        db.get.return_value = employee
        credentials = HTTPAuthorizationCredentials(
            scheme="Bearer",
            credentials=create_employee_token(employee.id),
        )

        self.assertIs(get_current_employee(credentials, db), employee)

    def test_admin_token_is_not_accepted_as_employee_token(self):
        credentials = HTTPAuthorizationCredentials(
            scheme="Bearer",
            credentials=create_admin_token("admin"),
        )

        with self.assertRaises(HTTPException) as error:
            get_current_employee(credentials, Mock())

        self.assertEqual(error.exception.status_code, 401)

    def test_employee_login_returns_a_token_for_the_created_account(self):
        engine = create_engine("sqlite+pysqlite:///:memory:")
        Base.metadata.create_all(engine)
        try:
            with Session(engine) as db:
                employee = crear_empleado(
                    "Equipo",
                    "staff@example.com",
                    "StrongPass1",
                    db,
                )
                result = iniciar_sesion_empleado(
                    EmpleadoLogin(
                        email="staff@example.com",
                        password="StrongPass1",
                    ),
                    db,
                )
                credentials = HTTPAuthorizationCredentials(
                    scheme="Bearer",
                    credentials=result["access_token"],
                )

                self.assertEqual(
                    get_current_employee(credentials, db).id,
                    employee.id,
                )
        finally:
            engine.dispose()


class FeaturePermissionTests(unittest.TestCase):
    def test_employee_cannot_use_disabled_global_permission(self):
        permission_check = require_staff_permission("catalog")
        staff = {"role": "employee", "employee": SimpleNamespace(id=12)}
        settings = SimpleNamespace(empleado_catalogo=False)
        db = Mock()
        db.get.return_value = None
        with patch("app.permissions.get_permission_settings", return_value=settings):
            with self.assertRaises(HTTPException) as error:
                permission_check(staff, db)

        self.assertEqual(error.exception.status_code, 403)

    def test_employee_account_permission_overrides_disabled_global_default(self):
        permission_check = require_staff_permission("catalog")
        staff = {"role": "employee", "employee": SimpleNamespace(id=12)}
        db = Mock()
        db.get.return_value = SimpleNamespace(empleado_catalogo=True)
        settings = SimpleNamespace(empleado_catalogo=False)
        with patch("app.permissions.get_permission_settings", return_value=settings):
            self.assertIs(permission_check(staff, db), staff)

    def test_admin_is_not_limited_by_employee_permissions(self):
        permission_check = require_staff_permission("catalog")
        staff = {"role": "admin", "username": "admin"}

        self.assertIs(permission_check(staff, Mock()), staff)

    def test_customer_endpoint_rejects_disabled_feature(self):
        feature_check = require_customer_feature("shopping")
        settings = SimpleNamespace(cliente_compras=False)
        with patch("app.permissions.get_permission_settings", return_value=settings):
            with self.assertRaises(HTTPException) as error:
                feature_check(Mock(), None)

        self.assertEqual(error.exception.status_code, 403)

    def test_customer_account_permission_overrides_disabled_global_default(self):
        feature_check = require_customer_feature("shopping")
        settings = SimpleNamespace(cliente_compras=False)
        db = Mock()
        db.get.return_value = SimpleNamespace(cliente_compras=True)
        with patch("app.permissions.get_permission_settings", return_value=settings):
            self.assertIsNone(feature_check(db, 7))

    def test_employee_can_have_an_individual_permission_disabled(self):
        permission_check = require_staff_permission("catalog")
        staff = {"role": "employee", "employee": SimpleNamespace(id=12)}
        db = Mock()
        db.get.return_value = SimpleNamespace(empleado_catalogo=False)
        settings = SimpleNamespace(empleado_catalogo=True)
        with patch("app.permissions.get_permission_settings", return_value=settings):
            with self.assertRaises(HTTPException) as error:
                permission_check(staff, db)

        self.assertEqual(error.exception.status_code, 403)

    def test_customer_can_have_an_individual_feature_disabled(self):
        feature_check = require_customer_feature("shopping")
        db = Mock()
        db.get.return_value = SimpleNamespace(cliente_compras=False)
        settings = SimpleNamespace(cliente_compras=True)
        with patch("app.permissions.get_permission_settings", return_value=settings):
            with self.assertRaises(HTTPException) as error:
                feature_check(db, 7)

        self.assertEqual(error.exception.status_code, 403)

    def test_staff_can_create_customer_without_registration_consent_form(self):
        user = UsuarioAdminCreate.model_validate({
            "nombre": "Cliente",
            "apellido": "Prueba",
            "tipo_documento": "CC",
            "numero_documento": "12345",
            "direccion": "Calle 123",
            "telefono": "3001234567",
            "email": "cliente@example.com",
            "password": "StrongPass1",
        })

        self.assertTrue(user.acepta_tratamiento_datos)


class PermissionPersistenceTests(unittest.TestCase):
    def test_patch_persists_only_the_selected_global_permission(self):
        engine = create_engine("sqlite+pysqlite:///:memory:")
        Base.metadata.create_all(engine)
        try:
            with Session(engine) as db:
                consultar_permisos_administrador(db)
                updated = actualizar_permisos_administrador(
                    PermisosUpdate(cliente_compras=False),
                    db,
                )
                reloaded = consultar_permisos_administrador(db)

            self.assertFalse(updated["cliente_compras"])
            self.assertFalse(reloaded["cliente_compras"])
            self.assertTrue(reloaded["empleado_dashboard"])
        finally:
            engine.dispose()

    def test_account_permission_endpoints_persist_employee_and_customer_settings(self):
        engine = create_engine("sqlite+pysqlite:///:memory:")
        Base.metadata.create_all(engine)
        try:
            with Session(engine) as db:
                employee = Empleado(
                    nombre="Equipo",
                    email="staff@example.com",
                    password_hash="hash",
                )
                user = Usuario(
                    nombre="Cliente",
                    email="client@example.com",
                    password_hash="hash",
                )
                db.add_all([employee, user])
                db.commit()

                default_employee = consultar_permisos_empleado(employee.id, db)
                updated_employee = actualizar_permisos_empleado(
                    employee.id,
                    PermisosEmpleadoUpdate(empleado_catalogo=False),
                    db,
                )
                reloaded_employee = consultar_permisos_empleado(employee.id, db)
                updated_user = actualizar_permisos_usuario(
                    user.id,
                    PermisosUsuarioUpdate(cliente_compras=False),
                    db,
                )
                reloaded_user = consultar_permisos_usuario(user.id, db)

            self.assertTrue(default_employee["empleado_catalogo"])
            self.assertFalse(updated_employee["empleado_catalogo"])
            self.assertFalse(reloaded_employee["empleado_catalogo"])
            self.assertTrue(reloaded_employee["empleado_pedidos"])
            self.assertFalse(updated_user["cliente_compras"])
            self.assertFalse(reloaded_user["cliente_compras"])
            self.assertTrue(reloaded_user["cliente_chatbot"])
        finally:
            engine.dispose()

    def test_individual_permissions_override_global_defaults(self):
        engine = create_engine("sqlite+pysqlite:///:memory:")
        Base.metadata.create_all(engine)
        try:
            with Session(engine) as db:
                employee = Empleado(
                    nombre="Equipo",
                    email="staff@example.com",
                    password_hash="hash",
                )
                user = Usuario(
                    nombre="Cliente",
                    email="client@example.com",
                    password_hash="hash",
                )
                db.add_all([employee, user])
                db.commit()
                actualizar_permisos_administrador(
                    PermisosUpdate(
                        empleado_catalogo=False,
                        cliente_chatbot=False,
                    ),
                    db,
                )
                self.assertFalse(consultar_permisos_empleado(employee.id, db)["empleado_catalogo"])
                self.assertFalse(consultar_permisos_usuario(user.id, db)["cliente_chatbot"])

                actualizar_permisos_empleado(
                    employee.id,
                    PermisosEmpleadoUpdate(empleado_catalogo=True),
                    db,
                )
                actualizar_permisos_usuario(
                    user.id,
                    PermisosUsuarioUpdate(cliente_chatbot=True),
                    db,
                )

                staff_check = require_staff_permission("catalog")
                staff = {"role": "employee", "employee": employee}
                self.assertIs(staff_check(staff, db), staff)
                self.assertIsNone(require_customer_feature("chatbot")(db, user.id))
        finally:
            engine.dispose()

if __name__ == "__main__":
    unittest.main()
