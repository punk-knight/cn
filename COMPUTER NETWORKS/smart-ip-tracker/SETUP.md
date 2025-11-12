# Quick Setup Guide

## Prerequisites Check

Before starting, ensure you have:
- [ ] Node.js v16+ installed (`node --version`)
- [ ] Python 3.8+ installed (`python --version`)
- [ ] npm installed (`npm --version`)
- [ ] Supabase account created

## Setup Steps

### 1. Database Setup (5 minutes)

1. Go to https://supabase.com and create account
2. Create new project
3. Go to SQL Editor
4. Copy and paste contents of `backend/database/schema.sql`
5. Click Run
6. Go to Settings > API to get:
   - Project URL
   - anon/public key
   - service_role key (keep secret!)

### 2. Backend Setup (3 minutes)

```bash
cd backend
npm install
copy .env.example .env
# Edit .env and fill in Supabase credentials
npm start
```

Should see: "Server running on port 5000"

### 3. Scanner Service Setup (3 minutes)

```bash
cd scanner-service
pip install -r requirements.txt
copy .env.example .env
python app.py
```

Should see: "Running on http://0.0.0.0:8000"

### 4. Frontend Setup (3 minutes)

```bash
cd frontend
npm install
npm start
```

Should see: "Compiled successfully!" and browser opens to http://localhost:3000

## First Login

1. Open http://localhost:3000
2. Click Login
3. Use credentials:
   - Username: `admin`
   - Password: `admin123`
4. You're in! Explore the dashboard

## Testing the System

1. **Add a Subnet** (Admin only)
   - Go to Subnets
   - Add subnet: 192.168.1.0/24

2. **Bulk Add IPs** (Admin only)
   - Go to IP Management
   - Add IPs for your subnet

3. **Add a Device**
   - Go to Devices
   - Add a test device with MAC address

4. **Scan Network**
   - Trigger subnet scan
   - View results

## Common Issues

### Port Already in Use
If you see "Port 5000 already in use":
```bash
# Windows
netstat -ano | findstr :5000
taskkill /PID <PID> /F

# Linux/Mac
lsof -i :5000
kill -9 <PID>
```

### Scapy Permissions (Scanner)
If scanner fails with permission error:
```bash
# Windows: Run terminal as Administrator
# Linux/Mac: Use sudo
sudo python app.py
```

### Database Connection Failed
- Check Supabase URL and keys in .env
- Ensure Supabase project is active
- Check SQL schema was executed

### npm install fails
```bash
# Clear cache and retry
npm cache clean --force
npm install
```

## Next Steps

1. Change admin password in Profile
2. Create user accounts for team
3. Configure email settings for alerts
4. Set up your network subnets
5. Start scanning and managing IPs!

## Quick Commands Reference

### Backend
```bash
npm start          # Start server
npm run dev        # Start with nodemon (auto-reload)
npm test           # Run tests
```

### Frontend
```bash
npm start          # Development mode
npm run build      # Production build
npm test           # Run tests
```

### Scanner
```bash
python app.py      # Start scanner service
```

## Environment Variables Quick Reference

### Backend .env
```
PORT=5000
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_ANON_KEY=xxx
SUPABASE_SERVICE_KEY=xxx
JWT_SECRET=your_secret_here
EMAIL_HOST=smtp.gmail.com
EMAIL_USER=your_email@gmail.com
EMAIL_PASSWORD=your_app_password
```

### Frontend .env (optional)
```
REACT_APP_API_URL=http://localhost:5000/api
```

## Production Deployment Checklist

- [ ] Change default admin password
- [ ] Update JWT_SECRET to strong random value
- [ ] Configure email SMTP credentials
- [ ] Set NODE_ENV=production in backend
- [ ] Build frontend: `npm run build`
- [ ] Set up HTTPS/SSL
- [ ] Configure firewall rules
- [ ] Set up database backups
- [ ] Configure proper CORS origins
- [ ] Review rate limiting settings

---

Need help? Check the main README.md or the Help page in the application!
