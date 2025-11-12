# Smart IP Tracker, Allocator and Reservation System

A comprehensive full-stack web application for managing and monitoring IP addresses across network subnets.

## 🚀 Features

- **Dashboard** - Real-time statistics with charts (Pie, Line graphs using Recharts)
- **IP Management** - Allocate, release, reserve IPs with status tracking
- **Device Management** - Add devices, ping connectivity, view status
- **Reservation System** - Temporary/permanent IP reservations with expiry tracking
- **Network Scanner** - Automatic IP discovery and conflict detection using Python/Scapy
- **Subnet Management** - Admin-controlled subnet configuration
- **Activity Logs** - Complete audit trail with CSV export
- **User Authentication** - JWT-based with role-based access (Admin/Network Staff)
- **Notifications** - Real-time alerts for conflicts and events
- **Responsive UI** - Modern Tailwind CSS design

## 🛠️ Tech Stack

### Frontend
- React 18
- Tailwind CSS
- Recharts (charts/graphs)
- React Router
- Axios
- Socket.IO Client
- React Hot Toast

### Backend
- Node.js + Express.js
- PostgreSQL (via Supabase)
- JWT Authentication
- Socket.IO
- Nodemailer (email alerts)
- Winston (logging)

### Scanner Service
- Python 3
- Flask
- Scapy (ARP scanning)
- Python-nmap

### Database
- Supabase (PostgreSQL)

## 📦 Installation

### Prerequisites
- Node.js v16+
- Python 3.8+
- PostgreSQL/Supabase account

### 1. Database Setup

1. Create a Supabase account at https://supabase.com
2. Create a new project
3. Run the schema from `backend/database/schema.sql` in the Supabase SQL editor
4. Get your Supabase URL and API keys

### 2. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
# Edit .env and add your Supabase credentials and other config
npm start
```

The backend will run on http://localhost:5000

### 3. Scanner Service Setup

```bash
cd scanner-service
pip install -r requirements.txt
cp .env.example .env
# Edit .env if needed
python app.py
```

The scanner service will run on http://localhost:8000

**Note:** Scapy requires administrator/root privileges for ARP scanning on some systems.

### 4. Frontend Setup

```bash
cd frontend
npm install
npm start
```

The frontend will run on http://localhost:3000

## 🔧 Configuration

### Backend (.env)
```
PORT=5000
SUPABASE_URL=your_supabase_url
SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_KEY=your_service_key
JWT_SECRET=your_secret_key
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email
EMAIL_PASSWORD=your_app_password
SCANNER_SERVICE_URL=http://localhost:8000
FRONTEND_URL=http://localhost:3000
```

### Scanner Service (.env)
```
PORT=8000
BACKEND_URL=http://localhost:5000
```

## 👤 Default Login

After running the database schema, you can login with:
- **Username:** `admin`
- **Password:** `admin123`

⚠️ **Important:** Change this password in production!

## 📡 API Endpoints

### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration
- `GET /api/auth/me` - Get current user
- `PUT /api/auth/profile` - Update profile
- `PUT /api/auth/change-password` - Change password

### IP Management
- `GET /api/ip` - Get all IPs (with filters)
- `GET /api/ip/summary` - Get IP statistics
- `POST /api/ip/allocate` - Allocate IP to device
- `POST /api/ip/release` - Release IP
- `POST /api/ip/bulk-add` - Bulk add IPs
- `GET /api/ip/conflicts` - Get IP conflicts
- `GET /api/ip/trends` - Get allocation trends

### Devices
- `GET /api/devices` - Get all devices
- `POST /api/devices` - Add device
- `PUT /api/devices/:id` - Update device
- `DELETE /api/devices/:id` - Delete device
- `POST /api/devices/:id/ping` - Ping device
- `GET /api/devices/stats` - Get device statistics

### Reservations
- `GET /api/reservations` - Get all reservations
- `POST /api/reservations` - Create reservation
- `PUT /api/reservations/:id` - Update reservation
- `DELETE /api/reservations/:id` - Cancel reservation
- `GET /api/reservations/expiring` - Get expiring reservations

### Subnets (Admin only)
- `GET /api/subnets` - Get all subnets
- `POST /api/subnets` - Create subnet
- `PUT /api/subnets/:id` - Update subnet
- `DELETE /api/subnets/:id` - Delete subnet

### Logs
- `GET /api/logs` - Get logs with filters
- `GET /api/logs/export` - Export logs to CSV
- `GET /api/logs/stats` - Get log statistics

### Notifications
- `GET /api/notifications` - Get user notifications
- `GET /api/notifications/unread-count` - Get unread count
- `PUT /api/notifications/:id/read` - Mark as read
- `PUT /api/notifications/mark-all-read` - Mark all as read

### Scanner
- `POST /api/scan/subnet/:subnet_id` - Trigger subnet scan
- `POST /api/scan/result` - Receive scan results (from scanner service)
- `GET /api/scan/jobs` - Get scan job history

## 🚀 Deployment

### Frontend (Vercel)

1. Push code to GitHub
2. Import project in Vercel
3. Set build command: `npm run build`
4. Set output directory: `build`
5. Add environment variable: `REACT_APP_API_URL=your_backend_url`

### Backend (Render)

1. Push code to GitHub
2. Create new Web Service in Render
3. Connect repository
4. Set build command: `npm install`
5. Set start command: `npm start`
6. Add all environment variables from .env

### Scanner Service (Render/Railway)

1. Create Python service
2. Set start command: `python app.py`
3. Add environment variables

## 📊 Database Schema

Main tables:
- `users` - User accounts with roles
- `subnets` - Network subnet definitions
- `ip_pool` - IP address inventory
- `devices` - Network devices
- `reservations` - IP reservations
- `logs` - Activity audit log
- `notifications` - User notifications
- `scan_jobs` - Network scan history
- `system_config` - System configuration

## 🔒 Security Features

- JWT-based authentication
- Password hashing with bcrypt
- Role-based access control (Admin/Network Staff)
- Rate limiting on API endpoints
- HTTPS enforcement
- SQL injection prevention (parameterized queries)
- XSS protection
- CORS configuration

## 🧪 Testing

### API Testing with Postman
1. Import the collection (create from API docs)
2. Set environment variables (base_url, token)
3. Test all endpoints

### Backend Unit Tests (Optional)
```bash
cd backend
npm test
```

## 📝 Project Structure

```
smart-ip-tracker/
├── backend/
│   ├── config/          # Database config
│   ├── database/        # SQL schema
│   ├── middleware/      # Auth & error handling
│   ├── routes/          # API routes
│   ├── utils/           # Logger, email service
│   └── server.js        # Main server file
├── scanner-service/
│   ├── app.py           # Flask app
│   ├── scanner.py       # Network scanning logic
│   └── ping_service.py  # Ping functionality
└── frontend/
    ├── public/          # Static files
    └── src/
        ├── components/  # Reusable components
        ├── contexts/    # React contexts
        ├── pages/       # Page components
        └── services/    # API service
```

## 🤝 Contributing

This is a Computer Networks course project. Contributions and improvements are welcome!

## 📄 License

MIT License

## 🆘 Support

For issues and questions:
1. Check the Help page in the application
2. Review the FAQ section
3. Contact your system administrator

## ✨ Features to Extend

- Two-factor authentication
- Graphical network topology map
- Predictive IP allocation using AI
- SMS alerts via Twilio
- Dark mode
- Mobile app
- Advanced reporting with PDF generation
- DHCP integration
- SNMP device monitoring

---

**Built for Computer Networks Course**

Made with ❤️ using React, Node.js, Python, and Supabase
