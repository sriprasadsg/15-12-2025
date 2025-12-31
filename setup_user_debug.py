
from passlib.context import CryptContext
import traceback

print("Testing bcrypt hashing...")

try:
    pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
    hash = pwd_context.hash("password123")
    print(f"Success! Hash: {hash}")
except Exception as e:
    print("Failed to hash!")
    traceback.print_exc()

print("\nTesting user creation...")
try:
    from pymongo import MongoClient
    client = MongoClient('mongodb://localhost:27017')
    db = client['omni_platform']
    db.users.insert_one({"test": "entry"})
    print("MongoDB write success")
    db.users.delete_one({"test": "entry"})
except Exception as e:
    print("MongoDB fail!")
    traceback.print_exc()
