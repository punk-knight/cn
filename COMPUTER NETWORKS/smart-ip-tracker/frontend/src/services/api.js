import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth endpoints
export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (userData) => api.post('/auth/register', userData),
  getMe: () => api.get('/auth/me'),
  updateProfile: (profileData) => api.put('/auth/profile', profileData),
  changePassword: (passwords) => api.put('/auth/change-password', passwords),
};

// IP endpoints
export const ipAPI = {
  getAll: (params) => api.get('/ip', { params }),
  getSummary: () => api.get('/ip/summary'),
  allocate: (data) => api.post('/ip/allocate', data),
  release: (data) => api.post('/ip/release', data),
  bulkAdd: (data) => api.post('/ip/bulk-add', data),
  getConflicts: () => api.get('/ip/conflicts'),
  getTrends: (params) => api.get('/ip/trends', { params }),
};

// Device endpoints
export const deviceAPI = {
  getAll: (params) => api.get('/devices', { params }),
  create: (data) => api.post('/devices', data),
  update: (id, data) => api.put(`/devices/${id}`, data),
  delete: (id) => api.delete(`/devices/${id}`),
  ping: (id) => api.post(`/devices/${id}/ping`),
  getStats: () => api.get('/devices/stats'),
};

// Reservation endpoints
export const reservationAPI = {
  getAll: (params) => api.get('/reservations', { params }),
  create: (data) => api.post('/reservations', data),
  update: (id, data) => api.put(`/reservations/${id}`, data),
  delete: (id) => api.delete(`/reservations/${id}`),
  getExpiring: (params) => api.get('/reservations/expiring', { params }),
};

// Subnet endpoints
export const subnetAPI = {
  getAll: (params) => api.get('/subnets', { params }),
  create: (data) => api.post('/subnets', data),
  update: (id, data) => api.put(`/subnets/${id}`, data),
  delete: (id) => api.delete(`/subnets/${id}`),
};

// Logs endpoints
export const logsAPI = {
  getAll: (params) => api.get('/logs', { params }),
  export: (params) => api.get('/logs/export', { params, responseType: 'blob' }),
  getStats: (params) => api.get('/logs/stats', { params }),
};

// Notifications endpoints
export const notificationAPI = {
  getAll: (params) => api.get('/notifications', { params }),
  getUnreadCount: () => api.get('/notifications/unread-count'),
  markAsRead: (id) => api.put(`/notifications/${id}/read`),
  markAllAsRead: () => api.put('/notifications/mark-all-read'),
  delete: (id) => api.delete(`/notifications/${id}`),
};

// Scan endpoints
export const scanAPI = {
  scanSubnet: (subnetId, data) => api.post(`/scan/subnet/${subnetId}`, data),
  getJobs: (params) => api.get('/scan/jobs', { params }),
};

export default api;
