from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timedelta
import jwt
import random

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Secret Key (in production, use a secure secret)
JWT_SECRET = "dental_app_secret_key_change_in_production"
JWT_ALGORITHM = "HS256"

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Security
security = HTTPBearer()

# Pydantic Models
class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    phone_number: str
    role: str  # 'dentist' or 'lab'
    is_active: bool = True
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

class OTPRequest(BaseModel):
    phone_number: str
    role: str

class OTPVerification(BaseModel):
    phone_number: str
    otp: str
    role: str

class OTPStorage(BaseModel):
    phone_number: str
    otp: str
    role: str
    created_at: datetime = Field(default_factory=datetime.utcnow)
    expires_at: datetime = Field(default_factory=lambda: datetime.utcnow() + timedelta(minutes=10))

class LoginResponse(BaseModel):
    token: str
    user_id: str
    role: str
    message: str

class DashboardStats(BaseModel):
    total_orders: int = 0
    pending_orders: int = 0
    completed_orders: int = 0
    total_labs: int = 0
    new_orders: int = 0
    in_progress: int = 0

class ChatMessage(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    conversation_id: str
    sender_id: str
    sender_type: str  # 'dentist' or 'lab'
    text: str
    message_type: str = 'text'  # 'text', 'image', 'order_update'
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    is_read: bool = False
    order_reference: Optional[str] = None

class ChatConversation(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    dentist_id: str
    lab_id: str
    dentist_name: str
    lab_name: str
    last_message: str
    last_message_time: datetime = Field(default_factory=datetime.utcnow)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    order_reference: Optional[str] = None

class SendMessageRequest(BaseModel):
    text: str
    message_type: str = 'text'
    order_reference: Optional[str] = None

# Helper Functions
def generate_otp() -> str:
    """Generate a 6-digit OTP"""
    return str(random.randint(100000, 999999))

def create_jwt_token(user_id: str, role: str) -> str:
    """Create JWT token for user"""
    payload = {
        "user_id": user_id,
        "role": role,
        "exp": datetime.utcnow() + timedelta(hours=24)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    """Verify JWT token and return current user"""
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get("user_id")
        role = payload.get("role")
        
        if not user_id or not role:
            raise HTTPException(status_code=401, detail="Invalid token")
        
        # Get user from database
        user = await db.users.find_one({"id": user_id})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# Authentication Routes
@api_router.post("/auth/send-otp")
async def send_otp(request: OTPRequest):
    """Send OTP to phone number"""
    # Validate phone number format
    if not request.phone_number.isdigit() or len(request.phone_number) != 10:
        raise HTTPException(status_code=400, detail="Invalid phone number format")
    
    if request.role not in ['dentist', 'lab']:
        raise HTTPException(status_code=400, detail="Invalid role")
    
    # Generate OTP
    otp = generate_otp()
    
    # Store OTP in database
    otp_data = OTPStorage(
        phone_number=request.phone_number,
        otp=otp,
        role=request.role
    )
    
    # Remove any existing OTP for this phone number
    await db.otp_storage.delete_many({"phone_number": request.phone_number})
    
    # Insert new OTP
    await db.otp_storage.insert_one(otp_data.dict())
    
    # In production, send SMS here
    # For now, log the OTP (remove in production)
    print(f"OTP for {request.phone_number}: {otp}")
    
    return {"message": "OTP sent successfully", "otp": otp}  # Remove otp from response in production

@api_router.post("/auth/verify-otp", response_model=LoginResponse)
async def verify_otp(request: OTPVerification):
    """Verify OTP and login user"""
    # Find OTP in database
    otp_record = await db.otp_storage.find_one({
        "phone_number": request.phone_number,
        "otp": request.otp,
        "role": request.role
    })
    
    if not otp_record:
        raise HTTPException(status_code=400, detail="Invalid OTP")
    
    # Check if OTP is expired
    if datetime.utcnow() > otp_record['expires_at']:
        await db.otp_storage.delete_one({"_id": otp_record["_id"]})
        raise HTTPException(status_code=400, detail="OTP expired")
    
    # Find or create user
    user = await db.users.find_one({
        "phone_number": request.phone_number,
        "role": request.role
    })
    
    if not user:
        # Create new user
        user_data = User(
            phone_number=request.phone_number,
            role=request.role
        )
        await db.users.insert_one(user_data.dict())
        user_id = user_data.id
    else:
        user_id = user["id"]
    
    # Clean up OTP
    await db.otp_storage.delete_one({"_id": otp_record["_id"]})
    
    # Generate JWT token
    token = create_jwt_token(user_id, request.role)
    
    return LoginResponse(
        token=token,
        user_id=user_id,
        role=request.role,
        message="Login successful"
    )

# Dashboard Routes
@api_router.get("/dentist/dashboard")
async def get_dentist_dashboard(current_user: dict = Depends(get_current_user)):
    """Get dentist dashboard data"""
    if current_user["role"] != "dentist":
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Get statistics (for now, return mock data)
    stats = DashboardStats(
        total_orders=5,
        pending_orders=2,
        completed_orders=3,
        total_labs=8
    )
    
    return {"stats": stats.dict()}

@api_router.get("/lab/dashboard")
async def get_lab_dashboard(current_user: dict = Depends(get_current_user)):
    """Get lab dashboard data"""
    if current_user["role"] != "lab":
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Get statistics (for now, return mock data)
    stats = DashboardStats(
        total_orders=12,
        new_orders=3,
        in_progress=4,
        completed_orders=5
    )
    
    return {"stats": stats.dict()}

# Chat Routes
@api_router.get("/dentist/chat/conversations")
async def get_dentist_conversations(current_user: dict = Depends(get_current_user)):
    """Get dentist's chat conversations"""
    if current_user["role"] != "dentist":
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Mock data for now
    conversations = [
        {
            "id": "1",
            "labName": "Premium Dental Lab",
            "labId": "lab1",
            "lastMessage": "The crown for John Smith is ready for pickup. Quality looks excellent!",
            "lastMessageTime": "2024-01-15T14:30:00Z",
            "unreadCount": 2,
            "isOnline": True,
            "avatar": "PD",
            "orderReference": "#ORD-001",
        }
    ]
    
    return {"conversations": conversations}

@api_router.get("/lab/chat/conversations")
async def get_lab_conversations(current_user: dict = Depends(get_current_user)):
    """Get lab's chat conversations"""
    if current_user["role"] != "lab":
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Mock data for now
    conversations = [
        {
            "id": "1",
            "dentistName": "Dr. Sarah Johnson",
            "dentistId": "dentist1",
            "lastMessage": "The crown preparation looks good. When can we expect delivery?",
            "lastMessageTime": "2024-01-15T14:30:00Z",
            "unreadCount": 1,
            "isOnline": True,
            "avatar": "SJ",
            "orderReference": "#ORD-001",
            "priority": "high",
        }
    ]
    
    return {"conversations": conversations}

@api_router.get("/dentist/chat/{conversation_id}/messages")
async def get_dentist_messages(conversation_id: str, current_user: dict = Depends(get_current_user)):
    """Get messages for a dentist's conversation"""
    if current_user["role"] != "dentist":
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Mock messages for now
    messages = [
        {
            "id": "1",
            "text": "Hi! I have a question about the crown order for John Smith.",
            "timestamp": "2024-01-15T10:00:00Z",
            "senderId": "dentist1",
            "senderType": "dentist",
            "isRead": True,
            "messageType": "text",
            "orderReference": "#ORD-001",
        },
        {
            "id": "2",
            "text": "Hello! Sure, what would you like to know about the crown?",
            "timestamp": "2024-01-15T10:05:00Z",
            "senderId": "lab1",
            "senderType": "lab",
            "isRead": True,
            "messageType": "text",
        }
    ]
    
    return {"messages": messages, "isLabOnline": True}

@api_router.get("/lab/chat/{conversation_id}/messages")
async def get_lab_messages(conversation_id: str, current_user: dict = Depends(get_current_user)):
    """Get messages for a lab's conversation"""
    if current_user["role"] != "lab":
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Mock messages for now (same as dentist view but from lab perspective)
    messages = [
        {
            "id": "1",
            "text": "Hi! I have a question about the crown order for John Smith.",
            "timestamp": "2024-01-15T10:00:00Z",
            "senderId": "dentist1",
            "senderType": "dentist",
            "isRead": True,
            "messageType": "text",
            "orderReference": "#ORD-001",
        },
        {
            "id": "2",
            "text": "Hello! Sure, what would you like to know about the crown?",
            "timestamp": "2024-01-15T10:05:00Z",
            "senderId": "lab1",
            "senderType": "lab",
            "isRead": True,
            "messageType": "text",
        }
    ]
    
    return {"messages": messages, "isDentistOnline": True}

@api_router.post("/dentist/chat/{conversation_id}/send")
async def send_dentist_message(conversation_id: str, request: SendMessageRequest, current_user: dict = Depends(get_current_user)):
    """Send a message from dentist"""
    if current_user["role"] != "dentist":
        raise HTTPException(status_code=403, detail="Access denied")
    
    # In a real implementation, save the message to database
    # For now, just return success
    return {"success": True, "message": "Message sent"}

@api_router.post("/lab/chat/{conversation_id}/send")
async def send_lab_message(conversation_id: str, request: SendMessageRequest, current_user: dict = Depends(get_current_user)):
    """Send a message from lab"""
    if current_user["role"] != "lab":
        raise HTTPException(status_code=403, detail="Access denied")
    
    # In a real implementation, save the message to database
    # For now, just return success
    return {"success": True, "message": "Message sent"}

# Test Routes
@api_router.get("/")
async def root():
    return {"message": "Dental Order Management API"}

@api_router.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.utcnow()}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()