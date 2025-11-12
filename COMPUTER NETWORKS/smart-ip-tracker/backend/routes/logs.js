const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const supabase = require('../config/database');
const { Parser } = require('json2csv');

// @route   GET /api/logs
// @desc    Get all logs with filters
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const { action_type, severity, user_id, start_date, end_date, page = 1, limit = 100 } = req.query;
    
    let query = supabase
      .from('logs')
      .select(`
        *,
        user:users!user_id(username, full_name)
      `, { count: 'exact' });

    if (action_type) {
      query = query.eq('action_type', action_type);
    }

    if (severity) {
      query = query.eq('severity', severity);
    }

    if (user_id) {
      query = query.eq('user_id', user_id);
    }

    if (start_date) {
      query = query.gte('timestamp', start_date);
    }

    if (end_date) {
      query = query.lte('timestamp', end_date);
    }

    const from = (page - 1) * limit;
    const to = from + parseInt(limit) - 1;

    const { data, error, count } = await query
      .order('timestamp', { ascending: false })
      .range(from, to);

    if (error) {
      return res.status(400).json({ success: false, message: error.message });
    }

    res.json({
      success: true,
      data,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Get logs error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   GET /api/logs/export
// @desc    Export logs to CSV
// @access  Private - Admin only
router.get('/export', protect, authorize('admin'), async (req, res) => {
  try {
    const { action_type, start_date, end_date } = req.query;
    
    let query = supabase
      .from('logs')
      .select(`
        *,
        user:users!user_id(username)
      `);

    if (action_type) {
      query = query.eq('action_type', action_type);
    }

    if (start_date) {
      query = query.gte('timestamp', start_date);
    }

    if (end_date) {
      query = query.lte('timestamp', end_date);
    }

    const { data, error } = await query.order('timestamp', { ascending: false });

    if (error) {
      return res.status(400).json({ success: false, message: error.message });
    }

    // Format data for CSV
    const csvData = data.map(log => ({
      timestamp: log.timestamp,
      action: log.action,
      action_type: log.action_type,
      ip_address: log.ip_address || '',
      user: log.user?.username || '',
      severity: log.severity,
      details: JSON.stringify(log.details)
    }));

    const fields = ['timestamp', 'action', 'action_type', 'ip_address', 'user', 'severity', 'details'];
    const parser = new Parser({ fields });
    const csv = parser.parse(csvData);

    res.header('Content-Type', 'text/csv');
    res.header('Content-Disposition', `attachment; filename=logs-${Date.now()}.csv`);
    res.send(csv);
  } catch (error) {
    console.error('Export logs error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   GET /api/logs/stats
// @desc    Get log statistics
// @access  Private
router.get('/stats', protect, async (req, res) => {
  try {
    const { days = 7 } = req.query;
    
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    const { data, error } = await supabase
      .from('logs')
      .select('action_type, severity')
      .gte('timestamp', startDate.toISOString());

    if (error) {
      return res.status(400).json({ success: false, message: error.message });
    }

    const stats = {
      total: data.length,
      by_action_type: {},
      by_severity: {}
    };

    data.forEach(log => {
      // Count by action type
      if (!stats.by_action_type[log.action_type]) {
        stats.by_action_type[log.action_type] = 0;
      }
      stats.by_action_type[log.action_type]++;

      // Count by severity
      if (!stats.by_severity[log.severity]) {
        stats.by_severity[log.severity] = 0;
      }
      stats.by_severity[log.severity]++;
    });

    res.json({ success: true, stats });
  } catch (error) {
    console.error('Get log stats error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
