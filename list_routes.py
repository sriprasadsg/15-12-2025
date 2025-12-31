import sys
sys.path.append('backend')
from backend.app import app


print("Listing static routes:")
for route in app.routes:
    if "static" in str(route.path) or "static" in str(route.name):
        print(f"Path: {route.path}, Name: {route.name}")

