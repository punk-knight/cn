# Smart IP Tracker - Architecture Overview

## System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      USER BROWSER                            │
│                    (React Frontend)                          │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐      │
│  │Dashboard │ │   IPs    │ │ Devices  │ │   Logs   │      │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘      │
└────────────────────┬─────────────────────────────────────────┘
                     │ HTTP/REST API + WebSocket
                     │
┌────────────────────▼─────────────────────────────────────────┐
│                 BACKEND SERVER                                │
│              (Node.js + Express)                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  API Routes                                           │   │
│  │  /auth  /ip  /devices  /reservations  /subnets       │   │
│  │  /logs  /notifications  /scan                        │   │
│  └──────────────────────────────────────────────────────┘   │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Middleware                                           │   │
│  │  Authentication  |  Authorization  |  Error Handler  │   │
│  └──────────────────────────────────────────────────────┘   │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Services                                             │   │
│  │  Logger  |  Email Service  |  Socket.IO              │   │
│  └──────────────────────────────────────────────────────┘   │
└────────────┬──────────────────────────┬─────────────────────┘
             │                          │
             │                          │ HTTP Requests
    ┌────────▼────────┐        ┌────────▼────────────┐
    │   SUPABASE      │        │  SCANNER SERVICE    │
    │  (PostgreSQL)   │        │  (Python + Flask)   │
    │                 │        │                     │
    │  ┌───────────┐  │        │  ┌──────────────┐  │
    │  │   Users   │  │        │  │ Ping Sweep   │  │
    │  │  Subnets  │  │        │  │ ARP Scanning │  │
    │  │  IP Pool  │  │        │  │ Conflict Det │  │
    │  │  Devices  │  │        │  └──────────────┘  │
    │  │   Logs    │  │        │                     │
    │  └───────────┘  │        └─────────────────────┘
    └─────────────────┘                 │
                                        │
                                        ▼
                              ┌──────────────────┐
                              │  NETWORK SUBNET  │
                              │  IP Discovery    │
                              └──────────────────┘
```

## Data Flow

### 1. User Login
```
User → Frontend → POST /api/auth/login → Backend
                                        ↓
                                   Verify in DB
                                        ↓
                                  Generate JWT
                                        ↓
Frontend ← Token + User Data ← Backend
```

### 2. View Dashboard
```
Frontend → GET /api/ip/summary → Backend → Query DB → Return Stats
        → GET /api/devices/stats
        → GET /api/ip/trends
```

### 3. Network Scan
```
Admin → Frontend → POST /api/scan/subnet/:id → Backend
                                                  ↓
                                          Create Scan Job
                                                  ↓
                                    POST to Scanner Service
                                                  ↓
Scanner Service → Ping Sweep/ARP Scan → Network
                                                  ↓
                      POST /api/scan/result → Backend
                                                  ↓
                                          Update Database
                                                  ↓
                                    Notify Admins (Email/Socket)
```

### 4. IP Allocation
```
Admin → Allocate IP → Frontend → POST /api/ip/allocate → Backend
                                                            ↓
                                                    Update IP Status
                                                            ↓
                                                        Create Log
                                                            ↓
                                        Socket.IO broadcast update
                                                            ↓
                            Frontend receives update → Refresh UI
```

## Technology Stack Details

### Frontend Layer
- **Framework:** React 18
- **Styling:** Tailwind CSS
- **Routing:** React Router v6
- **State:** Context API + Hooks
- **Charts:** Recharts
- **HTTP Client:** Axios
- **Notifications:** React Hot Toast
- **Real-time:** Socket.IO Client

### Backend Layer
- **Runtime:** Node.js
- **Framework:** Express.js
- **Authentication:** JWT (jsonwebtoken)
- **Password Hash:** bcryptjs
- **Database Client:** Supabase SDK
- **Real-time:** Socket.IO
- **Logging:** Winston
- **Email:** Nodemailer
- **Security:** Helmet, CORS, Rate Limiter
- **Validation:** Express Validator

### Scanner Service Layer
- **Language:** Python 3
- **Framework:** Flask
- **Network Scanning:** Scapy
- **Ping:** Subprocess (cross-platform)
- **Concurrency:** Threading
- **HTTP Client:** Requests

### Database Layer
- **Database:** PostgreSQL (via Supabase)
- **ORM:** Direct SQL (Supabase Query Builder)
- **Tables:** 10 main tables
- **Indexes:** Performance optimized
- **Views:** Analytics aggregation

## Security Architecture

```
┌─────────────────────────────────────┐
│  Frontend Security                  │
│  - JWT token storage                │
│  - Auto token refresh               │
│  - XSS protection (React)           │
│  - HTTPS only (production)          │
└───────────┬─────────────────────────┘
            │
            │ JWT Bearer Token
            ▼
┌─────────────────────────────────────┐
│  Backend Security                   │
│  - JWT verification                 │
│  - Role-based access control        │
│  - Rate limiting                    │
│  - Helmet headers                   │
│  - CORS restrictions                │
│  - Input validation                 │
│  - SQL injection prevention         │
└───────────┬─────────────────────────┘
            │
            │ Encrypted Connection
            ▼
┌─────────────────────────────────────┐
│  Database Security                  │
│  - Row Level Security (RLS)         │
│  - Service key authentication       │
│  - SSL/TLS encryption               │
│  - Password hashing (bcrypt)        │
└─────────────────────────────────────┘
```

## Deployment Architecture

```
┌──────────────────┐
│   VERCEL         │
│  (Frontend)      │
│  React App       │
└────────┬─────────┘
         │
         │ HTTPS
         ▼
┌──────────────────┐     ┌──────────────────┐
│   RENDER/RAILWAY │ ←→  │  SUPABASE        │
│  (Backend API)   │     │  (Database)      │
└────────┬─────────┘     └──────────────────┘
         │
         │ HTTP
         ▼
┌──────────────────┐
│  RENDER/RAILWAY  │
│  (Scanner Svc)   │
└──────────────────┘
```

## Module Breakdown

### 1. User Management Module
- Registration, Login, Profile
- JWT token generation
- Role assignment
- Password management

### 2. Dashboard Module
- Summary statistics
- Pie charts (IP usage, device status)
- Line charts (trends)
- Quick actions

### 3. IP Management Module
- IP inventory listing
- Status filters
- Allocation/Release
- Bulk operations
- Search functionality

### 4. Device Management Module
- Device CRUD operations
- MAC address tracking
- Ping testing
- Status monitoring
- Department assignment

### 5. Reservation Management Module
- IP reservation
- Temporary/Permanent types
- Expiry tracking
- Conflict prevention

### 6. Network Scan Module
- Manual subnet scanning
- Automatic discovery
- Conflict detection
- Scan job tracking

### 7. Logs & Reports Module
- Activity logging
- Filtering & search
- CSV export
- Analytics

### 8. Notification Module
- In-app notifications
- Email alerts
- Real-time updates
- Read/Unread tracking

### 9. Admin Configuration Module
- Subnet management
- System settings
- User management
- Configuration

### 10. Help & Support Module
- Quick start guide
- FAQ
- Feature documentation
- Tooltips

## API Endpoint Categories

### Public Endpoints
- POST /api/auth/login
- POST /api/auth/register

### Protected Endpoints (All Users)
- GET /api/ip
- GET /api/devices
- GET /api/logs
- GET /api/notifications

### Admin-Only Endpoints
- POST /api/ip/allocate
- POST /api/ip/release
- POST /api/subnets
- POST /api/scan/subnet/:id

## Database Relationships

```
users ──┬─→ logs (created_by)
        ├─→ devices (created_by)
        ├─→ subnets (created_by)
        ├─→ reservations (created_by)
        └─→ notifications (user_id)

subnets ──┬─→ ip_pool (subnet_id)
          └─→ scan_jobs (subnet_id)

devices ──┬─→ ip_pool (device_id)
          └─→ reservations (device_id)

ip_pool → logs (ip_address)
        → notifications (related_ip)
```

## Real-time Features

1. **Live IP Updates** - Socket.IO broadcasts IP status changes
2. **Device Status** - Real-time online/offline updates
3. **Notifications** - Instant conflict and alert notifications
4. **Scan Progress** - Live scan job status updates

---

**This architecture ensures:**
- ✅ Scalability
- ✅ Security
- ✅ Maintainability
- ✅ Performance
- ✅ Real-time capabilities
- ✅ Microservices flexibility
