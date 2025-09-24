/**
 * TALOS Live View - Camera Grid Management
 * Handles MJPEG streaming, camera status, and 2x2 grid display
 */

const LiveView = {
    cameras: {},
    statusCheckInterval: null,
    retryAttempts: {},
    maxRetries: 3,
    retryDelay: 5000,

    /**
     * Initialize Live View system
     */
    init() {
        console.log('📹 Live View DISABLED for performance optimization');

        // Disable live view to improve PC performance
        // Initialize camera configurations without streaming
        this.initCameras();

        // Skip streaming initialization to save resources
        // this.startAllStreams();
        // this.startStatusMonitoring();
        // this.setupEventHandlers();

        console.log('⚠️ Live View streams disabled - use Patrol page only');
    },

    /**
     * Initialize camera configurations
     */
    initCameras() {
        this.cameras = {
            1: { name: 'Main Entrance', status: 'offline', streamUrl: '/stream/camera1' },
            2: { name: 'Parking Lot', status: 'offline', streamUrl: '/stream/camera2' },
            3: { name: 'Back Exit', status: 'offline', streamUrl: '/stream/camera3' },
            4: { name: 'Office Area', status: 'offline', streamUrl: '/stream/camera4' }
        };

        // Initialize retry attempts
        for (let i = 1; i <= 4; i++) {
            this.retryAttempts[i] = 0;
        }
    },

    /**
     * Start streaming for all cameras
     */
    startAllStreams() {
        console.log('🚀 Starting streams for all cameras');

        for (let cameraId = 1; cameraId <= 4; cameraId++) {
            this.startCameraStream(cameraId);
        }
    },

    /**
     * Start stream for specific camera
     * @param {number} cameraId - Camera ID (1-4)
     */
    startCameraStream(cameraId) {
        const camera = this.cameras[cameraId];
        if (!camera) {
            console.error(`❌ Camera ${cameraId} not found`);
            return;
        }

        console.log(`📡 Starting stream for Camera ${cameraId}: ${camera.name}`);

        // Show loading state
        this.updateCameraState(cameraId, 'loading');

        // Get DOM elements
        const streamImg = document.getElementById(`stream-${cameraId}`);
        const loadingDiv = document.getElementById(`loading-${cameraId}`);
        const placeholderDiv = document.getElementById(`placeholder-${cameraId}`);

        if (!streamImg) {
            console.error(`❌ Stream image element not found for Camera ${cameraId}`);
            return;
        }

        // Setup stream image
        streamImg.src = camera.streamUrl + '?t=' + Date.now(); // Cache busting
        streamImg.style.display = 'none';

        // Handle successful stream load
        streamImg.onload = () => {
            console.log(`✅ Stream loaded for Camera ${cameraId}`);
            this.updateCameraState(cameraId, 'online');
            this.resetRetryAttempts(cameraId);

            // Show stream, hide loading and placeholder
            streamImg.style.display = 'block';
            streamImg.classList.remove('hidden');
            if (loadingDiv) loadingDiv.classList.add('hidden');
            if (placeholderDiv) placeholderDiv.classList.add('hidden');
        };

        // Handle stream error
        streamImg.onerror = () => {
            console.error(`❌ Stream error for Camera ${cameraId}`);
            this.updateCameraState(cameraId, 'offline');

            // Hide stream, show placeholder
            streamImg.style.display = 'none';
            streamImg.classList.add('hidden');
            if (loadingDiv) loadingDiv.classList.add('hidden');
            if (placeholderDiv) placeholderDiv.classList.remove('hidden');

            // Retry logic
            this.scheduleRetry(cameraId);
        };

        // Set timeout for loading state
        setTimeout(() => {
            if (camera.status === 'loading') {
                console.warn(`⏰ Stream timeout for Camera ${cameraId}`);
                streamImg.onerror();
            }
        }, 10000); // 10 second timeout
    },

    /**
     * Update camera state and UI
     * @param {number} cameraId - Camera ID
     * @param {string} status - Camera status (online, offline, loading)
     */
    updateCameraState(cameraId, status) {
        if (!this.cameras[cameraId]) return;

        this.cameras[cameraId].status = status;

        // Update status indicator
        const statusIndicator = document.getElementById(`status-${cameraId}`);
        const statusText = document.getElementById(`status-text-${cameraId}`);

        if (statusIndicator && statusText) {
            statusIndicator.className = 'status-indicator';

            switch (status) {
                case 'online':
                    statusIndicator.classList.add('online');
                    statusText.textContent = 'Online';
                    break;
                case 'loading':
                    statusIndicator.classList.add('offline');
                    statusText.textContent = 'Connecting...';
                    break;
                case 'offline':
                default:
                    statusIndicator.classList.add('offline');
                    statusText.textContent = 'Offline';
                    break;
            }
        }

        // Update global status
        this.updateGlobalStatus();
    },

    /**
     * Update global system status
     */
    updateGlobalStatus() {
        let onlineCount = 0;
        let totalCameras = Object.keys(this.cameras).length;

        for (const camera of Object.values(this.cameras)) {
            if (camera.status === 'online') {
                onlineCount++;
            }
        }

        // Update status bar
        const activeCamerasElement = document.getElementById('active-cameras');
        const activeStreamsElement = document.getElementById('active-streams');
        const systemStatusElement = document.getElementById('system-status');

        if (activeCamerasElement) {
            activeCamerasElement.textContent = `${onlineCount}/${totalCameras}`;
        }

        if (activeStreamsElement) {
            activeStreamsElement.textContent = onlineCount.toString();
        }

        if (systemStatusElement) {
            if (onlineCount > 0) {
                systemStatusElement.textContent = 'Online';
                systemStatusElement.style.color = '#27ae60';
            } else {
                systemStatusElement.textContent = 'No Cameras';
                systemStatusElement.style.color = '#e74c3c';
            }
        }
    },

    /**
     * Schedule retry for failed camera
     * @param {number} cameraId - Camera ID
     */
    scheduleRetry(cameraId) {
        if (!this.retryAttempts[cameraId]) {
            this.retryAttempts[cameraId] = 0;
        }

        this.retryAttempts[cameraId]++;

        if (this.retryAttempts[cameraId] <= this.maxRetries) {
            console.log(`🔄 Scheduling retry ${this.retryAttempts[cameraId]}/${this.maxRetries} for Camera ${cameraId} in ${this.retryDelay/1000}s`);

            setTimeout(() => {
                console.log(`🔄 Retrying Camera ${cameraId} (Attempt ${this.retryAttempts[cameraId]}/${this.maxRetries})`);
                this.startCameraStream(cameraId);
            }, this.retryDelay);
        } else {
            console.error(`❌ Max retries exceeded for Camera ${cameraId}`);
            this.updateCameraState(cameraId, 'offline');
        }
    },

    /**
     * Reset retry attempts for camera
     * @param {number} cameraId - Camera ID
     */
    resetRetryAttempts(cameraId) {
        this.retryAttempts[cameraId] = 0;
    },

    /**
     * Start periodic status monitoring
     */
    startStatusMonitoring() {
        console.log('📊 Starting status monitoring');

        // Check status every 30 seconds
        this.statusCheckInterval = setInterval(() => {
            this.checkCameraStatus();
        }, 30000);

        // Initial status check
        setTimeout(() => {
            this.checkCameraStatus();
        }, 5000);
    },

    /**
     * Check camera status via API
     */
    async checkCameraStatus() {
        try {
            const response = await fetch('/stream/status');
            if (response.ok) {
                const data = await response.json();
                console.log('📊 Status check:', data);

                // Update camera statuses based on API response
                if (data.cameras) {
                    for (const [cameraId, cameraInfo] of Object.entries(data.cameras)) {
                        const id = parseInt(cameraId);
                        if (this.cameras[id] && cameraInfo.status !== this.cameras[id].status) {
                            console.log(`🔄 Camera ${id} status changed: ${this.cameras[id].status} → ${cameraInfo.status}`);

                            // If camera went offline, try to restart stream
                            if (cameraInfo.status === 'offline' && this.cameras[id].status === 'online') {
                                console.log(`🔄 Restarting stream for Camera ${id}`);
                                this.startCameraStream(id);
                            }
                        }
                    }
                }
            }
        } catch (error) {
            console.error('❌ Status check failed:', error);
        }
    },

    /**
     * Setup event handlers
     */
    setupEventHandlers() {
        // Handle page visibility changes
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                console.log('📱 Page hidden - pausing status checks');
                if (this.statusCheckInterval) {
                    clearInterval(this.statusCheckInterval);
                    this.statusCheckInterval = null;
                }
            } else {
                console.log('📱 Page visible - resuming status checks');
                this.startStatusMonitoring();

                // Refresh all streams when page becomes visible
                setTimeout(() => {
                    this.refreshAllStreams();
                }, 1000);
            }
        });

        // Handle camera container clicks for manual refresh
        for (let i = 1; i <= 4; i++) {
            const container = document.querySelector(`[data-camera="${i}"]`);
            if (container) {
                container.addEventListener('dblclick', () => {
                    console.log(`🔄 Manual refresh requested for Camera ${i}`);
                    this.refreshCameraStream(i);
                });
            }
        }

        console.log('✅ Event handlers setup complete');
    },

    /**
     * Refresh specific camera stream
     * @param {number} cameraId - Camera ID
     */
    refreshCameraStream(cameraId) {
        console.log(`🔄 Refreshing Camera ${cameraId} stream`);
        this.resetRetryAttempts(cameraId);
        this.startCameraStream(cameraId);
    },

    /**
     * Refresh all camera streams
     */
    refreshAllStreams() {
        console.log('🔄 Refreshing all camera streams');
        for (let i = 1; i <= 4; i++) {
            this.refreshCameraStream(i);
        }
    },

    /**
     * Stop all streams and monitoring
     */
    destroy() {
        console.log('🛑 Destroying Live View');

        // Clear status monitoring
        if (this.statusCheckInterval) {
            clearInterval(this.statusCheckInterval);
            this.statusCheckInterval = null;
        }

        // Clear all retry timers
        for (let i = 1; i <= 4; i++) {
            this.resetRetryAttempts(i);
        }

        console.log('✅ Live View destroyed');
    }
};

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = LiveView;
}

// Global error handling for streams
window.addEventListener('error', function(e) {
    if (e.target && e.target.tagName === 'IMG' && e.target.id.startsWith('stream-')) {
        const cameraId = parseInt(e.target.id.split('-')[1]);
        console.error(`❌ Image error for Camera ${cameraId}:`, e);

        if (LiveView && LiveView.cameras[cameraId]) {
            LiveView.updateCameraState(cameraId, 'offline');
        }
    }
}, true);