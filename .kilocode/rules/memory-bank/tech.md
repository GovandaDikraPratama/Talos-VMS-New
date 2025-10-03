# TALOS VMS - Technology Stack

## Core Technologies

### **Backend Stack**
- **Node.js**: >=16.0.0 - JavaScript runtime environment
- **Express.js**: Web application framework for Node.js
- **FFmpeg**: Required for RTSP to MJPEG video conversion
- **curl**: Used for ISAPI digest authentication with cameras

### **Frontend Stack**
- **Pure HTML**: No frameworks - simple, direct DOM manipulation
- **CSS**: Custom styling with responsive design patterns
- **JavaScript (ES6+)**: Modern JavaScript features, no external libraries
- **Server-Sent Events (SSE)**: Real-time streaming for AI analysis progress

### **Video Streaming**
- **RTSP**: Real Time Streaming Protocol from cameras
- **MJPEG**: Motion JPEG for browser-compatible streaming
- **Binary Frame Parsing**: Custom implementation for JPEG boundary detection
- **TCP Transport**: Required for network stability with 192.168.12.120 cameras

### **AI Integration**
- **OpenWebUI API**: https://gpt.alvamitra.com/api
- **Model**: gemma3:latest for image analysis and checklist generation
- **REST API**: HTTP requests for AI service integration
- **Streaming Responses**: Server-Sent Events for real-time AI results

### **Data Storage**
- **File System**: Local file storage (no database)
- **JSON**: `server/data/patrols.json` for patrol templates
- **Images**: `server/data/snapshots/` directory for captured images
- **Security**: Regex validation prevents directory traversal

## Development Environment

### **System Requirements**
- **Operating System**: macOS, Linux, or Windows
- **Node.js**: Version 16.0.0 or higher
- **FFmpeg**: Must be installed and available in PATH
- **Network Access**: Access to 192.168.12.120 subnet for cameras

### **Package Dependencies**
```json
{
  "express": "Web server framework",
  "uuid": "Unique identifier generation", 
  "fs": "File system operations (built-in)",
  "path": "Path utilities (built-in)",
  "child_process": "FFmpeg process management (built-in)"
}
```

### **Development Commands**
```bash
# Install dependencies
cd server && npm install

# Start development server (with auto-restart)
cd server && npm run dev

# Start production server
cd server && npm start
```

## Technical Constraints

### **Network Requirements**
- **Camera Network**: 192.168.12.120 subnet access required
- **RTSP URLs**: `rtsp://admin:cctv1234!@192.168.12.120:554/Streaming/Channels/[101|201|301|401]`
- **ISAPI Endpoints**: `http://admin:cctv1234!@192.168.12.120/ISAPI/Streaming/channels/[101|201|301|401]/picture`
- **Authentication**: Digest authentication (not Basic auth)

### **Server Configuration**
- **Port**: 3009 (configurable in `config` file)
- **Static Files**: Served from `server/public/`
- **Upload Limits**: No file upload limits (snapshots captured directly)
- **CORS**: Not required (same-origin serving)

### **Performance Constraints**
- **Memory Management**: Critical timer cleanup to prevent leaks
- **Connection Limits**: Per-camera client tracking with auto-cleanup
- **Buffer Management**: FFmpeg stdout requires careful memory handling
- **File I/O**: Synchronous file operations for simplicity

## Tool Usage Patterns

### **FFmpeg Integration**
- **Purpose**: Convert RTSP streams to MJPEG for browser compatibility
- **Parameters**: `-fflags +genpts -rtsp_transport tcp -i [RTSP_URL] -c:v mjpeg -pix_fmt yuvj420p -q:v 8 -r 8 -an -f mjpeg -`
- **Process Management**: Spawn child processes, auto-restart on client reconnect
- **Output Parsing**: Binary JPEG frame boundary detection

### **ISAPI Integration**
- **Purpose**: Capture still images from cameras for AI analysis
- **Method**: curl with digest authentication
- **Command Pattern**: `curl --digest -u admin:cctv1234! -o [filename] [ISAPI_URL]`
- **Error Handling**: 401 = auth failure, 404 = camera offline

### **AI Service Integration**
- **Protocol**: HTTPS REST API calls
- **Authentication**: API key or service-specific auth (configured in `config`)
- **Request Format**: Multipart form data with image files
- **Response Format**: JSON with analysis text and structured data

## Development Patterns

### **Error Handling Strategy**
- **Network Errors**: Retry mechanisms with exponential backoff
- **Camera Offline**: Graceful degradation, continue with available cameras
- **AI Service Errors**: Fallback to manual checklist creation
- **File System Errors**: Clear error messages to user

### **State Management**
- **Frontend**: Object-based state management (`PatrolManagement` object)
- **Backend**: Stateless request handling with file-based persistence
- **Session**: No session management - stateless operations
- **Progress Tracking**: In-memory progress objects with cleanup

### **Security Practices**
- **Input Validation**: Regex patterns for file paths and user input
- **HTML Escaping**: All user-generated content escaped
- **File Naming**: UUID-based naming prevents conflicts and attacks
- **Authentication**: Digest auth credentials stored in config file

### **Testing Approach**
- **Manual Testing**: Primary testing method with real camera hardware
- **Browser Testing**: Tested in Chrome, Firefox, Safari
- **Network Testing**: Tested with actual 192.168.12.120 camera network
- **Performance Testing**: Memory leak detection and timer cleanup validation

## Configuration Management

### **Configuration File** (`config`)
```
CAMERA_BASE_URL=192.168.12.120
CAMERA_USERNAME=admin
CAMERA_PASSWORD=cctv1234!
AI_SERVICE_URL=https://gpt.alvamitra.com/api
SERVER_PORT=3009
```

### **Environment Considerations**
- **Development**: All features work with mock data if cameras unavailable
- **Production**: Requires actual camera network access
- **Testing**: Can run without AI service (manual checklist mode)

## Browser Compatibility

### **Supported Browsers**
- **Chrome**: 80+ (primary development target)
- **Firefox**: 75+ (full feature support)
- **Safari**: 13+ (tested compatibility)
- **Edge**: 80+ (Chromium-based)

### **Required Features**
- **Server-Sent Events**: All modern browsers support
- **MJPEG Streaming**: Native browser support via `<img>` tags
- **ES6 Features**: Modern JavaScript syntax support
- **CSS Grid**: Used for responsive camera layout

### **No Dependencies**
- **No External Libraries**: Pure JavaScript implementation
- **No Build Process**: Direct file serving, no compilation
- **No Package Manager**: Frontend requires no npm packages