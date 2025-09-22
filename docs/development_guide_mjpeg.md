# MJPEG Streaming Development Guide

## 🎯 What You'll Learn

By the end of this tutorial, you'll understand how to build a real-time MJPEG streaming system that displays live camera feeds in web browsers. Think of it like creating a simple security camera viewer that works instantly in any browser!

## 📚 What is MJPEG?

**MJPEG (Motion JPEG)** is like a flipbook of individual JPEG images played rapidly to create video.

### Real-World Analogy
Imagine you're taking photos with your phone very quickly (10-30 per second) and then showing them one after another really fast. That's essentially what MJPEG does:
- Each frame is a complete JPEG image
- Images are sent continuously over HTTP
- Browser displays them as fast as they arrive
- Result: live video stream!

### Why Use MJPEG?
- ✅ **Ultra-Low Latency**: Almost real-time (< 1 second delay)
- ✅ **Simple Implementation**: Easy to understand and code
- ✅ **Universal Support**: Works in all browsers without plugins
- ✅ **Frame Independence**: Each frame stands alone (no corruption cascading)
- ✅ **Easy Debugging**: You can save individual frames as regular JPEG files

### MJPEG vs Other Formats
| Feature | MJPEG | HLS | WebRTC |
|---------|-------|-----|--------|
| Latency | ~500ms | ~10-30s | ~100ms |
| Bandwidth | High | Medium | Low |
| Browser Support | 100% | 95% | 90% |
| Complexity | Simple | Medium | Complex |
| Quality | Good | Excellent | Good |

## 🏗️ System Architecture

```
[RTSP Camera] → [FFmpeg] → [JPEG Frames] → [HTTP Server] → [Browser]
     📹           🔧         🖼️ images       🌐             👀
```

**Step-by-step flow:**
1. **Camera** streams video via RTSP protocol
2. **FFmpeg** converts RTSP to individual JPEG frames
3. **Frame Parser** extracts complete JPEG images from FFmpeg output
4. **HTTP Server** sends frames to browser using multipart response
5. **Browser** displays frames continuously as an image stream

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
- Basic JavaScript understanding
- Basic Node.js concepts (require, http module, Buffer)
- Understanding of HTML img element
- Basic knowledge of HTTP headers

## 📁 Project Structure

```
rtsp-mjpeg-streaming/
├── mjpeg.js            # Main server file
├── mjpeg.html          # Web viewer interface
├── .env                # Configuration file
└── package.json        # Dependencies
```

## 🚀 Step-by-Step Implementation

### Step 1: Project Setup

```bash
# Create project directory
mkdir rtsp-mjpeg-streaming
cd rtsp-mjpeg-streaming

# Initialize Node.js project
npm init -y

# Install dependencies
npm install dotenv
```

### Step 2: Environment Configuration

Create `.env` file:
```env
# Camera settings
RTSP_URL=rtsp://192.168.1.100:554/stream
MJPEG_PORT=3000

# Optional: Authentication if your camera requires it
# RTSP_URL=rtsp://username:password@192.168.1.100:554/stream
```

### Step 3: Understanding JPEG Frame Structure

Before diving into code, let's understand how JPEG images work:

```
JPEG Structure:
[SOI Marker] [Headers] [Image Data] [EOI Marker]
   0xFFD8      ...        ...        0xFFD9

SOI = Start of Image
EOI = End of Image
```

**Why this matters:**
- We need to find complete JPEG frames in the stream
- FFmpeg outputs continuous data, not individual files
- We must detect where one image ends and another begins

### Step 4: Building the JPEG Frame Parser

```javascript
class JPEGFrameParser {
  constructor() {
    this.buffer = Buffer.alloc(0);  // Store incoming data
  }

  addData(chunk) {
    // Add new data to our buffer
    this.buffer = Buffer.concat([this.buffer, chunk]);
    const frames = [];

    while (true) {
      // Look for JPEG start marker (0xFFD8)
      const startIndex = this.buffer.indexOf(Buffer.from([0xFF, 0xD8]));
      if (startIndex === -1) break;  // No start found

      // Look for JPEG end marker (0xFFD9) after the start
      const endIndex = this.buffer.indexOf(Buffer.from([0xFF, 0xD9]), startIndex + 2);
      if (endIndex === -1) break;  // Incomplete frame

      // Extract complete JPEG frame
      frames.push(this.buffer.slice(startIndex, endIndex + 2));

      // Remove processed data from buffer
      this.buffer = this.buffer.slice(endIndex + 2);
    }

    return frames;  // Return array of complete JPEG frames
  }
}
```

**🤔 What's happening here?**
1. **Buffer Management**: We accumulate incoming data because FFmpeg might send partial frames
2. **Marker Detection**: We look for JPEG start (FFD8) and end (FFD9) markers
3. **Frame Extraction**: When we find a complete frame, we extract it
4. **Buffer Cleanup**: We remove processed data to prevent memory leaks

### Step 5: Understanding Multipart HTTP Response

MJPEG uses a special HTTP response format called "multipart":

```http
HTTP/1.1 200 OK
Content-Type: multipart/x-mixed-replace; boundary=frame
Cache-Control: no-cache

--frame
Content-Type: image/jpeg
Content-Length: 15420

[JPEG DATA FOR FRAME 1]
--frame
Content-Type: image/jpeg
Content-Length: 15890

[JPEG DATA FOR FRAME 2]
--frame
...
```

**Key concepts:**
- **Boundary**: Separates each frame (`--frame`)
- **Content-Length**: Tells browser how many bytes to expect
- **No-cache**: Prevents browser from caching frames

### Step 6: Building the HTTP Server

```javascript
const server = http.createServer((req, res) => {
  if (req.url === '/') {
    // Serve the HTML page
    fs.readFile(path.join(__dirname, 'mjpeg.html'), (err, data) => {
      if (err) {
        res.writeHead(404);
        res.end('mjpeg.html not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(data);
    });
  }
  else if (req.url.startsWith('/stream')) {
    // Start MJPEG stream
    res.writeHead(200, {
      'Content-Type': 'multipart/x-mixed-replace; boundary=frame',
      'Cache-Control': 'no-cache',
      'Connection': 'close',
      'Pragma': 'no-cache'
    });

    // Add this client to our streaming list
    streamClients.push(res);

    // Remove client when they disconnect
    req.on('close', () => {
      const index = streamClients.indexOf(res);
      if (index > -1) streamClients.splice(index, 1);
    });
  }
  else {
    res.writeHead(404);
    res.end('Not found');
  }
});
```

### Step 7: FFmpeg Integration

```javascript
function startFFmpeg() {
  ffmpegProcess = spawn('ffmpeg', [
    '-fflags', '+genpts',        // Generate presentation timestamps
    '-rtsp_transport', 'tcp',    // Use TCP for reliability
    '-i', RTSP_URL,              // Input: your camera

    // Video processing
    '-c:v', 'mjpeg',             // Output codec: MJPEG
    '-pix_fmt', 'yuvj420p',      // Pixel format for JPEG
    '-q:v', '5',                 // Quality (1-31, lower = better)
    '-r', '10',                  // Frame rate: 10 FPS
    '-an',                       // No audio

    // Output format
    '-f', 'mjpeg',               // Format: MJPEG stream
    '-'                          // Output to stdout (pipe)
  ]);

  // Handle FFmpeg output (raw JPEG frames)
  ffmpegProcess.stdout.on('data', (data) => {
    // Parse complete JPEG frames from the raw data
    const frames = frameParser.addData(data);

    // Send each frame to all connected clients
    frames.forEach((frame) => {
      streamClients.forEach((client, index) => {
        try {
          // Send multipart boundary and headers
          client.write(`--frame\r\nContent-Type: image/jpeg\r\nContent-Length: ${frame.length}\r\n\r\n`);
          // Send actual JPEG data
          client.write(frame);
          client.write('\r\n');
        } catch (err) {
          // Remove disconnected clients
          streamClients.splice(index, 1);
        }
      });
    });
  });

  // Auto-restart if FFmpeg crashes
  ffmpegProcess.on('close', () => {
    setTimeout(startFFmpeg, 3000);
  });
}
```

**🔍 FFmpeg Parameters Explained:**

- **`-q:v 5`**: Quality setting (1=best, 31=worst). Lower = larger files but better quality
- **`-r 10`**: Frame rate. Higher = smoother but more bandwidth
- **`-pix_fmt yuvj420p`**: Color space format that works well with JPEG
- **`-an`**: Disable audio (MJPEG is video-only)

### Step 8: Frontend HTML Player

```html
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>RTSP Stream</title>
    <style>
        body { margin: 0; background: #000; }
        #streamImage { width: 100vw; height: 100vh; object-fit: contain; }
    </style>
</head>
<body>
    <img id="streamImage" alt="Video Stream" />

    <script>
        const streamImage = document.getElementById('streamImage');
        let streamActive = false;

        function startStream() {
            if (streamActive) return;

            streamActive = true;
            // Add timestamp to prevent caching
            streamImage.src = '/stream?t=' + Date.now();

            // Handle connection errors
            streamImage.onerror = () => {
                if (streamActive) {
                    // Auto-retry after 3 seconds
                    setTimeout(startStream, 3000);
                }
            };
        }

        // Start streaming when page loads
        window.onload = () => setTimeout(startStream, 1000);
    </script>
</body>
</html>
```

**🤔 Why use an `<img>` tag instead of `<video>`?**
- MJPEG is technically a sequence of images, not a video file
- The `<img>` tag automatically handles multipart responses
- No need for complex video libraries or codecs
- Works universally across all browsers

## 🔧 Advanced Customization

### Quality vs Performance Tuning

**Higher Quality (more bandwidth):**
```javascript
'-q:v', '2',          // Better quality
'-r', '30',           // Higher frame rate
// No resolution scaling - use original camera resolution
```

**Lower Bandwidth (mobile-friendly):**
```javascript
'-q:v', '8',          // Lower quality
'-r', '5',            // Lower frame rate
'-vf', 'scale=640:480',  // Smaller resolution
```

### Adding Motion Detection

```javascript
// Add motion detection to FFmpeg
'-vf', 'select=gt(scene\\,0.01)',  // Only send frames with motion
'-vsync', 'vfr',                   // Variable frame rate
```

### Frame Rate Adaptation

```javascript
// Adapt frame rate based on number of viewers
const targetFPS = Math.min(30, Math.max(5, 30 - streamClients.length * 2));

// Update FFmpeg with new frame rate
ffmpegProcess = spawn('ffmpeg', [
  // ... other parameters
  '-r', targetFPS.toString(),
  // ... rest of parameters
]);
```

## 🐛 Troubleshooting Guide

### Problem: "Broken pipe" or connection errors
**Symptoms:** FFmpeg exits with "Broken pipe" error

**Causes:**
- No clients connected when FFmpeg starts
- All clients disconnected simultaneously

**Solutions:**
```javascript
// Add dummy client to keep stream alive
const dummyResponse = new require('stream').Writable({
  write(chunk, encoding, callback) {
    callback(); // Just discard data
  }
});
streamClients.push(dummyResponse);
```

### Problem: High memory usage
**Causes:**
- Buffer growing indefinitely
- Too many incomplete frames in parser
- Memory leaks in client connections

**Solutions:**
```javascript
class JPEGFrameParser {
  constructor() {
    this.buffer = Buffer.alloc(0);
    this.maxBufferSize = 1024 * 1024; // 1MB limit
  }

  addData(chunk) {
    // Prevent buffer from growing too large
    if (this.buffer.length > this.maxBufferSize) {
      this.buffer = Buffer.alloc(0); // Reset buffer
    }
    // ... rest of method
  }
}
```

### Problem: Jerky/choppy playback
**Causes:**
- Network congestion
- Inconsistent frame timing
- Browser struggling with frame rate

**Solutions:**
```javascript
// Add frame timing consistency
'-fflags', '+genpts',           // Generate timestamps
'-avoid_negative_ts', 'make_zero',  // Fix timing issues
'-r', '15',                     // Consistent frame rate
```

### Problem: Color/quality issues
**Symptoms:** Washed out colors, poor quality despite high settings

**Solutions:**
```javascript
// Better color space handling
'-pix_fmt', 'yuvj420p',        // JPEG-compatible color space
'-color_range', 'jpeg',        // Full color range
'-colorspace', 'bt709',        // Standard color space
```

### Problem: Connection timeout
**Symptoms:** Stream stops after a few minutes

**Solutions:**
```javascript
// Add keepalive headers
res.writeHead(200, {
  'Content-Type': 'multipart/x-mixed-replace; boundary=frame',
  'Cache-Control': 'no-cache',
  'Connection': 'keep-alive',    // Keep connection alive
  'Keep-Alive': 'timeout=0',     // No timeout
});

// Send periodic keepalive
setInterval(() => {
  streamClients.forEach(client => {
    try {
      client.write(''); // Empty write to test connection
    } catch (err) {
      // Remove dead connections
    }
  });
}, 30000); // Every 30 seconds
```

## 📊 Performance Monitoring

### Monitor Stream Health

```javascript
let frameCount = 0;
let lastFrameTime = Date.now();

// In the frame processing loop:
frameCount++;
const now = Date.now();
if (now - lastFrameTime > 5000) { // Every 5 seconds
  const fps = frameCount / 5;
  console.log(`Stream FPS: ${fps.toFixed(1)}, Clients: ${streamClients.length}`);
  frameCount = 0;
  lastFrameTime = now;
}
```

### Monitor Memory Usage

```javascript
setInterval(() => {
  const usage = process.memoryUsage();
  console.log(`Memory: ${Math.round(usage.rss / 1024 / 1024)}MB`);
  console.log(`Buffer size: ${frameParser.buffer.length} bytes`);
}, 10000);
```

### Client Connection Tracking

```javascript
let clientId = 0;

// When client connects:
const client = {
  id: ++clientId,
  response: res,
  connectedAt: new Date(),
  framesSent: 0
};

streamClients.push(client);
console.log(`Client ${client.id} connected. Total: ${streamClients.length}`);

// When sending frames:
client.framesSent++;

// When client disconnects:
console.log(`Client ${client.id} disconnected after ${client.framesSent} frames`);
```

## 🚀 Advanced Features

### Multiple Camera Support

```javascript
const cameras = [
  { id: 'cam1', url: 'rtsp://192.168.1.100:554/stream' },
  { id: 'cam2', url: 'rtsp://192.168.1.101:554/stream' }
];

cameras.forEach(camera => {
  const process = startFFmpeg(camera.url);
  cameraProcesses[camera.id] = process;
});

// Serve different streams at different URLs
app.get('/stream/:cameraId', (req, res) => {
  const cameraId = req.params.cameraId;
  // ... handle specific camera stream
});
```

### Recording Frames

```javascript
// Save frames to disk
let frameNumber = 0;

frames.forEach((frame) => {
  // Save every 10th frame
  if (frameNumber % 10 === 0) {
    fs.writeFileSync(`recordings/frame_${frameNumber}.jpg`, frame);
  }
  frameNumber++;
});
```

### Authentication & Security

```javascript
// Simple token-based auth
app.use('/stream', (req, res, next) => {
  const token = req.query.token;
  if (validateToken(token)) {
    next();
  } else {
    res.status(401).send('Unauthorized');
  }
});

function validateToken(token) {
  // Implement your authentication logic
  return token === 'secret123';
}
```

### Bandwidth Optimization

```javascript
// Adjust quality based on number of clients
function getQualityForClientCount(clientCount) {
  if (clientCount <= 2) return '3';      // High quality
  if (clientCount <= 5) return '5';      // Medium quality
  return '8';                            // Low quality for many clients
}

// Restart FFmpeg with new quality when client count changes
if (Math.abs(streamClients.length - lastClientCount) >= 2) {
  restartFFmpegWithNewSettings();
  lastClientCount = streamClients.length;
}
```

## 🔒 Production Considerations

### Security Best Practices

1. **Input Validation:**
```javascript
// Validate RTSP URL format
function isValidRTSP(url) {
  return /^rtsp:\/\/[\w\.-]+(:\d+)?\/.*$/.test(url);
}
```

2. **Rate Limiting:**
```javascript
const rateLimit = new Map();

app.use('/stream', (req, res, next) => {
  const ip = req.ip;
  const now = Date.now();

  if (rateLimit.has(ip) && now - rateLimit.get(ip) < 1000) {
    return res.status(429).send('Too many requests');
  }

  rateLimit.set(ip, now);
  next();
});
```

3. **Resource Limits:**
```javascript
// Limit concurrent connections
const MAX_CLIENTS = 50;

if (streamClients.length >= MAX_CLIENTS) {
  res.status(503).send('Server capacity exceeded');
  return;
}
```

### Scaling Considerations

1. **Load Balancing:** Use nginx to distribute clients across multiple Node.js instances
2. **CDN Integration:** Cache frames at edge locations for global distribution
3. **Docker Deployment:** Containerize for easy scaling and deployment

## 🎓 Learning Outcomes

### What You've Mastered
1. **MJPEG Protocol**: Understanding multipart HTTP responses and JPEG frame structure
2. **Stream Processing**: Real-time data parsing and frame extraction
3. **FFmpeg Integration**: Converting RTSP to MJPEG with optimal settings
4. **Client Management**: Handling multiple simultaneous connections
5. **Error Handling**: Robust error recovery and connection management

### When to Choose MJPEG vs HLS

**Choose MJPEG when:**
- Ultra-low latency is critical (security monitoring, live interaction)
- Simple implementation is preferred
- Frame independence is important (each frame usable separately)
- Limited viewers (< 50 concurrent)

**Choose HLS when:**
- Scalability is important (100+ viewers)
- Bandwidth efficiency matters
- Mobile optimization is needed
- Adaptive quality is desired

## 📚 Resources

- [MJPEG Specification](https://tools.ietf.org/html/rfc2046)
- [Multipart HTTP Responses](https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Content-Type)
- [FFmpeg MJPEG Documentation](https://ffmpeg.org/ffmpeg-formats.html#mjpeg)
- [JPEG File Format](https://www.w3.org/Graphics/JPEG/itu-t81.pdf)

---

**Congratulations!** 🎉 You now understand how to build a complete real-time MJPEG streaming system. This knowledge is perfect for security systems, IoT cameras, and any application requiring ultra-low latency video streaming!