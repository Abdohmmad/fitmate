"""Stands in for argon2-cffi, which needs compiled code. In the page the account is opened without a password:
the app makes a long random one that nobody sees, and the database never leaves the device."""
import hashlib
import hmac

from .exceptions import VerificationError


class PasswordHasher:
    def __init__(self, **_):
        pass

    def hash(self, password):
        return hashlib.sha256(password.encode()).hexdigest()

    def verify(self, hashed, password):
        if not hmac.compare_digest(hashed, self.hash(password)):
            raise VerificationError
        return True
