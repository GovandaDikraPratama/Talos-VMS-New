const express = require('express');
const mjpegStreamer = require('../services/mjpegStreamer');

const router = express.Router();

/**
 * Stream endpoint for individual cameras
 * GET /stream/camera[1-4]
 */
router.get('/camera:id', async (req, res) => {
    const cameraId = parseInt(req.params.id);

    // Validate camera ID
    if (!cameraId || cameraId < 1 || cameraId > 4) {
        return res.status(400).json({
            error: 'Invalid camera ID',
            message: 'Camera ID must be between 1 and 4'
        });
    }

    try {
        console.log(`📡 Stream request for Camera ${cameraId}`);

        // Set MJPEG headers (proper multipart boundary)
        res.writeHead(200, {
            'Content-Type': 'multipart/x-mixed-replace; boundary=frame',
            'Cache-Control': 'no-cache',
            'Connection': 'close',
            'Pragma': 'no-cache',
            'Access-Control-Allow-Origin': '*'
        });

        // Add client to camera stream
        mjpegStreamer.addClient(cameraId, res);
        console.log(`📱 Client connected to Camera ${cameraId} stream`);

        // Handle client disconnect
        req.on('close', () => {
            console.log(`🔌 Client disconnected from Camera ${cameraId} stream`);
            mjpegStreamer.removeClient(cameraId, res);
        });

        req.on('error', (error) => {
            console.error(`❌ Request error for Camera ${cameraId}:`, error.message);
            mjpegStreamer.removeClient(cameraId, res);
        });

    } catch (error) {
        console.error(`❌ Error starting stream for Camera ${cameraId}:`, error.message);

        if (!res.headersSent) {
            res.status(500).json({
                error: 'Failed to start camera stream',
                message: error.message,
                camera: cameraId
            });
        }
    }
});

/**
 * Get camera status endpoint
 * GET /stream/status
 */
router.get('/status', (req, res) => {
    try {
        const camerasStatus = mjpegStreamer.getAllCamerasStatus();
        const summary = {
            timestamp: new Date().toISOString(),
            cameras: camerasStatus,
            activeStreams: []
        };

        // Add active stream information
        for (let i = 1; i <= 4; i++) {
            if (mjpegStreamer.hasStream(i)) {
                summary.activeStreams.push(i);
            }
        }

        res.json(summary);
    } catch (error) {
        console.error('❌ Error getting camera status:', error.message);
        res.status(500).json({
            error: 'Failed to get camera status',
            message: error.message
        });
    }
});

/**
 * Get specific camera information
 * GET /stream/camera[1-4]/info
 */
router.get('/camera:id/info', (req, res) => {
    const cameraId = parseInt(req.params.id);

    // Validate camera ID
    if (!cameraId || cameraId < 1 || cameraId > 4) {
        return res.status(400).json({
            error: 'Invalid camera ID',
            message: 'Camera ID must be between 1 and 4'
        });
    }

    try {
        const cameraInfo = mjpegStreamer.getCameraInfo(cameraId);
        if (!cameraInfo) {
            return res.status(404).json({
                error: 'Camera not found',
                message: `Camera ${cameraId} not found`
            });
        }

        res.json({
            id: cameraId,
            ...cameraInfo,
            hasActiveStream: mjpegStreamer.hasStream(cameraId),
            streamUrl: `/stream/camera${cameraId}`,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error(`❌ Error getting Camera ${cameraId} info:`, error.message);
        res.status(500).json({
            error: 'Failed to get camera info',
            message: error.message
        });
    }
});

/**
 * Stop specific camera stream
 * DELETE /stream/camera[1-4]
 */
router.delete('/camera:id', (req, res) => {
    const cameraId = parseInt(req.params.id);

    // Validate camera ID
    if (!cameraId || cameraId < 1 || cameraId > 4) {
        return res.status(400).json({
            error: 'Invalid camera ID',
            message: 'Camera ID must be between 1 and 4'
        });
    }

    try {
        if (mjpegStreamer.hasStream(cameraId)) {
            mjpegStreamer.stopStream(cameraId);
            console.log(`🛑 Stopped stream for Camera ${cameraId}`);
            res.json({
                message: `Camera ${cameraId} stream stopped successfully`,
                camera: cameraId,
                timestamp: new Date().toISOString()
            });
        } else {
            res.status(404).json({
                error: 'Stream not found',
                message: `No active stream found for Camera ${cameraId}`
            });
        }
    } catch (error) {
        console.error(`❌ Error stopping Camera ${cameraId} stream:`, error.message);
        res.status(500).json({
            error: 'Failed to stop camera stream',
            message: error.message
        });
    }
});

/**
 * Health check for streaming service
 * GET /stream/health
 */
router.get('/health', (req, res) => {
    try {
        const cameras = mjpegStreamer.getAllCamerasStatus();
        const activeStreams = [];

        for (let i = 1; i <= 4; i++) {
            if (mjpegStreamer.hasStream(i)) {
                activeStreams.push(i);
            }
        }

        res.json({
            status: 'healthy',
            service: 'MJPEG Streaming Service',
            cameras: Object.keys(cameras).length,
            activeStreams: activeStreams.length,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('❌ Streaming service health check error:', error.message);
        res.status(500).json({
            status: 'unhealthy',
            error: error.message,
            timestamp: new Date().toISOString()
        });
    }
});

module.exports = router;