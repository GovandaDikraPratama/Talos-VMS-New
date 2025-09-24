const express = require('express');
const path = require('path');
const fs = require('fs');

// Import routes
const streamRoutes = require('./routes/stream');
const patrolManagementRoutes = require('./routes/patrolManagement');
const snapshotRoutes = require('./routes/snapshots');

const app = express();
const PORT = 3009;

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Routes
app.use('/stream', streamRoutes);
app.use('/api/patrols', patrolManagementRoutes);
app.use('/api/snapshots', snapshotRoutes);

// Main route - serve TALOS interface
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({
        status: 'online',
        service: 'TALOS VMS',
        version: '1.0.0',
        timestamp: new Date().toISOString()
    });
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
});

module.exports = app;