const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const supabase = require('../config/database');
const { createLog, createNotification, getAdminUsers } = require('../utils/logger');
const axios = require('axios');

// @route   POST /api/scan/subnet/:subnet_id
// @desc    Trigger subnet scan
// @access  Private - Admin only
router.post('/subnet/:subnet_id', protect, authorize('admin'), async (req, res) => {
  try {
    const { subnet_id } = req.params;
    const { scan_type = 'ping' } = req.body;

    // Get subnet details
    const { data: subnet, error: subnetError } = await supabase
      .from('subnets')
      .select('*')
      .eq('id', subnet_id)
      .single();

    if (subnetError || !subnet) {
      return res.status(404).json({ success: false, message: 'Subnet not found' });
    }

    // Create scan job
    const { data: scanJob, error: jobError } = await supabase
      .from('scan_jobs')
      .insert([{
        subnet_id,
        status: 'pending',
        scan_type,
        created_by: req.user.id,
        started_at: new Date().toISOString()
      }])
      .select()
      .single();

    if (jobError) {
      return res.status(400).json({ success: false, message: jobError.message });
    }

    // Call scanner service
    try {
      const scannerResponse = await axios.post(
        `${process.env.SCANNER_SERVICE_URL}/scan`,
        {
          subnet_cidr: subnet.subnet_cidr,
          range_start: subnet.range_start,
          range_end: subnet.range_end,
          scan_type,
          job_id: scanJob.id
        },
        { timeout: 10000 }
      );

      // Update scan job status
      await supabase
        .from('scan_jobs')
        .update({ status: 'running' })
        .eq('id', scanJob.id);

      await createLog(
        `Subnet scan initiated for ${subnet.subnet_name}`,
        'scan',
        { subnet_id, scan_type, job_id: scanJob.id },
        req.user.id
      );

      res.json({
        success: true,
        message: 'Scan initiated successfully',
        job_id: scanJob.id,
        status: 'running'
      });
    } catch (scannerError) {
      await supabase
        .from('scan_jobs')
        .update({
          status: 'failed',
          error_message: scannerError.message,
          completed_at: new Date().toISOString()
        })
        .eq('id', scanJob.id);

      res.status(503).json({
        success: false,
        message: 'Scanner service unavailable',
        error: scannerError.message
      });
    }
  } catch (error) {
    console.error('Scan subnet error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   POST /api/scan/result
// @desc    Receive scan results from scanner service
// @access  Public (should be authenticated with API key in production)
router.post('/result', async (req, res) => {
  try {
    const { job_id, results, devices_found, conflicts_found } = req.body;

    if (!job_id) {
      return res.status(400).json({ success: false, message: 'Job ID is required' });
    }

    // Get scan job
    const { data: scanJob, error: jobError } = await supabase
      .from('scan_jobs')
      .select('*, subnet:subnets(*)')
      .eq('id', job_id)
      .single();

    if (jobError || !scanJob) {
      return res.status(404).json({ success: false, message: 'Scan job not found' });
    }

    // Process results
    for (const result of results) {
      const { ip_address, mac_address, is_alive, hostname, response_time } = result;

      // Check if IP exists in pool
      const { data: existingIp } = await supabase
        .from('ip_pool')
        .select('*')
        .eq('ip_address', ip_address)
        .single();

      if (existingIp) {
        // Update existing IP
        await supabase
          .from('ip_pool')
          .update({
            status: is_alive ? 'active' : 'free',
            hostname,
            response_time,
            last_scanned: new Date().toISOString()
          })
          .eq('ip_address', ip_address);

        // Check for device
        if (mac_address && is_alive) {
          const { data: existingDevice } = await supabase
            .from('devices')
            .select('*')
            .eq('mac_address', mac_address)
            .single();

          if (existingDevice) {
            // Update device status
            await supabase
              .from('devices')
              .update({
                status: 'online',
                last_seen: new Date().toISOString()
              })
              .eq('mac_address', mac_address);
          } else {
            // Create new device
            const { data: newDevice } = await supabase
              .from('devices')
              .insert([{
                name: hostname || `Device-${mac_address}`,
                mac_address,
                status: 'online',
                last_seen: new Date().toISOString()
              }])
              .select()
              .single();

            // Notify admins
            const admins = await getAdminUsers();
            for (const admin of admins) {
              await createNotification(
                admin.id,
                'New Device Detected',
                `New device found: ${hostname || mac_address} at ${ip_address}`,
                'info',
                ip_address,
                newDevice.id
              );
            }
          }
        }
      } else if (is_alive) {
        // Add new IP to pool
        await supabase
          .from('ip_pool')
          .insert([{
            ip_address,
            subnet_id: scanJob.subnet_id,
            status: 'active',
            hostname,
            response_time,
            last_scanned: new Date().toISOString()
          }]);
      }
    }

    // Update scan job
    await supabase
      .from('scan_jobs')
      .update({
        status: 'completed',
        devices_found,
        conflicts_found,
        completed_at: new Date().toISOString()
      })
      .eq('id', job_id);

    // Create log
    await createLog(
      `Subnet scan completed for ${scanJob.subnet.subnet_name}`,
      'scan',
      { job_id, devices_found, conflicts_found },
      scanJob.created_by
    );

    res.json({
      success: true,
      message: 'Scan results processed successfully'
    });
  } catch (error) {
    console.error('Process scan result error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   GET /api/scan/jobs
// @desc    Get scan job history
// @access  Private
router.get('/jobs', protect, async (req, res) => {
  try {
    const { subnet_id, status, page = 1, limit = 50 } = req.query;

    let query = supabase
      .from('scan_jobs')
      .select(`
        *,
        subnet:subnets(subnet_name, subnet_cidr),
        created_by_user:users!created_by(username)
      `, { count: 'exact' });

    if (subnet_id) {
      query = query.eq('subnet_id', subnet_id);
    }

    if (status) {
      query = query.eq('status', status);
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
    console.error('Get scan jobs error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
