// Using curl instead of axios for simpler HTTP requests
const fs = require('fs').promises;
const path = require('path');
const { spawn } = require('child_process');
const axios = require('axios');

/**
 * Simple Snapshot Service for capturing single frames from cameras
 * Uses HTTP endpoints with FFmpeg fallback for reliability
 */
class SnapshotService {
    constructor() {
        this.cameras = {
            1: {
                name: 'Main Entrance',
                httpUrl: 'http://admin:cctv1234!@192.168.12.120/ISAPI/Streaming/channels/101/picture',
                rtspUrl: 'rtsp://admin:cctv1234!@192.168.12.120:554/Streaming/Channels/101'
            },
            2: {
                name: 'Parking Lot',
                httpUrl: 'http://admin:cctv1234!@192.168.12.120/ISAPI/Streaming/channels/201/picture',
                rtspUrl: 'rtsp://admin:cctv1234!@192.168.12.120:554/Streaming/Channels/201'
            },
            3: {
                name: 'Back Exit',
                httpUrl: 'http://admin:cctv1234!@192.168.12.120/ISAPI/Streaming/channels/301/picture',
                rtspUrl: 'rtsp://admin:cctv1234!@192.168.12.120:554/Streaming/Channels/301'
            },
            4: {
                name: 'Office Area',
                httpUrl: 'http://admin:cctv1234!@192.168.12.120/ISAPI/Streaming/channels/401/picture',
                rtspUrl: 'rtsp://admin:cctv1234!@192.168.12.120:554/Streaming/Channels/401'
            }
        };
    }

    /**
     * Capture single snapshot from a specific camera
     * Use HTTP ISAPI endpoint directly - no FFmpeg fallback
     * @param {number} cameraId - Camera ID (1-4)
     * @param {string} outputPath - Full path where to save the snapshot
     * @returns {Promise<{success: boolean, path?: string, error?: string}>}
     */
    async captureSnapshot(cameraId, outputPath) {
        const camera = this.cameras[cameraId];
        if (!camera) {
            return { success: false, error: `Camera ${cameraId} not found` };
        }

        console.log(`📸 Capturing snapshot from Camera ${cameraId}: ${camera.name}`);

        // Check if we should use test mode (when cameras are not available)
        const testMode = process.env.NODE_ENV === 'development' || process.env.SNAPSHOT_TEST_MODE === 'true';

        if (testMode) {
            console.log(`🧪 Using test mode for snapshot capture (Camera ${cameraId})`);
            return await this.captureTestSnapshot(cameraId, camera.name, outputPath);
        }

        // Use HTTP ISAPI endpoint directly
        const httpResult = await this.captureSnapshotHTTP(camera, outputPath);
        return httpResult;
    }

    /**
     * Capture snapshot using curl command (simple and reliable)
     */
    async captureSnapshotHTTP(camera, outputPath) {
        return new Promise((resolve) => {
            // Use curl to download the image directly with digest auth
            const curlArgs = [
                '--digest',
                '-u', 'admin:cctv1234!',
                camera.httpUrl,
                '--output', outputPath,
                '--max-time', '5',
                '--silent'
            ];

            const curl = spawn('curl', curlArgs, {
                stdio: ['ignore', 'ignore', 'pipe']
            });

            const timeout = setTimeout(() => {
                curl.kill();
                resolve({ success: false, error: 'Curl timeout' });
            }, 6000);

            curl.on('close', async (code) => {
                clearTimeout(timeout);

                if (code === 0) {
                    try {
                        // Verify file was created and has content
                        const stats = await fs.stat(outputPath);
                        if (stats.size > 100) { // At least 100 bytes for a valid image
                            console.log(`✅ Curl snapshot captured: ${outputPath} (${stats.size} bytes)`);
                            resolve({
                                success: true,
                                path: outputPath,
                                size: stats.size,
                                method: 'curl'
                            });
                        } else {
                            console.warn(`⚠️ Curl snapshot file too small: ${stats.size} bytes`);
                            resolve({ success: false, error: 'Curl snapshot file too small' });
                        }
                    } catch (error) {
                        resolve({ success: false, error: 'Curl snapshot file not found' });
                    }
                } else {
                    resolve({ success: false, error: `Curl exited with code ${code}` });
                }
            });

            curl.on('error', (error) => {
                clearTimeout(timeout);
                resolve({ success: false, error: `Curl error: ${error.message}` });
            });
        });
    }

    /**
     * Capture snapshot using FFmpeg (fallback method)
     */
    async captureSnapshotFFmpeg(camera, outputPath) {
        return new Promise((resolve) => {
            const ffmpegArgs = [
                '-fflags', '+genpts',
                '-rtsp_transport', 'tcp',
                '-i', camera.rtspUrl,
                '-frames:v', '1',
                '-q:v', '2',
                '-y', // Overwrite output file
                outputPath
            ];

            const ffmpeg = spawn('ffmpeg', ffmpegArgs, {
                stdio: ['ignore', 'ignore', 'pipe']
            });

            const timeout = setTimeout(() => {
                ffmpeg.kill();
                resolve({ success: false, error: 'FFmpeg timeout' });
            }, 5000); // 5 second timeout

            ffmpeg.on('close', async (code) => {
                clearTimeout(timeout);

                if (code === 0) {
                    try {
                        // Verify file was created and has content
                        const stats = await fs.stat(outputPath);
                        if (stats.size > 1000) { // At least 1KB
                            console.log(`✅ FFmpeg snapshot captured: ${outputPath} (${stats.size} bytes)`);
                            resolve({
                                success: true,
                                path: outputPath,
                                size: stats.size,
                                method: 'ffmpeg'
                            });
                        } else {
                            resolve({ success: false, error: 'FFmpeg snapshot file too small' });
                        }
                    } catch (error) {
                        resolve({ success: false, error: 'FFmpeg snapshot file not found' });
                    }
                } else {
                    resolve({ success: false, error: `FFmpeg exited with code ${code}` });
                }
            });

            ffmpeg.on('error', (error) => {
                clearTimeout(timeout);
                resolve({ success: false, error: `FFmpeg error: ${error.message}` });
            });
        });
    }

    /**
     * Capture snapshots from all cameras simultaneously
     * @param {string} patrolId - Unique patrol identifier
     * @param {string} snapshotsDir - Directory to save snapshots
     * @returns {Promise<Array>} Array of capture results
     */
    async captureAllCameras(patrolId, snapshotsDir) {
        console.log(`📸 Starting snapshot capture for patrol: ${patrolId}`);

        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const promises = [];

        // Create snapshot tasks for all cameras
        for (let cameraId = 1; cameraId <= 4; cameraId++) {
            const filename = `patrol-${patrolId}-camera${cameraId}-${timestamp}.jpg`;
            const outputPath = path.join(snapshotsDir, filename);

            promises.push(
                this.captureSnapshot(cameraId, outputPath).then(result => ({
                    cameraId,
                    cameraName: this.cameras[cameraId].name,
                    filename,
                    fullPath: outputPath,
                    timestamp,
                    ...result
                }))
            );
        }

        // Execute all captures in parallel
        const results = await Promise.all(promises);

        // Log summary
        const successful = results.filter(r => r.success).length;
        const failed = results.filter(r => !r.success).length;
        console.log(`📸 Snapshot capture complete: ${successful} successful, ${failed} failed`);

        // Clean up failed attempt files
        for (const result of results) {
            if (!result.success && result.fullPath) {
                try {
                    await fs.unlink(result.fullPath);
                } catch (error) {
                    // Ignore cleanup errors
                }
            }
        }

        return results;
    }

    /**
     * Get camera information
     * @param {number} cameraId - Camera ID (1-4)
     * @returns {Object|null} Camera info
     */
    getCameraInfo(cameraId) {
        return this.cameras[cameraId] || null;
    }

    /**
     * Get all cameras information
     * @returns {Object} All cameras info
     */
    getAllCameras() {
        return this.cameras;
    }

    /**
     * Validate camera ID
     * @param {number} cameraId - Camera ID to validate
     * @returns {boolean} True if valid
     */
    isValidCameraId(cameraId) {
        return cameraId >= 1 && cameraId <= 4 && this.cameras[cameraId];
    }

    /**
     * Create snapshots directory if it doesn't exist
     * @param {string} dir - Directory path
     * @returns {Promise<boolean>} True if created or exists
     */
    async ensureSnapshotsDirectory(dir) {
        try {
            await fs.access(dir);
            return true;
        } catch (error) {
            try {
                await fs.mkdir(dir, { recursive: true });
                console.log(`📁 Created snapshots directory: ${dir}`);
                return true;
            } catch (mkdirError) {
                console.error(`❌ Failed to create snapshots directory: ${mkdirError.message}`);
                return false;
            }
        }
    }

    /**
     * Test camera connectivity (simple ping test)
     */
    async testCameraConnectivity(cameraId) {
        const camera = this.cameras[cameraId];
        if (!camera) {
            return { success: false, error: 'Camera not found' };
        }

        try {
            // Quick HTTP test with short timeout
            const response = await axios({
                method: 'head',
                url: camera.httpUrl,
                timeout: 2000
            });

            return { success: true, status: response.status };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Test all cameras connectivity
     */
    async testAllCamerasConnectivity() {
        const tests = [];

        for (let cameraId = 1; cameraId <= 4; cameraId++) {
            tests.push(
                this.testCameraConnectivity(cameraId).then(result => ({
                    cameraId,
                    name: this.cameras[cameraId].name,
                    ...result
                }))
            );
        }

        return await Promise.all(tests);
    }

    /**
     * Create a test/mock snapshot for development and testing
     * @param {number} cameraId - Camera ID (1-4)
     * @param {string} cameraName - Camera name for logging
     * @param {string} outputPath - Where to save the test snapshot
     * @returns {Promise<{success: boolean, path?: string, error?: string}>}
     */
    async captureTestSnapshot(cameraId, cameraName, outputPath) {
        try {
            // Create a minimal valid JPEG file for testing
            // This is a 1x1 pixel red JPEG in base64
            const testJpegBase64 = '/9j/4AAQSkZJRgABAQEAYABgAAD//gA7Q1JFQVRPUjogZ2QtanBlZyB2MS4wICh1c2luZyBJSkcgSlBFRyB2NjIpLCBxdWFsaXR5ID0gNjAK/9sAQwAKBwcIBwYKCAgICwoKCw4YEA4NDQ4dFRYRGCMfJSQiHyIhJis3LyYpNCkhIjBBMTQ5Oz4+PiUuRElDPEg3PT47/9sAQwEKCwsODQ4cEBAcOygiKDs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7/8AAEQgAAQABAwEiAAIRAQMRAf/EAB8AAAEFAQEBAQEBAAAAAAAAAAABAgMEBQYHCAkKC//EALUQAAIBAwMCBAMFBQQEAAABfQECAwAEEQUSITFBBhNRYQcicRQygZGhCCNCscEVUtHwJDNicoIJChYXGBkaJSYnKCkqNDU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6g4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1tre4ubrCw8TFxsfIycrS09TV1tfY2drh4uPk5ebn6Onq8fLz9PX29/j5+v/EAB8BAAMBAQEBAQEBAQEAAAAAAAABAgMEBQYHCAkKC//EALURAAIBAgQEAwQHBQQEAAECdwABAgMRBAUhMQYSQVEHYXETIjKBkQgUobHB0fAjM+FS4fEVFxcZGhsmJyg5OjU6P/aAAwDAQACEQMRAD8A4+iiigD//2Q==';

            // Convert base64 to buffer and write to file
            const imageBuffer = Buffer.from(testJpegBase64, 'base64');
            await fs.writeFile(outputPath, imageBuffer);

            // Get file stats
            const stats = await fs.stat(outputPath);

            console.log(`✅ Test snapshot created: ${outputPath} (${stats.size} bytes) for Camera ${cameraId}`);

            return {
                success: true,
                path: outputPath,
                size: stats.size,
                method: 'test',
                cameraId: cameraId,
                cameraName: cameraName
            };
        } catch (error) {
            console.error(`❌ Failed to create test snapshot for Camera ${cameraId}:`, error.message);
            return {
                success: false,
                error: `Test snapshot creation failed: ${error.message}`,
                cameraId: cameraId,
                cameraName: cameraName
            };
        }
    }
}

// Create singleton instance
const snapshotService = new SnapshotService();

module.exports = snapshotService;