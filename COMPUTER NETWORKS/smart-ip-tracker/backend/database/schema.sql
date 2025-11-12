-- Smart IP Tracker Database Schema

-- Users Table
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(100) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) DEFAULT 'network_staff' CHECK (role IN ('admin', 'network_staff')),
    full_name VARCHAR(255),
    phone VARCHAR(20),
    profile_photo TEXT,
    department VARCHAR(100),
    is_active BOOLEAN DEFAULT true,
    last_login TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Subnets Table
CREATE TABLE IF NOT EXISTS subnets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subnet_name VARCHAR(100) NOT NULL,
    subnet_cidr VARCHAR(50) NOT NULL,
    range_start INET NOT NULL,
    range_end INET NOT NULL,
    gateway INET,
    dns_servers INET[],
    vlan_id INTEGER,
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Devices Table
CREATE TABLE IF NOT EXISTS devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    mac_address VARCHAR(17) UNIQUE NOT NULL,
    device_type VARCHAR(100),
    manufacturer VARCHAR(100),
    owner VARCHAR(255),
    department VARCHAR(100),
    location VARCHAR(255),
    description TEXT,
    status VARCHAR(50) DEFAULT 'offline' CHECK (status IN ('online', 'offline', 'unknown')),
    last_seen TIMESTAMP,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- IP Pool Table
CREATE TABLE IF NOT EXISTS ip_pool (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ip_address INET UNIQUE NOT NULL,
    subnet_id UUID REFERENCES subnets(id) ON DELETE CASCADE,
    status VARCHAR(50) DEFAULT 'free' CHECK (status IN ('active', 'free', 'reserved', 'conflict')),
    device_id UUID REFERENCES devices(id) ON DELETE SET NULL,
    hostname VARCHAR(255),
    allocated_on TIMESTAMP,
    released_on TIMESTAMP,
    last_scanned TIMESTAMP,
    response_time INTEGER,
    notes TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Reservations Table
CREATE TABLE IF NOT EXISTS reservations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ip_address INET NOT NULL,
    reserved_for VARCHAR(255) NOT NULL,
    device_id UUID REFERENCES devices(id) ON DELETE SET NULL,
    department VARCHAR(100),
    reservation_type VARCHAR(50) DEFAULT 'temporary' CHECK (reservation_type IN ('temporary', 'permanent')),
    start_date TIMESTAMP DEFAULT NOW(),
    expiry_date TIMESTAMP,
    is_active BOOLEAN DEFAULT true,
    notes TEXT,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Logs Table
CREATE TABLE IF NOT EXISTS logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    action VARCHAR(100) NOT NULL,
    action_type VARCHAR(50) CHECK (action_type IN ('allocation', 'release', 'reservation', 'scan', 'conflict', 'login', 'config', 'other')),
    ip_address INET,
    device_id UUID REFERENCES devices(id) ON DELETE SET NULL,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    details JSONB,
    severity VARCHAR(50) DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'error', 'critical')),
    timestamp TIMESTAMP DEFAULT NOW()
);

-- Notifications Table
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(50) DEFAULT 'info' CHECK (type IN ('info', 'warning', 'error', 'success')),
    is_read BOOLEAN DEFAULT false,
    related_ip INET,
    related_device_id UUID REFERENCES devices(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

-- System Configuration Table
CREATE TABLE IF NOT EXISTS system_config (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    config_key VARCHAR(100) UNIQUE NOT NULL,
    config_value JSONB NOT NULL,
    description TEXT,
    updated_by UUID REFERENCES users(id),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Scan Jobs Table
CREATE TABLE IF NOT EXISTS scan_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subnet_id UUID REFERENCES subnets(id) ON DELETE CASCADE,
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed')),
    scan_type VARCHAR(50) DEFAULT 'ping' CHECK (scan_type IN ('ping', 'arp', 'full')),
    devices_found INTEGER DEFAULT 0,
    conflicts_found INTEGER DEFAULT 0,
    started_at TIMESTAMP,
    completed_at TIMESTAMP,
    error_message TEXT,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT NOW()
);

-- Create Indexes for Performance
CREATE INDEX idx_ip_pool_status ON ip_pool(status);
CREATE INDEX idx_ip_pool_subnet ON ip_pool(subnet_id);
CREATE INDEX idx_devices_mac ON devices(mac_address);
CREATE INDEX idx_devices_status ON devices(status);
CREATE INDEX idx_logs_timestamp ON logs(timestamp DESC);
CREATE INDEX idx_logs_user ON logs(user_id);
CREATE INDEX idx_reservations_active ON reservations(is_active);
CREATE INDEX idx_notifications_user ON notifications(user_id, is_read);

-- Create Views for Quick Analytics
CREATE OR REPLACE VIEW ip_summary AS
SELECT 
    s.id as subnet_id,
    s.subnet_name,
    COUNT(ip.id) as total_ips,
    COUNT(CASE WHEN ip.status = 'active' THEN 1 END) as active_ips,
    COUNT(CASE WHEN ip.status = 'free' THEN 1 END) as free_ips,
    COUNT(CASE WHEN ip.status = 'reserved' THEN 1 END) as reserved_ips,
    COUNT(CASE WHEN ip.status = 'conflict' THEN 1 END) as conflict_ips
FROM subnets s
LEFT JOIN ip_pool ip ON s.id = ip.subnet_id
GROUP BY s.id, s.subnet_name;

-- Insert Default Admin User (password: admin123 - CHANGE IN PRODUCTION)
-- Password hash is bcrypt hash of 'admin123'
INSERT INTO users (username, email, password_hash, role, full_name)
VALUES ('admin', 'admin@iptracker.com', '$2a$10$rB5L5zQ5Z5Z5Z5Z5Z5Z5ZOqJ5Z5Z5Z5Z5Z5Z5Z5Z5Z5Z5Z5Z5Z5Z5', 'admin', 'System Administrator')
ON CONFLICT (username) DO NOTHING;

-- Insert Default System Configuration
INSERT INTO system_config (config_key, config_value, description)
VALUES 
    ('scan_interval', '{"minutes": 30}'::jsonb, 'Automatic subnet scan interval'),
    ('alert_settings', '{"email_enabled": true, "sms_enabled": false, "in_app_enabled": true}'::jsonb, 'Notification preferences'),
    ('session_timeout', '{"hours": 24}'::jsonb, 'User session timeout duration'),
    ('ip_allocation_mode', '{"mode": "automatic", "allow_manual": true}'::jsonb, 'IP allocation settings')
ON CONFLICT (config_key) DO NOTHING;
