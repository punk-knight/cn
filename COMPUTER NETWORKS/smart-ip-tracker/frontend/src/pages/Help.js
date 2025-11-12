import React from 'react';
import Layout from '../components/Layout';

const Help = () => {
  return (
    <Layout>
      <div className="space-y-6">
        <h1 className="text-3xl font-bold text-gray-800">Help & Support</h1>
        
        <div className="card">
          <h2 className="text-xl font-semibold mb-4">Quick Start Guide</h2>
          <div className="space-y-3 text-gray-700">
            <p><strong>1. Dashboard:</strong> View overall IP and device statistics</p>
            <p><strong>2. IP Management:</strong> Allocate, release, and monitor IP addresses</p>
            <p><strong>3. Devices:</strong> Add and manage network devices</p>
            <p><strong>4. Reservations:</strong> Reserve IPs for specific uses</p>
            <p><strong>5. Subnets (Admin):</strong> Configure network subnets</p>
            <p><strong>6. Logs:</strong> Track all system activities</p>
          </div>
        </div>

        <div className="card">
          <h2 className="text-xl font-semibold mb-4">FAQ</h2>
          <div className="space-y-4">
            <div>
              <h3 className="font-medium text-gray-800">How do I allocate an IP?</h3>
              <p className="text-gray-600">Go to IP Management, find a free IP, and click Allocate.</p>
            </div>
            <div>
              <h3 className="font-medium text-gray-800">What does the scanner do?</h3>
              <p className="text-gray-600">It automatically discovers devices on your network and detects conflicts.</p>
            </div>
            <div>
              <h3 className="font-medium text-gray-800">How do I export logs?</h3>
              <p className="text-gray-600">Visit the Logs page and click the Export button to download CSV.</p>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default Help;
