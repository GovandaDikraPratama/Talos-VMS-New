# Multi-Camera MJPEG Streaming Development Guide

## 🎯 What You'll Learn

By the end of this tutorial, you'll understand how to build a multi-camera MJPEG streaming system that displays multiple live camera feeds simultaneously in a web browser. Think of it like creating a security monitoring dashboard with multiple camera views!

## 📚 What is Multi-Camera MJPEG?

**Multi-Camera MJPEG** extends the single-camera MJPEG concept to handle multiple camera streams simultaneously in a grid layout.

### Real-World Analogy
Imagine you're a security guard monitoring a building with multiple cameras. Instead of switching between different screens, you want to see all camera feeds at once in a grid layout. That's exactly what multi-camera MJPEG does:
- Each camera runs its own MJPEG stream
- Browser displays all feeds in a responsive grid
- Each camera operates independently
- Result: comprehensive monitoring dashboard!

### Why Use Multi-Camera MJPEG?
- ✅ **Comprehensive Monitoring**: See all locations simultaneously
- ✅ **Independent Streams**: Each camera can have different settings
- ✅ **Fault Tolerance**: One camera failure doesn't affect others
- ✅ **Scalable Layout**: Easily add/remove cameras from grid
- ✅ **Resource Efficient**: On-demand FFmpeg processes per camera

### Multi-Camera vs Single Camera
| Feature | Single Camera | Multi-Camera |
|---------|---------------|--------------|
| Complexity | Simple | Medium |
| Resource Usage | Low | Medium-High |
| Monitoring Scope | Limited | Comprehensive |
| Fault Tolerance | Single Point | Distributed |
| Layout Flexibility | None | Grid-based |

## 🏗️ System Architecture

```
[Camera 1] → [FFmpeg 1] → [JPEG Parser 1] → [HTTP Server] → [Browser Grid]
[Camera 2] → [FFmpeg 2] → [JPEG Parser 2] →       ↑              ↑
[Camera 3] → [FFmpeg 3] → [JPEG Parser 3] →       ↑              ↑
[Camera 4] → [FFmpeg 4] → [JPEG Parser 4] →       ↑              ↑
```

**Multi-camera flow:**
1. **Each Camera** streams via individual RTSP URLs
2. **Individual FFmpeg Processes** handle each camera independently
3. **Separate Frame Parsers** extract JPEG frames per camera
4. **Single HTTP Server** serves all streams at different endpoints
5. **Grid Layout** displays all cameras in a responsive layout

## 🛠️ Prerequisites

### Software Requirements
```bash
# Install Node.js (v14 or higher)
https://nodejs.org/

# Install FFmpeg
# On Mac:
brew install ffmpeg

# On Ubuntu:
sudo apt update
sudo apt install ffmpeg

# On Windows:
# Download from https://ffmpeg.org/download.html
```

### Knowledge Prerequisites
- Understanding of single-camera MJPEG streaming
- Basic knowledge of CSS Grid layout
- Understanding of concurrent process management
- Basic knowledge of HTTP routing

## 📁 Project Structure

```
rtsp-multi-mjpeg-streaming/
├── mjpeg_multi.js          # Main multi-camera server
├── mjpeg_multi.html        # Multi-camera grid viewer
├── .env                    # Configuration file
└── package.json            # Dependencies
```

## 🚀 Step-by-Step Implementation

### Step 1: Project Setup

```bash
# Create project directory
mkdir rtsp-multi-mjpeg-streaming
cd rtsp-multi-mjpeg-streaming

# Initialize Node.js project
npm init -y

# Install dependencies
npm install dotenv
```

### Step 2: Camera Configuration

Create camera configuration object:
```javascript
const cameras = {
    camera1: {
        name: 'Main Entrance',
        rtspUrl: 'rtsp://admin:cctv1234!@192.168.12.120:554/Streaming/Channels/101',
        location: 'Front entrance lobby area'
    },
    camera2: {
        name: 'Parking Lot',
        rtspUrl: 'rtsp://admin:cctv1234!@192.168.12.120:554/Streaming/Channels/201',
        location: 'Main parking area and vehicle access'
    },
    camera3: {
        name: 'Back Exit',
        rtspUrl: 'rtsp://admin:cctv1234!@192.168.12.120:554/Streaming/Channels/301',
        location: 'Rear emergency exit and service area'
    },
    camera4: {
        name: 'Office Area',
        rtspUrl: 'rtsp://admin:cctv1234!@192.168.12.120:554/Streaming/Channels/401',
        location: 'Main office floor and reception'
    }
};
```

**🤔 Why this structure?**
- **Centralized Configuration**: All camera settings in one place
- **Metadata Support**: Name and location for UI display
- **Easy Expansion**: Add new cameras by extending the object
- **Type Safety**: Consistent structure for all cameras

### Step 3: Multi-Camera Process Management

```javascript
// Store FFmpeg processes and clients for each camera
let ffmpegProcesses = {};
let streamClients = {};

function startFFmpeg(cameraId) {
    const camera = cameras[cameraId];
    const frameParser = new JPEGFrameParser();

    ffmpegProcesses[cameraId] = spawn('ffmpeg', [
        '-fflags', '+genpts',
        '-rtsp_transport', 'tcp',
        '-i', camera.rtspUrl,
        '-c:v', 'mjpeg',
        '-pix_fmt', 'yuvj420p',
        '-q:v', '8',                    // Lower quality for multi-camera
        '-r', '8',                      // Lower frame rate for multi-camera
        '-an',
        '-f', 'mjpeg',
        '-'
    ]);

    // Handle frame data
    ffmpegProcesses[cameraId].stdout.on('data', (data) => {
        const frames = frameParser.addData(data);
        frames.forEach((frame) => {
            if (streamClients[cameraId]) {
                streamClients[cameraId].forEach((client, index) => {
                    try {
                        client.write(`--frame\r\nContent-Type: image/jpeg\r\nContent-Length: ${frame.length}\r\n\r\n`);
                        client.write(frame);
                        client.write('\r\n');
                    } catch (err) {
                        streamClients[cameraId].splice(index, 1);
                    }
                });
            }
        });
    });

    // Auto-restart on close
    ffmpegProcesses[cameraId].on('close', () => {
        delete ffmpegProcesses[cameraId];
        if (streamClients[cameraId] && streamClients[cameraId].length > 0) {
            setTimeout(() => startFFmpeg(cameraId), 3000);
        }
    });
}
```

**🔍 Key Multi-Camera Concepts:**

1. **Process Isolation**: Each camera gets its own FFmpeg process
2. **Resource Management**: Lower quality/FPS to handle multiple streams
3. **Independent Restart**: Camera failures don't affect other cameras
4. **On-Demand Start**: FFmpeg only starts when clients connect

### Step 4: HTTP Server with Camera Routing

```javascript
const server = http.createServer((req, res) => {
    if (req.url === '/') {
        // Serve multi-camera HTML page
        fs.readFile(path.join(__dirname, 'mjpeg_multi.html'), (err, data) => {
            if (err) {
                res.writeHead(404);
                res.end('mjpeg_multi.html not found');
                return;
            }
            res.writeHead(200, { 'Content-Type': 'text/html' });
            res.end(data);
        });
    }
    else if (req.url.startsWith('/stream/')) {
        // Extract camera ID from URL: /stream/camera1
        const cameraId = req.url.split('/')[2].split('?')[0];

        if (!cameras[cameraId]) {
            res.writeHead(404);
            res.end('Camera not found');
            return;
        }

        // Set up MJPEG stream headers
        res.writeHead(200, {
            'Content-Type': 'multipart/x-mixed-replace; boundary=frame',
            'Cache-Control': 'no-cache',
            'Connection': 'close',
            'Pragma': 'no-cache'
        });

        // Initialize client list for this camera
        if (!streamClients[cameraId]) {
            streamClients[cameraId] = [];
        }

        streamClients[cameraId].push(res);

        // Start FFmpeg for this camera if not running
        if (!ffmpegProcesses[cameraId]) {
            startFFmpeg(cameraId);
        }

        // Handle client disconnect
        req.on('close', () => {
            const index = streamClients[cameraId].indexOf(res);
            if (index > -1) streamClients[cameraId].splice(index, 1);
        });
    }
    else {
        res.writeHead(404);
        res.end('Not found');
    }
});
```

**🤔 What's happening here?**
1. **Dynamic Routing**: Each camera gets its own endpoint (/stream/camera1, etc.)
2. **Lazy Loading**: FFmpeg processes start only when needed
3. **Client Management**: Each camera maintains its own client list
4. **Resource Cleanup**: Clients are removed when they disconnect

### Step 5: Multi-Camera Grid Layout

```html
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Multi Camera RTSP Stream</title>
    <style>
        body {
            margin: 0;
            background: #000;
            font-family: Arial, sans-serif;
        }
        .camera-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            grid-template-rows: 1fr 1fr;
            height: 100vh;
            gap: 2px;
        }
        .camera-container {
            position: relative;
            background: #222;
        }
        .camera-image {
            width: 100%;
            height: 100%;
            object-fit: contain;
        }
        .camera-label {
            position: absolute;
            top: 10px;
            left: 10px;
            background: rgba(0,0,0,0.7);
            color: white;
            padding: 5px 10px;
            border-radius: 3px;
            font-size: 12px;
        }
        .camera-location {
            position: absolute;
            bottom: 10px;
            left: 10px;
            background: rgba(0,0,0,0.7);
            color: #ccc;
            padding: 3px 8px;
            border-radius: 3px;
            font-size: 10px;
        }
        .offline {
            filter: grayscale(100%);
        }
    </style>
</head>
<body>
    <div class="camera-grid">
        <div class="camera-container">
            <img id="camera1" class="camera-image" alt="Main Entrance" />
            <div class="camera-label">Main Entrance</div>
            <div class="camera-location">Front entrance lobby area</div>
        </div>
        <div class="camera-container">
            <img id="camera2" class="camera-image" alt="Parking Lot" />
            <div class="camera-label">Parking Lot</div>
            <div class="camera-location">Main parking area and vehicle access</div>
        </div>
        <div class="camera-container">
            <img id="camera3" class="camera-image" alt="Back Exit" />
            <div class="camera-label">Back Exit</div>
            <div class="camera-location">Rear emergency exit and service area</div>
        </div>
        <div class="camera-container">
            <img id="camera4" class="camera-image" alt="Office Area" />
            <div class="camera-label">Office Area</div>
            <div class="camera-location">Main office floor and reception</div>
        </div>
    </div>
</body>
</html>
```

**🎨 CSS Grid Explained:**
- **Grid Layout**: 2x2 grid that fills the viewport
- **Responsive Design**: Automatically adjusts to screen size
- **Overlay Labels**: Camera names and locations overlay the video
- **Visual Feedback**: Grayscale filter for offline cameras

### Step 6: JavaScript Client Management

```javascript
<script>
    const cameras = ['camera1', 'camera2', 'camera3', 'camera4'];
    let streamStates = {};

    function startCamera(cameraId) {
        const img = document.getElementById(cameraId);
        if (streamStates[cameraId]) return;

        streamStates[cameraId] = true;
        img.src = `/stream/${cameraId}?t=` + Date.now();
        img.classList.remove('offline');

        img.onerror = () => {
            img.classList.add('offline');
            if (streamStates[cameraId]) {
                setTimeout(() => startCamera(cameraId), 5000);
            }
        };
    }

    function startAllCameras() {
        cameras.forEach((cameraId, index) => {
            // Stagger camera starts to reduce initial load
            setTimeout(() => startCamera(cameraId), index * 1000);
        });
    }

    window.onload = () => setTimeout(startAllCameras, 1000);
</script>
```

**🤔 Why stagger camera starts?**
1. **Reduced Server Load**: Prevents simultaneous FFmpeg startup spikes
2. **Better User Experience**: Progressive loading instead of all-at-once
3. **Network Optimization**: Spreads initial bandwidth usage
4. **Error Isolation**: Easier to identify which camera failed to start

## 🔧 Advanced Multi-Camera Features

### Dynamic Camera Addition

```javascript
// Add camera at runtime
function addCamera(cameraId, config) {
    cameras[cameraId] = config;

    // Update HTML grid dynamically
    const grid = document.querySelector('.camera-grid');
    const container = document.createElement('div');
    container.className = 'camera-container';
    container.innerHTML = `
        <img id="${cameraId}" class="camera-image" alt="${config.name}" />
        <div class="camera-label">${config.name}</div>
        <div class="camera-location">${config.location}</div>
    `;
    grid.appendChild(container);

    // Start the new camera
    startCamera(cameraId);
}

// Remove camera
function removeCamera(cameraId) {
    // Stop FFmpeg process
    if (ffmpegProcesses[cameraId]) {
        ffmpegProcesses[cameraId].kill();
        delete ffmpegProcesses[cameraId];
    }

    // Clean up client connections
    if (streamClients[cameraId]) {
        streamClients[cameraId].forEach(client => {
            try { client.end(); } catch(e) {}
        });
        delete streamClients[cameraId];
    }

    // Remove from config
    delete cameras[cameraId];

    // Remove from HTML
    const element = document.getElementById(cameraId);
    if (element) element.parentElement.remove();
}
```

### Adaptive Quality Based on Camera Count

```javascript
function getQualitySettings(cameraCount) {
    if (cameraCount <= 2) {
        return { quality: '5', fps: '15' };      // High quality for few cameras
    } else if (cameraCount <= 4) {
        return { quality: '8', fps: '10' };      // Medium quality for standard grid
    } else {
        return { quality: '12', fps: '5' };      // Low quality for many cameras
    }
}

function updateCameraSettings() {
    const activeCameras = Object.keys(ffmpegProcesses).length;
    const settings = getQualitySettings(activeCameras);

    // Restart all cameras with new settings
    Object.keys(ffmpegProcesses).forEach(cameraId => {
        if (streamClients[cameraId] && streamClients[cameraId].length > 0) {
            ffmpegProcesses[cameraId].kill();
            setTimeout(() => startFFmpegWithSettings(cameraId, settings), 1000);
        }
    });
}
```

### Camera Health Monitoring

```javascript
// Monitor camera health
const cameraHealth = {};

function monitorCameraHealth() {
    setInterval(() => {
        Object.keys(cameras).forEach(cameraId => {
            const isRunning = !!ffmpegProcesses[cameraId];
            const clientCount = streamClients[cameraId] ? streamClients[cameraId].length : 0;

            if (!cameraHealth[cameraId]) {
                cameraHealth[cameraId] = {
                    lastSeen: Date.now(),
                    restartCount: 0,
                    frameCount: 0
                };
            }

            const health = cameraHealth[cameraId];

            if (isRunning) {
                health.lastSeen = Date.now();
            } else if (clientCount > 0 && Date.now() - health.lastSeen > 10000) {
                // Camera should be running but isn't
                health.restartCount++;
                console.log(`Restarting unhealthy camera: ${cameraId} (restart #${health.restartCount})`);
                startFFmpeg(cameraId);
            }
        });
    }, 5000);
}

// Start health monitoring
monitorCameraHealth();
```

### Grid Layout Adaptation

```css
/* Responsive grid for different camera counts */
.camera-grid {
    display: grid;
    height: 100vh;
    gap: 2px;
}

/* 1 camera - full screen */
.camera-grid.single {
    grid-template-columns: 1fr;
    grid-template-rows: 1fr;
}

/* 2 cameras - side by side */
.camera-grid.dual {
    grid-template-columns: 1fr 1fr;
    grid-template-rows: 1fr;
}

/* 3 cameras - 2 top, 1 bottom */
.camera-grid.triple {
    grid-template-columns: 1fr 1fr;
    grid-template-rows: 1fr 1fr;
}

.camera-grid.triple .camera-container:last-child {
    grid-column: 1 / -1;
}

/* 4 cameras - 2x2 grid */
.camera-grid.quad {
    grid-template-columns: 1fr 1fr;
    grid-template-rows: 1fr 1fr;
}

/* 6 cameras - 3x2 grid */
.camera-grid.six {
    grid-template-columns: 1fr 1fr 1fr;
    grid-template-rows: 1fr 1fr;
}

/* 9 cameras - 3x3 grid */
.camera-grid.nine {
    grid-template-columns: 1fr 1fr 1fr;
    grid-template-rows: 1fr 1fr 1fr;
}
```

## 🐛 Multi-Camera Troubleshooting

### Problem: High CPU usage with multiple cameras
**Symptoms:** Server becomes slow, high CPU usage

**Causes:**
- Too many concurrent FFmpeg processes
- High quality settings for multiple streams
- Inefficient frame parsing

**Solutions:**
```javascript
// Limit concurrent cameras
const MAX_CONCURRENT_CAMERAS = 6;

if (Object.keys(ffmpegProcesses).length >= MAX_CONCURRENT_CAMERAS) {
    res.status(503).send('Maximum camera limit reached');
    return;
}

// Use lower quality settings for multiple cameras
const settings = getQualitySettings(Object.keys(ffmpegProcesses).length);
```

### Problem: Memory leaks with long-running streams
**Symptoms:** Memory usage increases over time

**Solutions:**
```javascript
// Implement frame buffer limits per camera
class JPEGFrameParser {
    constructor() {
        this.buffer = Buffer.alloc(0);
        this.maxBufferSize = 512 * 1024; // 512KB per camera
        this.frameCount = 0;
        this.lastCleanup = Date.now();
    }

    addData(chunk) {
        // Periodic cleanup
        if (Date.now() - this.lastCleanup > 60000) {
            this.buffer = Buffer.alloc(0);
            this.lastCleanup = Date.now();
        }

        // Rest of method...
    }
}
```

### Problem: Uneven camera loading
**Symptoms:** Some cameras load faster than others

**Solutions:**
```javascript
// Implement camera priority system
const CAMERA_PRIORITY = {
    camera1: 1,  // Main entrance (highest priority)
    camera2: 2,  // Parking lot
    camera3: 3,  // Back exit
    camera4: 4   // Office area (lowest priority)
};

function startCamerasInPriority() {
    const sortedCameras = Object.keys(cameras).sort((a, b) =>
        CAMERA_PRIORITY[a] - CAMERA_PRIORITY[b]
    );

    sortedCameras.forEach((cameraId, index) => {
        setTimeout(() => startCamera(cameraId), index * 500);
    });
}
```

## 📊 Multi-Camera Performance Monitoring

### Resource Usage Monitoring

```javascript
function logResourceUsage() {
    setInterval(() => {
        const usage = process.memoryUsage();
        const activeCameras = Object.keys(ffmpegProcesses).length;
        const totalClients = Object.values(streamClients)
            .reduce((sum, clients) => sum + clients.length, 0);

        console.log({
            memory: `${Math.round(usage.rss / 1024 / 1024)}MB`,
            activeCameras,
            totalClients,
            averageClientsPerCamera: totalClients / Math.max(activeCameras, 1)
        });
    }, 30000);
}
```

### Camera Performance Metrics

```javascript
const cameraMetrics = {};

function trackCameraMetrics(cameraId, frameSize) {
    if (!cameraMetrics[cameraId]) {
        cameraMetrics[cameraId] = {
            frameCount: 0,
            totalBytes: 0,
            startTime: Date.now(),
            lastFrameTime: Date.now()
        };
    }

    const metrics = cameraMetrics[cameraId];
    metrics.frameCount++;
    metrics.totalBytes += frameSize;
    metrics.lastFrameTime = Date.now();

    // Calculate FPS every 10 seconds
    if (metrics.frameCount % 100 === 0) {
        const duration = (Date.now() - metrics.startTime) / 1000;
        const fps = metrics.frameCount / duration;
        const avgFrameSize = metrics.totalBytes / metrics.frameCount;

        console.log(`${cameraId}: ${fps.toFixed(1)} FPS, ${Math.round(avgFrameSize / 1024)}KB avg frame`);
    }
}
```

## 🚀 Production Multi-Camera Setup

### Load Balancing

```javascript
// Distribute cameras across multiple server instances
const CAMERA_DISTRIBUTION = {
    server1: ['camera1', 'camera2'],
    server2: ['camera3', 'camera4'],
    server3: ['camera5', 'camera6']
};

// Nginx configuration for load balancing:
/*
upstream camera_servers {
    server localhost:3003;
    server localhost:3004;
    server localhost:3005;
}

location /stream/ {
    proxy_pass http://camera_servers;
    proxy_http_version 1.1;
    proxy_set_header Connection "";
}
*/
```

### Docker Deployment

```dockerfile
# Dockerfile for multi-camera setup
FROM node:16-alpine

RUN apk add --no-cache ffmpeg

WORKDIR /app
COPY package*.json ./
RUN npm install

COPY . .

EXPOSE 3003

CMD ["node", "mjpeg_multi.js"]
```

```yaml
# docker-compose.yml
version: '3.8'
services:
  camera-server1:
    build: .
    ports:
      - "3003:3003"
    environment:
      - MJPEG_MULTI_PORT=3003
      - CAMERA_GROUP=1
    volumes:
      - ./logs:/app/logs

  camera-server2:
    build: .
    ports:
      - "3004:3003"
    environment:
      - MJPEG_MULTI_PORT=3003
      - CAMERA_GROUP=2
    volumes:
      - ./logs:/app/logs
```

## 🎓 Learning Outcomes

### What You've Mastered
1. **Multi-Stream Management**: Handling multiple concurrent MJPEG streams
2. **Process Orchestration**: Managing multiple FFmpeg processes efficiently
3. **Resource Optimization**: Balancing quality vs performance for multiple cameras
4. **Grid Layout Design**: Creating responsive multi-camera interfaces
5. **Error Isolation**: Ensuring individual camera failures don't affect the system

### Scaling Considerations

**Choose Single Camera when:**
- Monitoring single location
- Simple implementation needed
- Low resource usage required

**Choose Multi-Camera when:**
- Comprehensive monitoring needed
- Multiple locations to cover
- Dashboard-style interface desired
- Fault tolerance important

## 📚 Resources

- [CSS Grid Layout Guide](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_Grid_Layout)
- [Node.js Child Process Management](https://nodejs.org/api/child_process.html)
- [FFmpeg Optimization for Multiple Streams](https://ffmpeg.org/ffmpeg.html#Stream-selection)
- [Web Performance for Multiple Videos](https://web.dev/video-performance/)

---

**Congratulations!** 🎉 You now understand how to build a complete multi-camera MJPEG streaming system. This knowledge is perfect for security monitoring dashboards, IoT camera arrays, and any application requiring simultaneous multi-stream video monitoring!