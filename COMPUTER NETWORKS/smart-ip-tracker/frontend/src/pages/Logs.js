import React from 'react';
import Layout from '../components/Layout';

const Logs = () => {
  return (
    <Layout>
      <div className="space-y-6">
        <h1 className="text-3xl font-bold text-gray-800">Activity Logs</h1>
        <div className="card">
          <p className="text-gray-600">View system logs, export to CSV, filter by date/action/user</p>
        </div>
      </div>
    </Layout>
  );
};

export default Logs;
