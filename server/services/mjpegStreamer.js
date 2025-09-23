const { spawn } = require('child_process');
const EventEmitter = require('events');

/**
 * JPEG Frame Parser for MJPEG streams
 * Based on the development guide for proper frame extraction
 */
class JPEGFrameParser {
    constructor() {
        this.buffer = Buffer.alloc(0);
        this.maxBufferSize = 512 * 1024; // 512KB per camera
        this.frameCount = 0;
        this.lastCleanup = Date.now();
    }

    addData(chunk) {
        // Periodic cleanup to prevent memory leaks
        if (Date.now() - this.lastCleanup > 60000) {
            this.buffer = Buffer.alloc(0);
            this.lastCleanup = Date.now();
        }

        // Append new data to buffer
        this.buffer = Buffer.concat([this.buffer, chunk]);

        const frames = [];
        let searchStart = 0;

        while (true) {
            // Look for JPEG start marker (0xFF 0xD8)
            const startIndex = this.buffer.indexOf(Buffer.from([0xFF, 0xD8]), searchStart);
            if (startIndex === -1) break;

            // Look for JPEG end marker (0xFF 0xD9) after the start
            const endIndex = this.buffer.indexOf(Buffer.from([0xFF, 0xD9]), startIndex + 2);
            if (endIndex === -1) {
                // Incomplete frame, keep buffer from start marker
                this.buffer = this.buffer.slice(startIndex);
                break;
            }

            // Extract complete JPEG frame
            const frameEnd = endIndex + 2;
            const frame = this.buffer.slice(startIndex, frameEnd);
            frames.push(frame);
            this.frameCount++;

            // Continue searching after this frame
            searchStart = frameEnd;
        }

        // Remove processed data from buffer
        if (searchStart > 0) {
            this.buffer = this.buffer.slice(searchStart);
        }

        // Limit buffer size to prevent memory issues
        if (this.buffer.length > this.maxBufferSize) {
            this.buffer = this.buffer.slice(-this.maxBufferSize / 2);
        }

        return frames;
    }

    getStats() {
        return {
            frameCount: this.frameCount,
            bufferSize: this.buffer.length,
            lastCleanup: this.lastCleanup
        };
    }
}

class MJPEGStreamer extends EventEmitter {
    constructor() {
        super();
        this.streams = new Map();
        this.frameParsers = new Map();
        this.streamClients = new Map();
        this.cameras = {
            1: {
                name: 'Main Entrance',
                rtspUrl: 'rtsp://admin:cctv1234!@192.168.12.120:554/Streaming/Channels/101',
                status: 'offline'
            },
            2: {
                name: 'Parking Lot',
                rtspUrl: 'rtsp://admin:cctv1234!@192.168.12.120:554/Streaming/Channels/201',
                status: 'offline'
            },
            3: {
                name: 'Back Exit',
                rtspUrl: 'rtsp://admin:cctv1234!@192.168.12.120:554/Streaming/Channels/301',
                status: 'offline'
            },
            4: {
                name: 'Office Area',
                rtspUrl: 'rtsp://admin:cctv1234!@192.168.12.120:554/Streaming/Channels/401',
                status: 'offline'
            }
        };
    }

    /**
     * Start MJPEG stream for a specific camera
     * @param {number} cameraId - Camera ID (1-4)
     * @returns {Promise<boolean>}
     */
    async startStream(cameraId) {
        const camera = this.cameras[cameraId];
        if (!camera) {
            throw new Error(`Camera ${cameraId} not found`);
        }

        // If stream already exists, return success
        if (this.streams.has(cameraId)) {
            return true;
        }

        console.log(`🎥 Starting MJPEG stream for Camera ${cameraId}: ${camera.name}`);

        // Create frame parser for this camera
        const frameParser = new JPEGFrameParser();
        this.frameParsers.set(cameraId, frameParser);

        // Initialize client list for this camera
        if (!this.streamClients.has(cameraId)) {
            this.streamClients.set(cameraId, []);
        }

        // FFmpeg command to convert RTSP to MJPEG (optimized for 12.120 network)
        const ffmpegArgs = [
            '-fflags', '+genpts',
            '-rtsp_transport', 'tcp',
            '-i', camera.rtspUrl,
            '-c:v', 'mjpeg',
            '-pix_fmt', 'yuvj420p',
            '-q:v', '8',                    // Lower quality for multi-camera
            '-r', '8',                      // Lower frame rate for multi-camera
            '-an',                          // No audio
            '-f', 'mjpeg',
            '-'
        ];

        const ffmpeg = spawn('ffmpeg', ffmpegArgs, {
            stdio: ['ignore', 'pipe', 'pipe']
        });

        // Handle frame data with proper parsing
        ffmpeg.stdout.on('data', (data) => {
            const frames = frameParser.addData(data);
            frames.forEach((frame) => {
                const clients = this.streamClients.get(cameraId) || [];
                clients.forEach((client, index) => {
                    try {
                        client.write(`--frame\r\nContent-Type: image/jpeg\r\nContent-Length: ${frame.length}\r\n\r\n`);
                        client.write(frame);
                        client.write('\r\n');
                    } catch (err) {
                        // Remove disconnected client
                        clients.splice(index, 1);
                    }
                });
            });
        });

        // Handle FFmpeg process events
        ffmpeg.on('spawn', () => {
            console.log(`✅ FFmpeg process started for Camera ${cameraId}`);
            this.cameras[cameraId].status = 'online';
            this.emit('camera-status', cameraId, 'online');
        });

        ffmpeg.on('error', (error) => {
            console.error(`❌ FFmpeg error for Camera ${cameraId}:`, error.message);
            this.cameras[cameraId].status = 'offline';
            this.cleanupCamera(cameraId);
            this.emit('camera-status', cameraId, 'offline');
        });

        ffmpeg.on('exit', (code, signal) => {
            console.log(`🔌 FFmpeg process exited for Camera ${cameraId}. Code: ${code}, Signal: ${signal}`);
            this.cameras[cameraId].status = 'offline';
            this.cleanupCamera(cameraId);
            this.emit('camera-status', cameraId, 'offline');

            // Auto-restart if clients are still connected
            const clients = this.streamClients.get(cameraId) || [];
            if (clients.length > 0) {
                console.log(`🔄 Auto-restarting Camera ${cameraId} - ${clients.length} clients connected`);
                setTimeout(() => this.startStream(cameraId), 3000);
            }
        });

        ffmpeg.stderr.on('data', (data) => {
            const stderr = data.toString();
            if (stderr.includes('Connection to') && stderr.includes('failed')) {
                console.warn(`🔗 Camera ${cameraId} connection issue: ${stderr.trim()}`);
            }
        });

        // Store the process
        this.streams.set(cameraId, ffmpeg);

        return true;
    }

    /**
     * Clean up camera resources
     * @param {number} cameraId - Camera ID
     */
    cleanupCamera(cameraId) {
        this.streams.delete(cameraId);
        this.frameParsers.delete(cameraId);
        // Don't delete streamClients - keep them for reconnection
    }

    /**
     * Stop stream for a specific camera
     * @param {number} cameraId - Camera ID (1-4)
     */
    stopStream(cameraId) {
        if (this.streams.has(cameraId)) {
            console.log(`🛑 Stopping stream for Camera ${cameraId}`);
            const ffmpegProcess = this.streams.get(cameraId);

            try {
                ffmpegProcess.kill('SIGTERM');
            } catch (error) {
                console.warn(`⚠️  Error killing FFmpeg process for Camera ${cameraId}:`, error.message);
            }

            this.cleanupCamera(cameraId);
            this.cameras[cameraId].status = 'offline';
            this.emit('camera-status', cameraId, 'offline');
        }
    }

    /**
     * Get camera information
     * @param {number} cameraId - Camera ID (1-4)
     * @returns {Object} Camera info
     */
    getCameraInfo(cameraId) {
        return this.cameras[cameraId] || null;
    }

    /**
     * Get all cameras status
     * @returns {Object} All cameras info
     */
    getAllCamerasStatus() {
        return this.cameras;
    }

    /**
     * Check if camera stream exists
     * @param {number} cameraId - Camera ID (1-4)
     * @returns {boolean}
     */
    hasStream(cameraId) {
        return this.streams.has(cameraId);
    }

    /**
     * Add client to camera stream
     * @param {number} cameraId - Camera ID (1-4)
     * @param {object} response - HTTP response object
     */
    addClient(cameraId, response) {
        if (!this.streamClients.has(cameraId)) {
            this.streamClients.set(cameraId, []);
        }
        this.streamClients.get(cameraId).push(response);

        // Start stream if not already running
        if (!this.streams.has(cameraId)) {
            this.startStream(cameraId);
        }
    }

    /**
     * Remove client from camera stream
     * @param {number} cameraId - Camera ID (1-4)
     * @param {object} response - HTTP response object
     */
    removeClient(cameraId, response) {
        const clients = this.streamClients.get(cameraId);
        if (clients) {
            const index = clients.indexOf(response);
            if (index > -1) {
                clients.splice(index, 1);
            }

            // Stop stream if no more clients
            if (clients.length === 0 && this.streams.has(cameraId)) {
                console.log(`🛑 No more clients for Camera ${cameraId}, stopping stream`);
                this.stopStream(cameraId);
            }
        }
    }

    /**
     * Get active stream for camera
     * @param {number} cameraId - Camera ID (1-4)
     * @returns {object|null}
     */
    getStream(cameraId) {
        return this.streams.get(cameraId) || null;
    }

    /**
     * Stop all streams
     */
    stopAllStreams() {
        console.log('🛑 Stopping all camera streams');
        for (const cameraId of this.streams.keys()) {
            this.stopStream(cameraId);
        }
    }

    /**
     * Create MJPEG response headers
     * @returns {Object} HTTP headers for MJPEG stream
     */
    getMJPEGHeaders() {
        return {
            'Content-Type': 'multipart/x-mixed-replace; boundary=--BOUNDARY',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
            'Pragma': 'no-cache',
            'Access-Control-Allow-Origin': '*'
        };
    }
}

// Create singleton instance
const mjpegStreamer = new MJPEGStreamer();

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n🔌 Shutting down MJPEG streams...');
    mjpegStreamer.stopAllStreams();
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('\n🔌 Shutting down MJPEG streams...');
    mjpegStreamer.stopAllStreams();
    process.exit(0);
});

module.exports = mjpegStreamer;