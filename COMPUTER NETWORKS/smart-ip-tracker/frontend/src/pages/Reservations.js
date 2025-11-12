import React from 'react';
import Layout from '../components/Layout';

const Reservations = () => {
  return (
    <Layout>
      <div className="space-y-6">
        <h1 className="text-3xl font-bold text-gray-800">IP Reservations</h1>
        <div className="card">
          <p className="text-gray-600">Manage IP reservations - Create, edit, and track reservations</p>
        </div>
      </div>
    </Layout>
  );
};

export default Reservations;
