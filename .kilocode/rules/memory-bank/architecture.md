# System Architecture: CCTV Patrol System

## High-Level Architecture

The CCTV Patrol System follows a client-server architecture with real-time video streaming capabilities and AI-powered analysis components.

```
[RTSP Cameras] → [Node.js Backend] → [Web Frontend]
                      ↓
                  [AI Providers] → [SQLite Database]
                      ↓
                [Patrol Scheduler] → [Report Generator]
```

## Core Components

### 1. Frontend Layer (`examples/`)
- **Main Interface**: [`examples/vms-mockup.html`](examples/vms-mockup.html) - Complete VMS dashboard
- **Styling**: [`examples/styles.css`](examples/styles.css) - Dark theme security interface
- **Logic**: [`examples/script.js`](examples/script.js) - Camera management and UI interactions
- **Features**:
  - Quad-view camera grid (2x2 layout)
  - Individual camera full-screen mode
  - Settings modal for camera configuration
  - Patrol management interface
  - Real-time AI detection indicators

### 2. Backend Layer (To Be Implemented)
- **Framework**: Node.js with Express.js
- **Core Server**: `server.js` (planned)
- **Video Processing**: FFmpeg integration for RTSP to MJPEG conversion
- **API Endpoints**: RESTful services for camera and patrol management
- **Database**: SQLite for local data persistence

### 3. Video Streaming Architecture

#### RTSP to MJPEG Conversion Pipeline
```
[RTSP Camera Feed] → [FFmpeg Process] → [JPEGFrameParser] → [HTTP Multipart Stream] → [Browser]
```

**Key Implementation Path**: [`docs/development_guide_mjpeg.md`](docs/development_guide_mjpeg.md)

#### Critical Components:
1. **FFmpeg Integration**:
   - Command: `ffmpeg -i {rtsp_url} -f mjpeg -q:v 3 -r 10 pipe:1`
   - Output: Raw MJPEG stream to stdout
   - Error handling for stream failures and reconnection

2. **JPEGFrameParser Class** (Core Algorithm):
   ```javascript
   class JPEGFrameParser {
     constructor() {
       this.buffer = Buffer.alloc(0);
       this.boundary = null;
     }
     
     parseFrame(chunk) {
       // Extract complete JPEG frames from FFmpeg output
       // Handle frame boundaries and incomplete frames
     }
   }
   ```

3. **HTTP Multipart Streaming**:
   - Content-Type: `multipart/x-mixed-replace`
   - Browser-compatible real-time video streaming
   - Ultra-low latency (< 1 second requirement)

### 4. AI Integration Architecture

#### Multi-Provider Support
Configuration in [`config`](config):
- **OpenAI GPT-4 Vision**: Primary computer vision analysis
- **Anthropic Claude 3 Vision**: Secondary analysis provider
- **Ollama LLaVA**: Local/offline vision analysis option

#### AI Workflow:
```
[Video Frame] → [Frame Capture] → [LLM Vision API] → [Analysis Result] → [Database Storage]
```

#### Patrol Analysis Flow:
1. **Frame Extraction**: Capture current frame from MJPEG stream
2. **AI Analysis**: Send frame + context to vision LLM
3. **Checklist Evaluation**: Compare against location-specific security criteria
4. **Report Generation**: Natural language summary with actionable insights
5. **Storage**: Save analysis results with timestamps

### 5. Database Schema (SQLite)

#### Core Tables:
- **cameras**: Configuration and status for each RTSP feed
- **patrols**: Scheduled and completed patrol records
- **patrol_results**: AI analysis results and findings
- **settings**: System configuration and user preferences
- **ai_checklists**: Dynamic security checklists per camera location

## Key Technical Decisions

### 1. Streaming Protocol Choice: MJPEG over WebRTC
**Decision**: Use MJPEG over HTTP multipart streaming
**Rationale**: 
- Maximum browser compatibility (no plugins required)
- Simpler implementation than WebRTC signaling
- Direct FFmpeg output compatibility
- Lower development complexity for MVP

### 2. Video Processing: FFmpeg Integration
**Decision**: Server-side FFmpeg processes for RTSP conversion
**Rationale**:
- Proven reliability for video processing
- Handles various RTSP stream formats
- Built-in error recovery and reconnection
- Quality and frame rate control

### 3. AI Provider Architecture: Multi-Provider Pattern
**Decision**: Pluggable AI provider system with fallback support
**Rationale**:
- Avoid vendor lock-in
- Performance optimization through provider selection
- Cost optimization (local vs cloud providers)
- Reliability through fallback mechanisms

### 4. Database Choice: SQLite
**Decision**: Local SQLite database over cloud solutions
**Rationale**:
- Single facility deployment requirement
- No network dependencies for core functionality
- Simplified backup and maintenance
- Cost-effective for small-scale deployment

## Critical Implementation Paths

### 1. Video Streaming Implementation
**File**: `src/video/mjpeg-streamer.js` (planned)
**Dependencies**: FFmpeg, JPEGFrameParser class
**Priority**: High (core functionality)

### 2. AI Integration Module
**File**: `src/ai/vision-analyzer.js` (planned)
**Dependencies**: LLM provider configurations
**Priority**: High (core functionality)

### 3. Patrol Scheduler
**File**: `src/patrol/scheduler.js` (planned)
**Dependencies**: Database, AI module
**Priority**: Medium (automation feature)

### 4. API Layer
**File**: `src/api/routes/` (planned)
**Dependencies**: Express.js, database
**Priority**: High (frontend integration)

## Component Relationships

### Frontend to Backend Communication:
- **REST API**: CRUD operations for cameras, patrols, settings
- **WebSocket**: Real-time patrol status updates
- **HTTP Streaming**: Video feed consumption

### Backend Internal Dependencies:
- **Video Module** → **AI Module**: Frame extraction for analysis
- **AI Module** → **Database**: Store analysis results
- **Scheduler** → **AI Module**: Trigger automated patrols
- **API Layer** → All modules: Expose functionality to frontend

## Performance Requirements

### Video Streaming:
- **Latency**: < 1 second from camera to browser
- **Concurrent Streams**: 4 simultaneous RTSP feeds
- **Frame Rate**: 10 FPS (configurable per camera)
- **Quality**: Adjustable JPEG quality (default: level 3)

### AI Analysis:
- **Response Time**: < 30 seconds per patrol analysis
- **Concurrent Analysis**: 1 camera at a time (sequential processing)
- **Frame Processing**: 1 frame per analysis (current state capture)

### System Resources:
- **Memory**: < 1GB total system usage
- **CPU**: < 50% usage during normal operation
- **Storage**: SQLite database < 100MB for 30 days of data

## Security Architecture

### Input Validation:
- RTSP URL validation and sanitization
- AI prompt injection protection
- File upload restrictions (if implemented)

### Data Protection:
- Local data storage (no cloud transmission of video)
- API authentication (planned for multi-user access)
- Audit logging for all patrol activities

## Scalability Considerations

### Current Architecture Limits:
- 4 camera maximum (hardware/bandwidth constraints)
- Single facility deployment
- Local processing only

### Future Scalability Path:
- Multi-site deployment through configuration replication
- Cloud AI provider integration for enhanced analysis
- Distributed database for multi-location reporting

## Error Handling Strategy

### Video Stream Recovery:
- Automatic RTSP reconnection on stream failure
- Graceful degradation when cameras are offline
- User notification of stream status changes

### AI Service Resilience:
- Provider fallback (OpenAI → Claude → Ollama)
- Analysis retry with exponential backoff
- Cached results for service outages

### Database Reliability:
- Automatic backup on startup
- Transaction rollback for failed operations
- Data consistency checks on critical operations