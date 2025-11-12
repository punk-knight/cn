const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const supabase = require('../config/database');
const { createLog, createNotification } = require('../utils/logger');

// @route   GET /api/reservations
// @desc    Get all reservations
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const { is_active, department, page = 1, limit = 50 } = req.query;
    
    let query = supabase
      .from('reservations')
      .select(`
        *,
        device:devices(name, mac_address),
        created_by_user:users!created_by(username, full_name)
      `, { count: 'exact' });

    if (is_active !== undefined) {
      query = query.eq('is_active', is_active === 'true');
    }

    if (department) {
      query = query.eq('department', department);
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
    console.error('Get reservations error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   POST /api/reservations
// @desc    Create new reservation
// @access  Private - Admin only
router.post('/', protect, authorize('admin'), async (req, res) => {
  try {
    const { ip_address, reserved_for, device_id, department, reservation_type, expiry_date, notes } = req.body;

    if (!ip_address || !reserved_for) {
      return res.status(400).json({ success: false, message: 'IP address and reserved_for are required' });
    }

    // Check if IP exists
    const { data: ip, error: ipError } = await supabase
      .from('ip_pool')
      .select('*')
      .eq('ip_address', ip_address)
      .single();

    if (ipError || !ip) {
      return res.status(404).json({ success: false, message: 'IP address not found' });
    }

    // Create reservation
    const { data: reservation, error } = await supabase
      .from('reservations')
      .insert([{
        ip_address,
        reserved_for,
        device_id,
        department,
        reservation_type: reservation_type || 'temporary',
        expiry_date: reservation_type === 'permanent' ? null : expiry_date,
        notes,
        created_by: req.user.id
      }])
      .select()
      .single();

    if (error) {
      return res.status(400).json({ success: false, message: error.message });
    }

    // Update IP status to reserved
    await supabase
      .from('ip_pool')
      .update({
        status: 'reserved',
        device_id,
        updated_at: new Date().toISOString()
      })
      .eq('ip_address', ip_address);

    await createLog(
      `IP ${ip_address} reserved for ${reserved_for}`,
      'reservation',
      { reservation_id: reservation.id, ip_address, reserved_for },
      req.user.id,
      ip_address
    );

    res.status(201).json({
      success: true,
      message: 'Reservation created successfully',
      data: reservation
    });
  } catch (error) {
    console.error('Create reservation error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   PUT /api/reservations/:id
// @desc    Update reservation
// @access  Private - Admin only
router.put('/:id', protect, authorize('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { reserved_for, department, reservation_type, expiry_date, notes } = req.body;

    const { data, error } = await supabase
      .from('reservations')
      .update({
        reserved_for,
        department,
        reservation_type,
        expiry_date: reservation_type === 'permanent' ? null : expiry_date,
        notes,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return res.status(400).json({ success: false, message: error.message });
    }

    await createLog(
      `Reservation updated`,
      'reservation',
      { reservation_id: id },
      req.user.id
    );

    res.json({
      success: true,
      message: 'Reservation updated successfully',
      data
    });
  } catch (error) {
    console.error('Update reservation error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   DELETE /api/reservations/:id
// @desc    Cancel reservation
// @access  Private - Admin only
router.delete('/:id', protect, authorize('admin'), async (req, res) => {
  try {
    const { id } = req.params;

    // Get reservation details first
    const { data: reservation, error: fetchError } = await supabase
      .from('reservations')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchError || !reservation) {
      return res.status(404).json({ success: false, message: 'Reservation not found' });
    }

    // Mark reservation as inactive
    const { error } = await supabase
      .from('reservations')
      .update({
        is_active: false,
        updated_at: new Date().toISOString()
      })
      .eq('id', id);

    if (error) {
      return res.status(400).json({ success: false, message: error.message });
    }

    // Update IP status back to free
    await supabase
      .from('ip_pool')
      .update({
        status: 'free',
        device_id: null,
        updated_at: new Date().toISOString()
      })
      .eq('ip_address', reservation.ip_address);

    await createLog(
      `Reservation cancelled for IP ${reservation.ip_address}`,
      'reservation',
      { reservation_id: id, ip_address: reservation.ip_address },
      req.user.id,
      reservation.ip_address
    );

    res.json({
      success: true,
      message: 'Reservation cancelled successfully'
    });
  } catch (error) {
    console.error('Cancel reservation error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   GET /api/reservations/expiring
// @desc    Get reservations expiring soon
// @access  Private
router.get('/expiring', protect, async (req, res) => {
  try {
    const { days = 7 } = req.query;
    
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + parseInt(days));

    const { data, error } = await supabase
      .from('reservations')
      .select(`
        *,
        device:devices(name, mac_address)
      `)
      .eq('is_active', true)
      .eq('reservation_type', 'temporary')
      .lte('expiry_date', futureDate.toISOString())
      .order('expiry_date', { ascending: true });

    if (error) {
      return res.status(400).json({ success: false, message: error.message });
    }

    res.json({
      success: true,
      data,
      count: data.length
    });
  } catch (error) {
    console.error('Get expiring reservations error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
