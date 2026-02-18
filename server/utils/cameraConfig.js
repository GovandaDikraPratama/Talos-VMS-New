/**
 * Camera Configuration Loader
 * NEW: Reads camera configuration from locations.json (database) as primary source
 * Falls back to environment variables (.env file) if locations.json unavailable
 * This allows dynamic camera configuration changes via UI without restart
 */

const path = require('path');
const fs = require('fs');

// Cache for camera configuration
let cachedCameras = null;
let lastLoadTime = null;

/**
 * Get camera configuration from locations.json (primary source)
 * @param {boolean} forceReload - Force reload from disk
 * @returns {Object} Camera configuration object
 */
function loadCamerasFromDatabase(forceReload = false) {
    // Use cache if available and not forcing reload
    if (cachedCameras && !forceReload && lastLoadTime && (Date.now() - lastLoadTime < 5000)) {
        return cachedCameras;
    }

    try {
        const locationsPath = path.join(__dirname, '../data/locations.json');

        // Check if file exists
        if (!fs.existsSync(locationsPath)) {
            console.warn('⚠️  locations.json not found, falling back to .env configuration');
            return null;
        }

        // Read and parse locations.json
        const locationsData = fs.readFileSync(locationsPath, 'utf8');
        const locations = JSON.parse(locationsData);

        // Filter and transform camera locations
        const cameras = {};
        locations
            .filter(loc => loc.type === 'camera' && loc.enabled && loc.cameraNumber)
            .sort((a, b) => a.cameraNumber - b.cameraNumber)
            .forEach(loc => {
                cameras[loc.cameraNumber] = {
                    id: loc.cameraNumber,
                    locationId: loc.id,
                    name: loc.name,
                    rtspUrl: loc.rtspUrl,
                    httpUrl: loc.httpUrl,
                    channel: loc.channel,
                    status: 'offline' // Default status
                };
            });

        // Cache the result
        cachedCameras = cameras;
        lastLoadTime = Date.now();

        return cameras;
    } catch (error) {
        console.error('❌ Error loading cameras from locations.json:', error.message);
        return null;
    }
}

/**
 * Load camera configuration from environment variables (fallback)
 * @returns {Object} Camera configuration object
 */
function loadCamerasFromEnv() {
    const config = process.env;
    const cameras = {};

    // Build camera objects for cameras 1-4
    for (let i = 1; i <= 4; i++) {
        const nameKey = `CAMERA_${i}_NAME`;
        const rtspKey = `CAMERA_${i}_RTSP`;
        const httpKey = `CAMERA_${i}_HTTP`;

        if (config[nameKey] && config[rtspKey] && config[httpKey]) {
            cameras[i] = {
                id: i,
                name: config[nameKey],
                rtspUrl: config[rtspKey],
                httpUrl: config[httpKey],
                status: 'offline' // Default status
            };
        }
    }

    return cameras;
}

/**
 * Build structured camera object from config
 * Tries locations.json first, falls back to .env
 * @param {boolean} forceReload - Force reload from disk
 * @returns {Object} Cameras object with ID as key
 */
function getCameras(forceReload = false) {
    // Try loading from database first
    let cameras = loadCamerasFromDatabase(forceReload);

    // Fallback to environment variables if database load failed
    if (!cameras || Object.keys(cameras).length === 0) {
        console.log('📹 Loading cameras from .env (fallback)');
        cameras = loadCamerasFromEnv();
    } else {
        console.log('📹 Loading cameras from locations.json (database)');
    }

    // Validate at least one camera is configured
    if (Object.keys(cameras).length === 0) {
        throw new Error('No cameras configured in locations.json or .env file');
    }

    console.log(`📹 Loaded ${Object.keys(cameras).length} camera(s) from configuration`);

    return cameras;
}

/**
 * Get single camera configuration
 * @param {number} cameraId - Camera ID (1-4)
 * @param {boolean} forceReload - Force reload from disk
 * @returns {Object|null} Camera configuration or null if not found
 */
function getCamera(cameraId, forceReload = false) {
    const cameras = getCameras(forceReload);
    return cameras[cameraId] || null;
}

/**
 * Get all camera IDs
 * @param {boolean} forceReload - Force reload from disk
 * @returns {Array<number>} Array of camera IDs
 */
function getCameraIds(forceReload = false) {
    const cameras = getCameras(forceReload);
    return Object.keys(cameras).map(id => parseInt(id));
}

/**
 * Reload camera configuration from disk (clears cache)
 * This allows dynamic updates without server restart
 * @returns {Object} Reloaded camera configuration
 */
function reloadCameras() {
    console.log('🔄 Reloading camera configuration from disk...');
    cachedCameras = null;
    lastLoadTime = null;
    return getCameras(true);
}

/**
 * Validate camera configuration
 * Checks if all required camera URLs are present and valid
 * @returns {Object} Validation result with isValid flag and errors array
 */
function validateCameraConfig() {
    const errors = [];

    try {
        const cameras = getCameras();
        const cameraIds = Object.keys(cameras);

        if (cameraIds.length === 0) {
            errors.push('No cameras configured');
            return { isValid: false, errors };
        }

        cameraIds.forEach(id => {
            const camera = cameras[id];

            // Validate RTSP URL format
            if (!camera.rtspUrl || !camera.rtspUrl.startsWith('rtsp://')) {
                errors.push(`Camera ${id}: Invalid RTSP URL format`);
            }

            // Validate HTTP URL format
            if (!camera.httpUrl || !camera.httpUrl.startsWith('http://')) {
                errors.push(`Camera ${id}: Invalid HTTP URL format`);
            }

            // Validate name
            if (!camera.name || camera.name.trim() === '') {
                errors.push(`Camera ${id}: Missing camera name`);
            }
        });

        return {
            isValid: errors.length === 0,
            errors,
            cameraCount: cameraIds.length
        };

    } catch (error) {
        errors.push(`Configuration error: ${error.message}`);
        return { isValid: false, errors };
    }
}

module.exports = {
    getCameras,
    getCamera,
    getCameraIds,
    reloadCameras,
    validateCameraConfig
};
