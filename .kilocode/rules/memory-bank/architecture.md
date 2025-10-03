# TALOS VMS - System Architecture

## Overview

TALOS VMS is built as a single-server Node.js application with a sophisticated video streaming pipeline and AI-powered analysis capabilities. The architecture prioritizes simplicity and reliability while providing advanced functionality.

## Core Architecture Components

### 1. **Express.js Server** (`server/server.js`)
- **Port**: 3009
- **Role**: Main application server handling all HTTP requests
- **Static Files**: Serves frontend assets from `server/public/`
- **API Routes**: RESTful endpoints for patrol management and streaming

### 2. **MJPEG Streaming Pipeline**

#### **MJPEGStreamer** (`server/services/mjpegStreamer.js`)
- **Core Innovation**: Custom `JPEGFrameParser` class for binary frame boundary detection
- **Frame Detection**: Uses `0xFF 0xD8` (start) and `0xFF 0xD9` (end) markers
- **Client Management**: Independent client lists per camera with automatic cleanup
- **Process Management**: Auto-restart FFmpeg processes when clients reconnect

#### **FFmpeg Integration**
- **Transport**: TCP (required for 192.168.12.120 network stability)
- **Parameters**: `-fflags +genpts -rtsp_transport tcp -i [RTSP_URL] -c:v mjpeg -pix_fmt yuvj420p -q:v 8 -r 8 -an -f mjpeg -`
- **Optimization**: Specific pixel format and frame rate for network performance

#### **Stream Routes** (`server/routes/stream.js`)
- **Endpoints**: `/stream/camera[1-4]` - Individual camera streams
- **Headers**: Proper MJPEG multipart boundaries
- **Connection Tracking**: Real-time client connection management

### 3. **Frontend Architecture**

#### **Live View System** (`server/public/js/liveView.js`)
- **Layout**: 2x2 camera grid with responsive design
- **Status Monitoring**: Real-time health checks every 30 seconds
- **Auto-retry**: Exponential backoff for failed connections
- **CSS Integration**: `object-fit: contain` for proper video aspect ratios

#### **Patrol Management** (`server/public/js/patrolManagement.js`)
- **Size**: 2995 lines - comprehensive workflow management
- **Modal Architecture**: Overlaid UI for snapshot capture and analysis
- **State Management**: Complex workflow state tracking
- **Event Handling**: Extensive DOM event management with cleanup

### 4. **Data Layer**

#### **File-based Storage**
- **Patrols**: `server/data/patrols.json` - Patrol template storage
- **Snapshots**: `server/data/snapshots/` - Captured images with security naming
- **Pattern**: `patrol-{uuid}-camera{1-4}-{timestamp}.jpg`

#### **In-memory State**
- **Client Connections**: Per-camera client tracking
- **Progress Tracking**: Real-time operation progress
- **Cache Management**: Automatic cleanup to prevent memory leaks

## Key Technical Decisions

### **1. MJPEG Over WebRTC**
- **Rationale**: Simpler implementation, better browser compatibility
- **Trade-off**: Higher bandwidth vs. complexity reduction
- **Benefit**: No codec issues or browser-specific implementations

### **2. Server-Sent Events (SSE) for AI Streaming**
- **Usage**: Real-time AI analysis progress updates
- **Alternative Considered**: WebSockets
- **Decision**: SSE sufficient for one-way streaming, simpler implementation

### **3. Modal-based UI Pattern**
- **Workflow**: Snapshot capture → AI analysis → Checklist editing
- **Benefit**: Focused user experience, clear workflow progression
- **Implementation**: Dynamic content rebuilding with proper event cleanup

### **4. Digest Authentication for ISAPI**
- **Requirement**: Camera firmware requires digest auth (not Basic)
- **Implementation**: curl with `--digest -u admin:cctv1234!`
- **Error Handling**: 401 = auth failure, 404 = camera offline

## Data Flow Patterns

### **Live View Workflow**
1. Browser requests `/stream/camera1`
2. MJPEGStreamer checks for existing FFmpeg process
3. If needed, starts new FFmpeg with RTSP connection
4. JPEGFrameParser extracts complete frames
5. Frames streamed to browser via multipart HTTP response
6. Frontend displays in 2x2 grid with status monitoring

### **Patrol Creation Workflow**
1. User creates patrol template (name + description)
2. System captures snapshots via ISAPI endpoints
3. Images stored with security-validated filenames
4. AI analysis triggered via SSE streaming
5. Checklist generated and made editable
6. Template saved for future execution

### **Patrol Execution Workflow**
1. Fresh snapshots captured from all cameras
2. AI analyzes images against saved checklist
3. Checklist items marked as verified/failed
4. User reviews and completes patrol
5. Results stored with verification data

## Component Relationships

### **Core Dependencies**
- **FFmpeg** → **MJPEGStreamer** → **Stream Routes** → **Frontend**
- **ISAPI** → **SnapshotService** → **Patrol Routes** → **AI Service**
- **OpenWebUI** → **AI Service** → **SSE Stream** → **Frontend**

### **Data Dependencies**
- **Patrol Templates** ↔ **Snapshot Storage** ↔ **Analysis Results**
- **Client Connections** ↔ **Stream Management** ↔ **Resource Cleanup**

## Critical Implementation Paths

### **Performance Critical**
- **Timer Management**: Proper cleanup prevents memory leaks
- **Connection Cleanup**: Essential for long-running server stability
- **Buffer Management**: FFmpeg stdout parsing requires careful memory handling

### **Security Critical**
- **File Validation**: Regex patterns prevent directory traversal
- **Input Sanitization**: HTML escaping for user-generated content
- **Authentication**: Digest auth credentials properly handled

### **Reliability Critical**
- **Error Recovery**: Auto-retry mechanisms throughout
- **Resource Cleanup**: Comprehensive cleanup on disconnection
- **State Management**: Consistent state across complex workflows

## Scalability Considerations

### **Current Limitations**
- Single server architecture
- File-based storage
- In-memory client tracking

### **Future Expansion Points**
- Database integration for patrol storage
- Multiple server load balancing
- CDN for snapshot delivery
- WebSocket upgrade for bidirectional communication

## Network Architecture

### **Internal Communication**
- **Server Port**: 3009 (HTTP/Express)
- **RTSP Cameras**: 192.168.12.120:554 (channels 101,201,301,401)
- **ISAPI Endpoints**: 192.168.12.120 (HTTP digest auth)
- **AI Service**: https://gpt.alvamitra.com/api (HTTPS)

### **Security Boundaries**
- **Camera Network**: Isolated 192.168.12.120 subnet
- **AI Service**: External HTTPS API
- **Client Access**: HTTP (local network deployment)