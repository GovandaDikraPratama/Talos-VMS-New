const path = require('path');

// Load environment variables from .env file
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const fs = require('fs');

// Import routes
const streamRoutes = require('./routes/stream');
const patrolManagementRoutes = require('./routes/patrolManagement');
const snapshotRoutes = require('./routes/snapshots');
const locationRoutes = require('./routes/locations');
const checklistRoutes = require('./routes/checklists');
const routeRoutes = require('./routes/routes');
const scheduleRoutes = require('./routes/schedules');
const executionRoutes = require('./routes/executions');
const incidentRoutes = require('./routes/incidents');
const whatsappRoutes = require('./routes/whatsapp');

const app = express();
const PORT = process.env.SERVER_PORT || 3009;

// Middleware
app.use(express.json());

// HTML page routes (must come before static middleware to take precedence)
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});
app.get('/dark', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index-dark.html'));
});

// Static files
app.use(express.static(path.join(__dirname, 'public')));
app.use('/v2', express.static(path.join(__dirname, '../docs')));

// Routes
app.use('/stream', streamRoutes);
app.use('/api/patrols', patrolManagementRoutes);
app.use('/api/snapshots', snapshotRoutes);
app.use('/api/locations', locationRoutes);
app.use('/api/checklists', checklistRoutes);
app.use('/api/routes', routeRoutes);
app.use('/api/schedules', scheduleRoutes);
app.use('/api/executions', executionRoutes);
app.use('/api/incidents', incidentRoutes);
app.use('/api/whatsapp', whatsappRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({
        status: 'online',
        service: 'TALOS VMS',
        version: '1.0.0',
        timestamp: new Date().toISOString()
    });
});

// Camera configuration reload endpoint
app.post('/api/cameras/reload', (req, res) => {
    try {
        const { reloadCameras } = require('./utils/cameraConfig');
        const cameras = reloadCameras();

        res.json({
            success: true,
            message: 'Camera configuration reloaded successfully',
            data: {
                cameraCount: Object.keys(cameras).length,
                cameras: cameras
            }
        });
    } catch (error) {
        console.error('Error reloading cameras:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to reload camera configuration',
            message: error.message
        });
    }
});

// Get current camera configuration
app.get('/api/cameras', (req, res) => {
    try {
        const { getCameras } = require('./utils/cameraConfig');
        const cameras = getCameras();

        res.json({
            success: true,
            data: cameras,
            total: Object.keys(cameras).length
        });
    } catch (error) {
        console.error('Error getting cameras:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get camera configuration',
            message: error.message
        });
    }
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Error:', err.message);
    res.status(500).json({
        error: 'Internal Server Error',
        message: err.message
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        error: 'Not Found',
        message: `Route ${req.originalUrl} not found`
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`🔗 TALOS VMS Server running on http://localhost:${PORT}`);
    console.log(`📺 Live View: http://localhost:${PORT}`);
    console.log(`🔍 Patrol Management: http://localhost:${PORT}/#patrol`);
    console.log(`⚡ Health Check: http://localhost:${PORT}/api/health`);

    // Create data directories if they don't exist
    const dataDir = path.join(__dirname, 'data');
    const snapshotsDir = path.join(dataDir, 'snapshots');

    if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
    }
    if (!fs.existsSync(snapshotsDir)) {
        fs.mkdirSync(snapshotsDir, { recursive: true });
    }

    console.log(`📁 Data directory: ${dataDir}`);
    console.log(`📷 Snapshots directory: ${snapshotsDir}`);

    // WhatsApp session directory + auto-connect if session exists
    const waSessionDir = path.join(dataDir, 'whatsapp-session');
    if (!fs.existsSync(waSessionDir)) {
        fs.mkdirSync(waSessionDir, { recursive: true });
    }
    const waSessionFiles = fs.readdirSync(waSessionDir);
    if (waSessionFiles.length > 0) {
        const wa = require('./services/whatsappService');
        wa.connect().catch(err => console.warn('[WhatsApp] Auto-connect failed:', err.message));
    }
});

module.exports = app;