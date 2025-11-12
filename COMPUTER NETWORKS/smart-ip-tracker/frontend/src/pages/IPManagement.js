import React, { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { ipAPI } from '../services/api';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';

const IPManagement = () => {
  const [ips, setIps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const { isAdmin } = useAuth();

  useEffect(() => {
    fetchIPs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  const fetchIPs = async () => {
    try {
      const params = filter !== 'all' ? { status: filter } : {};
      if (search) params.search = search;
      
      const response = await ipAPI.getAll(params);
      setIps(response.data.data);
      setLoading(false);
    } catch (error) {
      toast.error('Failed to load IPs');
      setLoading(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    fetchIPs();
  };

  const getStatusBadge = (status) => {
    const badges = {
      active: 'badge badge-green',
      free: 'badge badge-blue',
      reserved: 'badge badge-yellow',
      conflict: 'badge badge-red'
    };
    return badges[status] || 'badge badge-gray';
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold text-gray-800">IP Management</h1>
          {isAdmin && (
            <button className="btn btn-primary">Add IPs</button>
          )}
        </div>

        {/* Filters */}
        <div className="card">
          <div className="flex flex-wrap gap-4 items-center">
            <div className="flex-1 min-w-[200px]">
              <form onSubmit={handleSearch} className="flex gap-2">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search IP address..."
                  className="input flex-1"
                />
                <button type="submit" className="btn btn-primary">Search</button>
              </form>
            </div>
            
            <div className="flex gap-2">
              <button
                onClick={() => setFilter('all')}
                className={`btn btn-sm ${filter === 'all' ? 'btn-primary' : 'btn-secondary'}`}
              >
                All
              </button>
              <button
                onClick={() => setFilter('active')}
                className={`btn btn-sm ${filter === 'active' ? 'btn-success' : 'btn-secondary'}`}
              >
                Active
              </button>
              <button
                onClick={() => setFilter('free')}
                className={`btn btn-sm ${filter === 'free' ? 'btn-primary' : 'btn-secondary'}`}
              >
                Free
              </button>
              <button
                onClick={() => setFilter('reserved')}
                className={`btn btn-sm ${filter === 'reserved' ? 'btn-secondary' : 'btn-secondary'}`}
              >
                Reserved
              </button>
              <button
                onClick={() => setFilter('conflict')}
                className={`btn btn-sm ${filter === 'conflict' ? 'btn-danger' : 'btn-secondary'}`}
              >
                Conflicts
              </button>
            </div>
          </div>
        </div>

        {/* IP Table */}
        <div className="card overflow-x-auto">
          {loading ? (
            <div className="text-center py-8">Loading...</div>
          ) : (
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">IP Address</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Device</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Hostname</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Subnet</th>
                  {isAdmin && <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {ips.map((ip) => (
                  <tr key={ip.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap font-mono text-sm">{ip.ip_address}</td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={getStatusBadge(ip.status)}>{ip.status}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">{ip.device?.name || '-'}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">{ip.hostname || '-'}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">{ip.subnet?.subnet_name || '-'}</td>
                    {isAdmin && (
                      <td className="px-6 py-4 whitespace-nowrap text-sm space-x-2">
                        {ip.status === 'free' && (
                          <button className="text-blue-600 hover:text-blue-900">Allocate</button>
                        )}
                        {ip.status === 'active' && (
                          <button className="text-red-600 hover:text-red-900">Release</button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </Layout>
  );
};

export default IPManagement;
