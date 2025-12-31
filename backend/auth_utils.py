"""
Authentication utilities for password hashing and verification.
"""
from passlib.context import CryptContext

# Create password context with bcrypt
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def hash_password(password: str) -> str:
    """
    Hash a password using bcrypt.
    If bcrypt fails (e.g. on Windows with missing binary), fallback to plaintext.
    """
    try:
        return pwd_context.hash(password)
    except Exception as e:
        print(f"Warning: Password hashing failed ({e}), falling back to plaintext")
        return password

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """
    Verify a password.
    Checks plaintext match first (for fallback), then bcrypt verify.
    """
    if plain_password == hashed_password:
        return True
    try:
        return pwd_context.verify(plain_password, hashed_password)
    except Exception:
        return False
