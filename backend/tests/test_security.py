import os
import unittest
from unittest.mock import patch

from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials

from app.security import (
    authenticate_admin,
    create_user_token,
    get_current_admin,
    get_current_user,
)

class AdminSecurityTests(unittest.TestCase):
    def setUp(self):
        self.environment = patch.dict(
            os.environ,
            {
                "ADMIN_USERNAME": "admin",
                "ADMIN_PASSWORD": "a-strong-test-password",
                "SECRET_KEY": "test-secret-key-with-at-least-32-bytes",
            },
        )
        self.environment.start()
        self.addCleanup(self.environment.stop)

    def test_admin_login_returns_token_accepted_by_protected_routes(self):
        token = authenticate_admin("admin", "a-strong-test-password")
        credentials = HTTPAuthorizationCredentials(
            scheme="Bearer",
            credentials=token,
        )

        self.assertEqual(get_current_admin(credentials), "admin")

    def test_admin_login_rejects_incorrect_password(self):
        with self.assertRaises(HTTPException) as error:
            authenticate_admin("admin", "incorrect-password")

        self.assertEqual(error.exception.status_code, 401)

    def test_protected_route_rejects_missing_token(self):
        with self.assertRaises(HTTPException) as error:
            get_current_admin(None)

        self.assertEqual(error.exception.status_code, 401)

    def test_protected_route_rejects_user_token(self):
        credentials = HTTPAuthorizationCredentials(
            scheme="Bearer",
            credentials=create_user_token(42),
        )

        with self.assertRaises(HTTPException) as error:
            get_current_admin(credentials)

        self.assertEqual(error.exception.status_code, 401)

    def test_user_token_identifies_only_a_customer_account(self):
        credentials = HTTPAuthorizationCredentials(
            scheme="Bearer",
            credentials=create_user_token(42),
        )

        self.assertEqual(get_current_user(credentials), 42)

    def test_user_dependency_rejects_admin_token(self):
        credentials = HTTPAuthorizationCredentials(
            scheme="Bearer",
            credentials=authenticate_admin("admin", "a-strong-test-password"),
        )

        with self.assertRaises(HTTPException) as error:
            get_current_user(credentials)

        self.assertEqual(error.exception.status_code, 401)


if __name__ == "__main__":
    unittest.main()
