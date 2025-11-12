const supabase = require('../config/database');

const createLog = async (action, actionType, details, userId = null, ipAddress = null) => {
  try {
    const { data, error } = await supabase
      .from('logs')
      .insert([{
        action,
        action_type: actionType,
        ip_address: ipAddress,
        user_id: userId,
        details,
        severity: determineSeverity(actionType),
        timestamp: new Date().toISOString()
      }]);

    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error creating log:', error);
  }
};

const determineSeverity = (actionType) => {
  const severityMap = {
    'conflict': 'critical',
    'error': 'error',
    'allocation': 'info',
    'release': 'info',
    'reservation': 'info',
    'scan': 'info',
    'login': 'info',
    'config': 'warning'
  };
  return severityMap[actionType] || 'info';
};

const createNotification = async (userId, title, message, type, relatedIp = null, relatedDeviceId = null) => {
  try {
    const { data, error } = await supabase
      .from('notifications')
      .insert([{
        user_id: userId,
        title,
        message,
        type,
        related_ip: relatedIp,
        related_device_id: relatedDeviceId
      }]);

    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error creating notification:', error);
  }
};

const getAdminUsers = async () => {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('id, email, username')
      .eq('role', 'admin')
      .eq('is_active', true);

    if (error) throw error;
    return data || [];
  } catch (error) {
    console.error('Error fetching admin users:', error);
    return [];
  }
};

module.exports = {
  createLog,
  createNotification,
  getAdminUsers
};
