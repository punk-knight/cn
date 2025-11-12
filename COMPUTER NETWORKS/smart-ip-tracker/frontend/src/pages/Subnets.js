import React from 'react';
import Layout from '../components/Layout';

const Subnets = () => {
  return (
    <Layout>
      <div className="space-y-6">
        <h1 className="text-3xl font-bold text-gray-800">Subnet Management</h1>
        <div className="card">
          <p className="text-gray-600">Admin only - Manage subnets, add/edit/delete subnets</p>
        </div>
      </div>
    </Layout>
  );
};

export default Subnets;
