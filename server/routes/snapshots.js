const express = require('express');
const fs = require('fs');
const path = require('path');
const snapshotService = require('../services/snapshotService');

const router = express.Router();

// Path to snapshots directory
const SNAPSHOTS_DIR = path.join(__dirname, '../data/snapshots');

/**
 * GET /api/snapshots/:filename - Serve captured snapshot images
 * Security: Only serves files from the snapshots directory with .jpg extension
 */
router.get('/:filename', (req, res) => {
    try {
        const filename = req.params.filename;

        // Security: Validate filename format (allow patrol, test, checklist, and execution snapshots)
        // Patterns:
        // - patrol-{uuid}-camera{1-4}-{timestamp}.jpg
        // - test-loc-{uuid}-{timestamp}.jpg or test-temp-{timestamp}.jpg
        // - checklist-camera{1-4}-{timestamp}.jpg (ISO timestamp with dots allowed)
        // - exec-exec-{uuid}-point{N}-{timestamp}.jpg
        const validPatterns = [
            /^patrol-[a-f0-9-]+-camera[1-4]-[\d-T:Z]+\.jpg$/,           // Patrol snapshots
            /^test-(loc-[a-f0-9-]+|temp)-\d+\.jpg$/,                     // Test snapshots
            /^checklist-camera[1-4]-[\d\-T:Z.]+\.jpg$/,                  // Checklist snapshots (with dots)
            /^exec-exec-[a-f0-9-]+-point\d+-\d+\.jpg$/                   // Execution snapshots
        ];

        const isValidFilename = validPatterns.some(pattern => pattern.test(filename));

        if (!filename || !isValidFilename) {
            return res.status(400).json({
                success: false,
                error: 'Invalid filename format'
            });
        }

        const filePath = path.join(SNAPSHOTS_DIR, filename);

        // Security: Ensure the resolved path is within snapshots directory
        const resolvedPath = path.resolve(filePath);
        const resolvedSnapshotsDir = path.resolve(SNAPSHOTS_DIR);

        if (!resolvedPath.startsWith(resolvedSnapshotsDir)) {
            console.warn(`⚠️ Attempted path traversal: ${filename}`);
            return res.status(403).json({
                success: false,
                error: 'Access denied'
            });
        }

        // Check if file exists
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({
                success: false,
                error: 'Snapshot not found'
            });
        }

        // Get file stats
        const stats = fs.statSync(filePath);

        // Set proper headers for image serving
        res.set({
            'Content-Type': 'image/jpeg',
            'Content-Length': stats.size,
            'Cache-Control': 'public, max-age=86400', // Cache for 24 hours
            'Last-Modified': stats.mtime.toUTCString(),
            'ETag': `"${stats.mtime.getTime()}-${stats.size}"`,
            'Content-Disposition': `inline; filename="${filename}"`
        });

        // Handle conditional requests (304 Not Modified)
        const clientETag = req.headers['if-none-match'];
        const clientModified = req.headers['if-modified-since'];

        if (clientETag && clientETag === `"${stats.mtime.getTime()}-${stats.size}"`) {
            return res.status(304).end();
        }

        if (clientModified && new Date(clientModified) >= stats.mtime) {
            return res.status(304).end();
        }

        // Stream the file
        const stream = fs.createReadStream(filePath);

        stream.on('error', (error) => {
            console.error(`❌ Error streaming snapshot ${filename}:`, error);
            if (!res.headersSent) {
                res.status(500).json({
                    success: false,
                    error: 'Failed to serve snapshot'
                });
            }
        });

        stream.pipe(res);

        console.log(`📷 Served snapshot: ${filename} (${stats.size} bytes)`);

    } catch (error) {
        console.error('Error serving snapshot:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
});

/**
 * GET /api/snapshots - List all available snapshots (development/debug endpoint)
 * This endpoint is for debugging and should be removed in production
 */
router.get('/', (req, res) => {
    try {
        if (!fs.existsSync(SNAPSHOTS_DIR)) {
            return res.json({
                success: true,
                snapshots: [],
                message: 'Snapshots directory does not exist'
            });
        }

        const files = fs.readdirSync(SNAPSHOTS_DIR)
            .filter(file => file.endsWith('.jpg') && file.startsWith('patrol-'))
            .map(file => {
                const filePath = path.join(SNAPSHOTS_DIR, file);
                const stats = fs.statSync(filePath);

                return {
                    filename: file,
                    url: `/api/snapshots/${file}`,
                    size: stats.size,
                    modified: stats.mtime.toISOString(),
                    // Extract metadata from filename
                    metadata: parseSnapshotFilename(file)
                };
            })
            .sort((a, b) => new Date(b.modified) - new Date(a.modified)); // Sort by newest first

        res.json({
            success: true,
            snapshots: files,
            total: files.length
        });

    } catch (error) {
        console.error('Error listing snapshots:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to list snapshots'
        });
    }
});

/**
 * POST /api/snapshots/capture - Capture a snapshot from a single camera
 */
router.post('/capture', async (req, res) => {
    try {
        const { cameraNumber } = req.body;

        if (!cameraNumber || cameraNumber < 1 || cameraNumber > 4) {
            return res.status(400).json({
                success: false,
                error: 'Valid cameraNumber (1-4) is required'
            });
        }

        // Ensure snapshots directory exists
        await snapshotService.ensureSnapshotsDirectory(SNAPSHOTS_DIR);

        console.log(`📸 Capturing snapshot from camera ${cameraNumber}`);

        // Create filename with timestamp
        const timestamp = new Date().toISOString().replace(/:/g, '-');
        const filename = `checklist-camera${cameraNumber}-${timestamp}.jpg`;
        const outputPath = path.join(SNAPSHOTS_DIR, filename);

        // Capture snapshot using snapshot service
        const result = await snapshotService.captureSnapshot(cameraNumber, outputPath);

        if (result.success) {
            res.json({
                success: true,
                snapshotPath: result.path,
                filename: filename,
                message: 'Snapshot captured successfully'
            });
        } else {
            res.status(500).json({
                success: false,
                error: result.error || 'Failed to capture snapshot'
            });
        }
    } catch (error) {
        console.error('Error capturing snapshot:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * Parse snapshot filename to extract metadata
 * Format: patrol-{uuid}-camera{1-4}-{timestamp}.jpg
 */
function parseSnapshotFilename(filename) {
    try {
        const match = filename.match(/^patrol-([a-f0-9-]+)-camera([1-4])-([\d-T:Z]+)\.jpg$/);
        if (!match) return null;

        const [, patrolId, cameraId, timestamp] = match;

        return {
            patrolId,
            cameraId: parseInt(cameraId),
            timestamp: timestamp.replace(/-/g, ':').replace('T', 'T'), // Convert back to ISO format
            isValid: true
        };
    } catch (error) {
        return { isValid: false };
    }
}

module.exports = router;