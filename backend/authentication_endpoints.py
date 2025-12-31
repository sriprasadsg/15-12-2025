from fastapi import APIRouter, Depends, HTTPException, status, Body
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from authentication_service import create_access_token, get_current_user, Token, ACCESS_TOKEN_EXPIRE_MINUTES
from database import get_database
from models import User
from auth_utils import verify_password
from pydantic import BaseModel
from datetime import timedelta

class LoginRequest(BaseModel):
    username: str | None = None
    email: str | None = None
    password: str
    
    def get_identifier(self):
        """Get the username or email field"""
        return self.email or self.username

router = APIRouter(
    prefix="/api/auth",
    tags=["Authentication"]
)

@router.post("/login", response_model=Token)
async def login_for_access_token(login_request: LoginRequest):
    db = get_database()
    identifier = login_request.get_identifier()
    print(f"[DEBUG] Login attempt for identifier: {identifier}")
    
    # Check username OR email
    user = await db.users.find_one({
        "$or": [
            {"username": identifier},
            {"email": identifier}
        ]
    })
    
    # 1. Check if user exists
    if not user:
        print(f"[DEBUG] User NOT found for identifier: {identifier}")
        # Fallback for seeded users who might use "username" field only
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"DEBUG: User not found for {identifier}",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # 2. Verify Password 
    if not verify_password(login_request.password, user['password']):
        print(f"[DEBUG] Password verification FAILED for user: {identifier}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"DEBUG: Password verification FAILED for {identifier}",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # 3. Create Token
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    
    # Get role and tenant
    role = user.get("role", "user")
    tenant_id = user.get("tenantId", "default")
    
    access_token = create_access_token(
        data={"sub": user["email"], "role": role, "tenant_id": tenant_id},
        expires_delta=access_token_expires
    )
    
    # Prepare user object for frontend (exclude password)
    user_data = {k: v for k, v in user.items() if k != 'password' and k != '_id'}
    if 'id' not in user_data:
        user_data['id'] = str(user.get('_id', ''))

    return {
        "access_token": access_token, 
        "token_type": "bearer",
        "success": True,
        "user": user_data
    }

@router.get("/me")
async def read_users_me(current_user: dict = Depends(get_current_user)):
    return current_user
