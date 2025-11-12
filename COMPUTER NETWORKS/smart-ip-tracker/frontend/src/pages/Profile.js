import React from 'react';
import Layout from '../components/Layout';

const Profile = () => {
  return (
    <Layout>
      <div className="space-y-6">
        <h1 className="text-3xl font-bold text-gray-800">User Profile</h1>
        <div className="card">
          <p className="text-gray-600">Update profile information and change password</p>
        </div>
      </div>
    </Layout>
  );
};

export default Profile;
