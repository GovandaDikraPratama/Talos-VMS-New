const express = require('express');
const router = express.Router();
const DataManager = require('../utils/dataManager');
const { spawn } = require('child_process');
const path = require('path');

const dataManager = new DataManager();

/**
 * Location Management API
 * Handles CRUD operations for camera locations
 */

// GET /api/locations - Get all locations
router.get('/', async (req, res) => {
  try {
    const locations = await dataManager.readAll('locations');
    res.json({
      success: true,
      data: locations,
      total: locations.length
    });
  } catch (error) {
    console.error('Error fetching locations:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch locations',
      message: error.message
    });
  }
});

// GET /api/locations/:id - Get single location
router.get('/:id', async (req, res) => {
  try {
    const location = await dataManager.readById('locations', req.params.id);

    if (!location) {
      return res.status(404).json({
        success: false,
        error: 'Location not found'
      });
    }

    res.json({
      success: true,
      data: location
    });
  } catch (error) {
    console.error('Error fetching location:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch location',
      message: error.message
    });
  }
});

// POST /api/locations - Create new location
router.post('/', async (req, res) => {
  try {
    const { name, type, channel, rtspUrl, httpUrl, description, enabled, cameraNumber } = req.body;

    // Validation
    if (!name || !type) {
      return res.status(400).json({
        success: false,
        error: 'Name and type are required'
      });
    }

    // Check for duplicate names
    const existing = await dataManager.query('locations', l =>
      l.name.toLowerCase() === name.toLowerCase()
    );

    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Location with this name already exists'
      });
    }

    const locationData = {
      name,
      type: type || 'camera',
      channel: channel || '',
      rtspUrl: rtspUrl || '',
      httpUrl: httpUrl || '',
      description: description || '',
      enabled: enabled !== false // Default to true
    };

    // Add cameraNumber if provided (for cameras in live view)
    if (cameraNumber !== undefined && cameraNumber !== null && cameraNumber !== '') {
      locationData.cameraNumber = parseInt(cameraNumber);
    }

    const newLocation = await dataManager.create('locations', locationData);

    res.status(201).json({
      success: true,
      data: newLocation,
      message: 'Location created successfully'
    });
  } catch (error) {
    console.error('Error creating location:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create location',
      message: error.message
    });
  }
});

// PUT /api/locations/:id - Update location
router.put('/:id', async (req, res) => {
  try {
    const { name, type, channel, rtspUrl, httpUrl, description, enabled, cameraNumber } = req.body;

    // Check if location exists
    const existing = await dataManager.readById('locations', req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        error: 'Location not found'
      });
    }

    // Check for duplicate names (excluding current location)
    if (name && name !== existing.name) {
      const duplicates = await dataManager.query('locations', l =>
        l.name.toLowerCase() === name.toLowerCase() && l.id !== req.params.id
      );

      if (duplicates.length > 0) {
        return res.status(400).json({
          success: false,
          error: 'Location with this name already exists'
        });
      }
    }

    const updateData = {
      name: name || existing.name,
      type: type || existing.type,
      channel: channel !== undefined ? channel : existing.channel,
      rtspUrl: rtspUrl !== undefined ? rtspUrl : existing.rtspUrl,
      httpUrl: httpUrl !== undefined ? httpUrl : existing.httpUrl,
      description: description !== undefined ? description : existing.description,
      enabled: enabled !== undefined ? enabled : existing.enabled
    };

    // Update cameraNumber if provided
    if (cameraNumber !== undefined) {
      updateData.cameraNumber = cameraNumber ? parseInt(cameraNumber) : null;
    } else if (existing.cameraNumber !== undefined) {
      updateData.cameraNumber = existing.cameraNumber;
    }

    const updated = await dataManager.update('locations', req.params.id, updateData);

    // Reload camera configuration if this was a camera location
    if (updated.type === 'camera') {
      try {
        const { reloadCameras } = require('../utils/cameraConfig');
        reloadCameras();
        console.log('🔄 Camera configuration reloaded after location update');
      } catch (error) {
        console.warn('⚠️  Failed to reload cameras:', error.message);
      }
    }

    res.json({
      success: true,
      data: updated,
      message: 'Location updated successfully'
    });
  } catch (error) {
    console.error('Error updating location:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update location',
      message: error.message
    });
  }
});

// DELETE /api/locations/:id - Delete location
router.delete('/:id', async (req, res) => {
  try {
    // Check if location is referenced in routes
    const routes = await dataManager.readAll('routes');
    const referencedInRoutes = routes.some(route =>
      route.patrolPoints.some(point => point.locationId === req.params.id)
    );

    if (referencedInRoutes) {
      return res.status(400).json({
        success: false,
        error: 'Cannot delete location: it is referenced in one or more routes'
      });
    }

    const deleted = await dataManager.delete('locations', req.params.id);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'Location not found'
      });
    }

    res.json({
      success: true,
      message: 'Location deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting location:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete location',
      message: error.message
    });
  }
});

// POST /api/locations/test-temp - Test temporary camera URL (from modal before saving)
router.post('/test-temp', async (req, res) => {
  try {
    const { httpUrl } = req.body;

    if (!httpUrl) {
      return res.status(400).json({
        success: false,
        error: 'HTTP URL is required',
        data: { connected: false, error: 'No URL provided' }
      });
    }

    // Test connection using curl
    const testResult = await testCameraConnection(httpUrl);

    // If connection successful, optionally capture a snapshot
    let snapshotUrl = null;
    if (testResult.success) {
      const timestamp = Date.now();
      const filename = `test-temp-${timestamp}.jpg`;
      const snapshotDir = path.join(__dirname, '../data/snapshots');
      const outputPath = path.join(snapshotDir, filename);

      // Create temporary camera config for snapshot service
      const tempCamera = {
        name: 'Temporary Test',
        httpUrl: httpUrl,
        channel: ''
      };

      const snapshotResult = await captureSnapshotDirect(tempCamera, outputPath);

      if (snapshotResult.success) {
        snapshotUrl = `/api/snapshots/${filename}`;
        console.log(`✅ Temp test snapshot captured: ${filename}`);
      } else {
        console.warn(`⚠️ Temp snapshot capture failed: ${snapshotResult.error}`);
      }
    }

    res.json({
      success: testResult.success,
      data: {
        connected: testResult.success,
        responseTime: testResult.responseTime,
        error: testResult.error,
        snapshotUrl: snapshotUrl
      },
      message: testResult.success
        ? `Connection successful (${testResult.responseTime}ms)`
        : `Connection failed: ${testResult.error}`
    });
  } catch (error) {
    console.error('Error testing temporary connection:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to test connection',
      data: { connected: false, error: error.message }
    });
  }
});

// POST /api/locations/:id/test-connection - Test camera connectivity and capture snapshot
router.post('/:id/test-connection', async (req, res) => {
  try {
    const location = await dataManager.readById('locations', req.params.id);

    if (!location) {
      return res.status(404).json({
        success: false,
        error: 'Location not found'
      });
    }

    if (location.type !== 'camera') {
      return res.status(400).json({
        success: false,
        error: 'Location is not a camera'
      });
    }

    if (!location.httpUrl) {
      return res.status(400).json({
        success: false,
        error: 'Camera has no HTTP URL configured'
      });
    }

    // Test connection using curl
    const testResult = await testCameraConnection(location.httpUrl);

    // If connection successful, capture a snapshot
    let snapshotUrl = null;
    if (testResult.success) {
      const timestamp = Date.now();
      const filename = `test-${location.id}-${timestamp}.jpg`;
      const snapshotDir = path.join(__dirname, '../data/snapshots');
      const outputPath = path.join(snapshotDir, filename);

      // Create temporary camera config for snapshot service
      const tempCamera = {
        name: location.name,
        httpUrl: location.httpUrl,
        channel: location.channel
      };

      const snapshotResult = await captureSnapshotDirect(tempCamera, outputPath);

      if (snapshotResult.success) {
        snapshotUrl = `/api/snapshots/${filename}`;
        console.log(`✅ Test snapshot captured: ${filename}`);
      } else {
        console.warn(`⚠️ Snapshot capture failed: ${snapshotResult.error}`);
      }
    }

    res.json({
      success: testResult.success,
      data: {
        locationId: location.id,
        name: location.name,
        connected: testResult.success,
        responseTime: testResult.responseTime,
        error: testResult.error,
        snapshotUrl: snapshotUrl
      },
      message: testResult.success
        ? 'Camera connection successful'
        : `Connection failed: ${testResult.error}`
    });
  } catch (error) {
    console.error('Error testing camera connection:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to test camera connection',
      message: error.message
    });
  }
});

/**
 * Test camera connectivity using curl
 * @param {string} httpUrl - Camera HTTP URL
 * @returns {Promise<Object>}
 */
function testCameraConnection(httpUrl) {
  return new Promise((resolve) => {
    const startTime = Date.now();

    // Use GET request instead of HEAD to avoid 403 errors on some cameras
    // Download only first 1KB to test quickly without full image
    const curlArgs = [
      '--digest',
      '--range', '0-1023', // Only download first 1KB for quick test
      httpUrl,
      '--max-time', '5',
      '--silent',
      '--output', '/dev/null', // Discard output
      '--write-out', '%{http_code}'
    ];

    const curl = spawn('curl', curlArgs, {
      stdio: ['ignore', 'pipe', 'pipe']
    });

    let output = '';
    let errorOutput = '';

    curl.stdout.on('data', (data) => {
      output += data.toString();
    });

    curl.stderr.on('data', (data) => {
      errorOutput += data.toString();
    });

    const timeout = setTimeout(() => {
      curl.kill();
      resolve({
        success: false,
        error: 'Connection timeout (5s)',
        responseTime: null
      });
    }, 5500);

    curl.on('close', (code) => {
      clearTimeout(timeout);
      const responseTime = Date.now() - startTime;

      // Check if HTTP status code is 200 or 206 (Partial Content for range request)
      const httpCode = output.trim().slice(-3);

      if (code === 0 && (httpCode === '200' || httpCode === '206')) {
        resolve({
          success: true,
          responseTime,
          httpCode
        });
      } else {
        resolve({
          success: false,
          error: code === 0
            ? `HTTP ${httpCode}`
            : `Connection failed (exit code ${code})`,
          responseTime: code === 0 ? responseTime : null
        });
      }
    });
  });
}

/**
 * Capture snapshot directly using curl
 * @param {Object} camera - Camera configuration
 * @param {string} outputPath - Path to save snapshot
 * @returns {Promise<Object>}
 */
function captureSnapshotDirect(camera, outputPath) {
  return new Promise((resolve) => {
    const fs = require('fs');

    const curlArgs = [
      '--digest',
      camera.httpUrl,
      '--output', outputPath,
      '--max-time', '3',
      '--silent'
    ];

    const curl = spawn('curl', curlArgs, {
      stdio: ['ignore', 'ignore', 'pipe']
    });

    const timeout = setTimeout(() => {
      curl.kill();
      resolve({ success: false, error: 'Snapshot capture timeout' });
    }, 3500);

    curl.on('close', (code) => {
      clearTimeout(timeout);

      if (code === 0) {
        try {
          const stats = fs.statSync(outputPath);
          if (stats.size > 100) {
            resolve({
              success: true,
              path: outputPath,
              size: stats.size
            });
          } else {
            resolve({ success: false, error: 'Snapshot file too small' });
          }
        } catch (err) {
          resolve({ success: false, error: 'Failed to verify snapshot file' });
        }
      } else {
        resolve({ success: false, error: `Curl failed with exit code ${code}` });
      }
    });
  });
}

// GET /api/locations/:id/latest-snapshot - Get latest snapshot for a location
router.get('/:id/latest-snapshot', async (req, res) => {
  try {
    const allExecutions = await dataManager.readAll('executions');
    allExecutions.sort((a, b) => new Date(b.startTime) - new Date(a.startTime));
    for (const exec of allExecutions) {
      if (!exec.pointResults) continue;
      const pt = exec.pointResults.find(p => p.locationId === req.params.id && p.snapshotUrl);
      if (pt) return res.json({ success: true, snapshotUrl: pt.snapshotUrl });
    }
    res.json({ success: true, snapshotUrl: null });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
