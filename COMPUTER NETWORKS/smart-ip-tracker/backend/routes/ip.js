const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const supabase = require('../config/database');
const { createLog, createNotification, getAdminUsers } = require('../utils/logger');

// @route   GET /api/ip
// @desc    Get all IPs with filters
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const { status, subnet_id, search, page = 1, limit = 50 } = req.query;
    
    let query = supabase
      .from('ip_pool')
      .select(`
        *,
        subnet:subnets(subnet_name, subnet_cidr),
        device:devices(name, mac_address, owner, department)
      `, { count: 'exact' });

    if (status) {
      query = query.eq('status', status);
    }

    if (subnet_id) {
      query = query.eq('subnet_id', subnet_id);
    }

    if (search) {
      query = query.or(`ip_address.ilike.%${search}%,hostname.ilike.%${search}%`);
    }

    const from = (page - 1) * limit;
    const to = from + parseInt(limit) - 1;

    const { data, error, count } = await query
      .order('ip_address', { ascending: true })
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
    console.error('Get IPs error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   GET /api/ip/summary
// @desc    Get IP summary statistics
// @access  Private
router.get('/summary', protect, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('ip_summary')
      .select('*');

    if (error) {
      return res.status(400).json({ success: false, message: error.message });
    }

    // Calculate overall totals
    const overall = data.reduce((acc, subnet) => ({
      total_ips: acc.total_ips + (subnet.total_ips || 0),
      active_ips: acc.active_ips + (subnet.active_ips || 0),
      free_ips: acc.free_ips + (subnet.free_ips || 0),
      reserved_ips: acc.reserved_ips + (subnet.reserved_ips || 0),
      conflict_ips: acc.conflict_ips + (subnet.conflict_ips || 0)
    }), { total_ips: 0, active_ips: 0, free_ips: 0, reserved_ips: 0, conflict_ips: 0 });

    res.json({
      success: true,
      overall,
      subnets: data
    });
  } catch (error) {
    console.error('Get IP summary error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   POST /api/ip/allocate
// @desc    Allocate IP to device
// @access  Private - Admin only
router.post('/allocate', protect, authorize('admin'), async (req, res) => {
  try {
    const { ip_address, device_id, hostname, notes } = req.body;

    // Check if IP exists and is free
    const { data: ip, error: ipError } = await supabase
      .from('ip_pool')
      .select('*')
      .eq('ip_address', ip_address)
      .single();

    if (ipError || !ip) {
      return res.status(404).json({ success: false, message: 'IP address not found' });
    }

    if (ip.status !== 'free') {
      return res.status(400).json({ success: false, message: `IP is ${ip.status}, cannot allocate` });
    }

    // Update IP status
    const { data: updatedIp, error: updateError } = await supabase
      .from('ip_pool')
      .update({
        status: 'active',
        device_id,
        hostname,
        notes,
        allocated_on: new Date().toISOString(),
        released_on: null,
        updated_at: new Date().toISOString()
      })
      .eq('id', ip.id)
      .select()
      .single();

    if (updateError) {
      return res.status(400).json({ success: false, message: updateError.message });
    }

    await createLog(
      `IP ${ip_address} allocated`,
      'allocation',
      { ip_address, device_id, hostname },
      req.user.id,
      ip_address
    );

    res.json({
      success: true,
      message: 'IP allocated successfully',
      data: updatedIp
    });
  } catch (error) {
    console.error('IP allocation error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   POST /api/ip/release
// @desc    Release IP from device
// @access  Private - Admin only
router.post('/release', protect, authorize('admin'), async (req, res) => {
  try {
    const { ip_address } = req.body;

    const { data: ip, error: ipError } = await supabase
      .from('ip_pool')
      .select('*')
      .eq('ip_address', ip_address)
      .single();

    if (ipError || !ip) {
      return res.status(404).json({ success: false, message: 'IP address not found' });
    }

    if (ip.status === 'free') {
      return res.status(400).json({ success: false, message: 'IP is already free' });
    }

    const { data: updatedIp, error: updateError } = await supabase
      .from('ip_pool')
      .update({
        status: 'free',
        device_id: null,
        hostname: null,
        released_on: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('id', ip.id)
      .select()
      .single();

    if (updateError) {
      return res.status(400).json({ success: false, message: updateError.message });
    }

    await createLog(
      `IP ${ip_address} released`,
      'release',
      { ip_address, previous_device: ip.device_id },
      req.user.id,
      ip_address
    );

    res.json({
      success: true,
      message: 'IP released successfully',
      data: updatedIp
    });
  } catch (error) {
    console.error('IP release error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   GET /api/ip/conflicts
// @desc    Get all IP conflicts
// @access  Private
router.get('/conflicts', protect, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('ip_pool')
      .select(`
        *,
        subnet:subnets(subnet_name),
        device:devices(name, mac_address)
      `)
      .eq('status', 'conflict')
      .order('updated_at', { ascending: false });

    if (error) {
      return res.status(400).json({ success: false, message: error.message });
    }

    res.json({ success: true, data });
  } catch (error) {
    console.error('Get conflicts error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   POST /api/ip/bulk-add
// @desc    Bulk add IPs to subnet
// @access  Private - Admin only
router.post('/bulk-add', protect, authorize('admin'), async (req, res) => {
  try {
    const { subnet_id, ip_addresses } = req.body;

    if (!Array.isArray(ip_addresses) || ip_addresses.length === 0) {
      return res.status(400).json({ success: false, message: 'IP addresses array is required' });
    }

    const ipsToInsert = ip_addresses.map(ip => ({
      ip_address: ip,
      subnet_id,
      status: 'free'
    }));

    const { data, error } = await supabase
      .from('ip_pool')
      .insert(ipsToInsert)
      .select();

    if (error) {
      return res.status(400).json({ success: false, message: error.message });
    }

    await createLog(
      `Bulk added ${ip_addresses.length} IPs`,
      'other',
      { subnet_id, count: ip_addresses.length },
      req.user.id
    );

    res.json({
      success: true,
      message: `${data.length} IPs added successfully`,
      data
    });
  } catch (error) {
    console.error('Bulk add IPs error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   GET /api/ip/trends
// @desc    Get IP allocation trends
// @access  Private
router.get('/trends', protect, async (req, res) => {
  try {
    const { days = 30 } = req.query;
    
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    const { data, error } = await supabase
      .from('logs')
      .select('timestamp, action_type, ip_address')
      .in('action_type', ['allocation', 'release'])
      .gte('timestamp', startDate.toISOString())
      .order('timestamp', { ascending: true });

    if (error) {
      return res.status(400).json({ success: false, message: error.message });
    }

    // Group by date
    const trends = {};
    data.forEach(log => {
      const date = new Date(log.timestamp).toISOString().split('T')[0];
      if (!trends[date]) {
        trends[date] = { allocations: 0, releases: 0 };
      }
      if (log.action_type === 'allocation') {
        trends[date].allocations++;
      } else {
        trends[date].releases++;
      }
    });

    const trendData = Object.keys(trends).map(date => ({
      date,
      allocations: trends[date].allocations,
      releases: trends[date].releases
    }));

    res.json({ success: true, data: trendData });
  } catch (error) {
    console.error('Get trends error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
