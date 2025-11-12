import React from 'react';
import Layout from '../components/Layout';

const Devices = () => {
  return (
    <Layout>
      <div className="space-y-6">
        <h1 className="text-3xl font-bold text-gray-800">Device Management</h1>
        <div className="card">
          <p className="text-gray-600">Device management interface - Add devices, view status, ping devices</p>
        </div>
      </div>
    </Layout>
  );
};

export default Devices;
