const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const supabase = require('../config/database');
const { createLog } = require('../utils/logger');
const axios = require('axios');

// @route   GET /api/devices
// @desc    Get all devices
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const { status, department, search, page = 1, limit = 50 } = req.query;
    
    let query = supabase
      .from('devices')
      .select(`
        *,
        ip_pool!device_id(ip_address, status)
      `, { count: 'exact' });

    if (status) {
      query = query.eq('status', status);
    }

    if (department) {
      query = query.eq('department', department);
    }

    if (search) {
      query = query.or(`name.ilike.%${search}%,mac_address.ilike.%${search}%,owner.ilike.%${search}%`);
    }

    const from = (page - 1) * limit;
    const to = from + parseInt(limit) - 1;

    const { data, error, count } = await query
      .order('created_at', { ascending: false })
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
    console.error('Get devices error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   POST /api/devices
// @desc    Add new device
// @access  Private - Admin only
router.post('/', protect, authorize('admin'), async (req, res) => {
  try {
    const { name, mac_address, device_type, manufacturer, owner, department, location, description } = req.body;

    if (!name || !mac_address) {
      return res.status(400).json({ success: false, message: 'Name and MAC address are required' });
    }

    const { data, error } = await supabase
      .from('devices')
      .insert([{
        name,
        mac_address,
        device_type,
        manufacturer,
        owner,
        department,
        location,
        description,
        created_by: req.user.id
      }])
      .select()
      .single();

    if (error) {
      return res.status(400).json({ success: false, message: error.message });
    }

    await createLog(
      `Device ${name} added`,
      'other',
      { device_id: data.id, mac_address },
      req.user.id
    );

    res.status(201).json({
      success: true,
      message: 'Device added successfully',
      data
    });
  } catch (error) {
    console.error('Add device error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   PUT /api/devices/:id
// @desc    Update device
// @access  Private - Admin only
router.put('/:id', protect, authorize('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, device_type, manufacturer, owner, department, location, description } = req.body;

    const { data, error } = await supabase
      .from('devices')
      .update({
        name,
        device_type,
        manufacturer,
        owner,
        department,
        location,
        description,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return res.status(400).json({ success: false, message: error.message });
    }

    await createLog(
      `Device ${name} updated`,
      'other',
      { device_id: id },
      req.user.id
    );

    res.json({
      success: true,
      message: 'Device updated successfully',
      data
    });
  } catch (error) {
    console.error('Update device error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   DELETE /api/devices/:id
// @desc    Delete device
// @access  Private - Admin only
router.delete('/:id', protect, authorize('admin'), async (req, res) => {
  try {
    const { id } = req.params;

    const { error } = await supabase
      .from('devices')
      .delete()
      .eq('id', id);

    if (error) {
      return res.status(400).json({ success: false, message: error.message });
    }

    await createLog(
      `Device deleted`,
      'other',
      { device_id: id },
      req.user.id
    );

    res.json({
      success: true,
      message: 'Device deleted successfully'
    });
  } catch (error) {
    console.error('Delete device error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   POST /api/devices/:id/ping
// @desc    Ping device
// @access  Private
router.post('/:id/ping', protect, async (req, res) => {
  try {
    const { id } = req.params;

    // Get device with IP
    const { data: device, error: deviceError } = await supabase
      .from('devices')
      .select(`
        *,
        ip_pool!device_id(ip_address)
      `)
      .eq('id', id)
      .single();

    if (deviceError || !device) {
      return res.status(404).json({ success: false, message: 'Device not found' });
    }

    if (!device.ip_pool || device.ip_pool.length === 0) {
      return res.status(400).json({ success: false, message: 'Device has no assigned IP' });
    }

    const ipAddress = device.ip_pool[0].ip_address;

    // Call scanner service to ping
    try {
      const scannerResponse = await axios.post(
        `${process.env.SCANNER_SERVICE_URL}/ping`,
        { ip_address: ipAddress },
        { timeout: 5000 }
      );

      const isOnline = scannerResponse.data.success && scannerResponse.data.is_alive;

      // Update device status
      await supabase
        .from('devices')
        .update({
          status: isOnline ? 'online' : 'offline',
          last_seen: isOnline ? new Date().toISOString() : device.last_seen
        })
        .eq('id', id);

      res.json({
        success: true,
        is_online: isOnline,
        ip_address: ipAddress,
        response_time: scannerResponse.data.response_time || null
      });
    } catch (scannerError) {
      res.status(503).json({
        success: false,
        message: 'Scanner service unavailable',
        error: scannerError.message
      });
    }
  } catch (error) {
    console.error('Ping device error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   GET /api/devices/stats
// @desc    Get device statistics
// @access  Private
router.get('/stats', protect, async (req, res) => {
  try {
    const { data: devices, error } = await supabase
      .from('devices')
      .select('status, department');

    if (error) {
      return res.status(400).json({ success: false, message: error.message });
    }

    const stats = {
      total: devices.length,
      online: devices.filter(d => d.status === 'online').length,
      offline: devices.filter(d => d.status === 'offline').length,
      unknown: devices.filter(d => d.status === 'unknown').length,
      by_department: {}
    };

    devices.forEach(device => {
      if (device.department) {
        if (!stats.by_department[device.department]) {
          stats.by_department[device.department] = 0;
        }
        stats.by_department[device.department]++;
      }
    });

    res.json({ success: true, stats });
  } catch (error) {
    console.error('Get device stats error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
