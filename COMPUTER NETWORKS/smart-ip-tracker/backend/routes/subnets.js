const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const supabase = require('../config/database');
const { createLog } = require('../utils/logger');

// @route   GET /api/subnets
// @desc    Get all subnets
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const { is_active } = req.query;
    
    let query = supabase
      .from('subnets')
      .select(`
        *,
        created_by_user:users!created_by(username, full_name)
      `);

    if (is_active !== undefined) {
      query = query.eq('is_active', is_active === 'true');
    }

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) {
      return res.status(400).json({ success: false, message: error.message });
    }

    res.json({ success: true, data });
  } catch (error) {
    console.error('Get subnets error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   POST /api/subnets
// @desc    Create new subnet
// @access  Private - Admin only
router.post('/', protect, authorize('admin'), async (req, res) => {
  try {
    const { subnet_name, subnet_cidr, range_start, range_end, gateway, dns_servers, vlan_id, description } = req.body;

    if (!subnet_name || !subnet_cidr || !range_start || !range_end) {
      return res.status(400).json({ success: false, message: 'Required fields missing' });
    }

    const { data, error } = await supabase
      .from('subnets')
      .insert([{
        subnet_name,
        subnet_cidr,
        range_start,
        range_end,
        gateway,
        dns_servers,
        vlan_id,
        description,
        created_by: req.user.id
      }])
      .select()
      .single();

    if (error) {
      return res.status(400).json({ success: false, message: error.message });
    }

    await createLog(
      `Subnet ${subnet_name} created`,
      'config',
      { subnet_id: data.id, subnet_cidr },
      req.user.id
    );

    res.status(201).json({
      success: true,
      message: 'Subnet created successfully',
      data
    });
  } catch (error) {
    console.error('Create subnet error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   PUT /api/subnets/:id
// @desc    Update subnet
// @access  Private - Admin only
router.put('/:id', protect, authorize('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { subnet_name, gateway, dns_servers, vlan_id, description, is_active } = req.body;

    const { data, error } = await supabase
      .from('subnets')
      .update({
        subnet_name,
        gateway,
        dns_servers,
        vlan_id,
        description,
        is_active,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return res.status(400).json({ success: false, message: error.message });
    }

    await createLog(
      `Subnet ${subnet_name} updated`,
      'config',
      { subnet_id: id },
      req.user.id
    );

    res.json({
      success: true,
      message: 'Subnet updated successfully',
      data
    });
  } catch (error) {
    console.error('Update subnet error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   DELETE /api/subnets/:id
// @desc    Delete subnet
// @access  Private - Admin only
router.delete('/:id', protect, authorize('admin'), async (req, res) => {
  try {
    const { id } = req.params;

    // Check if subnet has IPs
    const { data: ips, error: ipError } = await supabase
      .from('ip_pool')
      .select('id')
      .eq('subnet_id', id);

    if (ipError) {
      return res.status(400).json({ success: false, message: ipError.message });
    }

    if (ips && ips.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete subnet with existing IPs. Please remove IPs first.'
      });
    }

    const { error } = await supabase
      .from('subnets')
      .delete()
      .eq('id', id);

    if (error) {
      return res.status(400).json({ success: false, message: error.message });
    }

    await createLog(
      `Subnet deleted`,
      'config',
      { subnet_id: id },
      req.user.id
    );

    res.json({
      success: true,
      message: 'Subnet deleted successfully'
    });
  } catch (error) {
    console.error('Delete subnet error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
