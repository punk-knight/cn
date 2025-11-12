import React, { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { ipAPI, deviceAPI } from '../services/api';
import { PieChart, Pie, Cell, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import toast from 'react-hot-toast';

const Dashboard = () => {
  const [summary, setSummary] = useState(null);
  const [deviceStats, setDeviceStats] = useState(null);
  const [trends, setTrends] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const [summaryRes, deviceStatsRes, trendsRes] = await Promise.all([
        ipAPI.getSummary(),
        deviceAPI.getStats(),
        ipAPI.getTrends({ days: 30 })
      ]);

      setSummary(summaryRes.data.overall);
      setDeviceStats(deviceStatsRes.data.stats);
      setTrends(trendsRes.data.data);
      setLoading(false);
    } catch (error) {
      toast.error('Failed to load dashboard data');
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
        </div>
      </Layout>
    );
  }

  const ipUsageData = summary ? [
    { name: 'Active', value: summary.active_ips || 0, color: '#10b981' },
    { name: 'Free', value: summary.free_ips || 0, color: '#3b82f6' },
    { name: 'Reserved', value: summary.reserved_ips || 0, color: '#f59e0b' },
    { name: 'Conflict', value: summary.conflict_ips || 0, color: '#ef4444' },
  ] : [];

  const deviceStatusData = deviceStats ? [
    { name: 'Online', value: deviceStats.online, color: '#10b981' },
    { name: 'Offline', value: deviceStats.offline, color: '#6b7280' },
    { name: 'Unknown', value: deviceStats.unknown, color: '#f59e0b' },
  ] : [];

  const StatCard = ({ title, value, color, icon }) => (
    <div className="card">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-600 mb-1">{title}</p>
          <p className={`text-3xl font-bold ${color}`}>{value || 0}</p>
        </div>
        <div className={`text-4xl ${color}`}>{icon}</div>
      </div>
    </div>
  );

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold text-gray-800">Dashboard</h1>
          <button onClick={fetchDashboardData} className="btn btn-primary">
            Refresh
          </button>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <StatCard
            title="Total IPs"
            value={summary?.total_ips}
            color="text-primary-600"
            icon="🌐"
          />
          <StatCard
            title="Active IPs"
            value={summary?.active_ips}
            color="text-green-600"
            icon="✅"
          />
          <StatCard
            title="Available IPs"
            value={summary?.free_ips}
            color="text-blue-600"
            icon="🆓"
          />
          <StatCard
            title="Conflicts"
            value={summary?.conflict_ips}
            color="text-red-600"
            icon="⚠️"
          />
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* IP Usage Pie Chart */}
          <div className="card">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">IP Address Distribution</h3>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={ipUsageData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {ipUsageData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Device Status Pie Chart */}
          <div className="card">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Device Status</h3>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={deviceStatusData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, value }) => `${name}: ${value}`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {deviceStatusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Allocation Trend Line Chart */}
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">IP Allocation Trends (Last 30 Days)</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={trends}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="allocations" stroke="#10b981" strokeWidth={2} name="Allocations" />
              <Line type="monotone" dataKey="releases" stroke="#ef4444" strokeWidth={2} name="Releases" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Quick Actions */}
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Quick Actions</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <button className="btn btn-primary" onClick={() => window.location.href = '/ip-management'}>
              Manage IPs
            </button>
            <button className="btn btn-success" onClick={() => window.location.href = '/devices'}>
              View Devices
            </button>
            <button className="btn btn-secondary" onClick={() => window.location.href = '/reservations'}>
              Reservations
            </button>
            <button className="btn btn-secondary" onClick={() => window.location.href = '/logs'}>
              View Logs
            </button>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default Dashboard;
