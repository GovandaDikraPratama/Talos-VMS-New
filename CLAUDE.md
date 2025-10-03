# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**TALOS VMS** is a simple Video Management System with AI-powered patrol capabilities. It streams live CCTV footage from 4 RTSP cameras and provides automated security patrol functionality with AI analysis.

## Development Commands

### Server Operations
```bash
# Start development server (with auto-restart)
cd server && npm run dev

# Start production server
cd server && npm start

# Install dependencies
cd server && npm install
```

### System Requirements
- **FFmpeg**: Required for RTSP to MJPEG conversion
- **Node.js**: >=16.0.0
- **Network**: Access to 192.168.12.120 for live RTSP cameras

## Configuration Management

### Camera Configuration
Camera settings are in `/config` file (not `.env`):
- 4 RTSP cameras on 192.168.12.120 (channels 101, 201, 301, 401)
- Server runs on port 3009
- AI service configured for https://gpt.alvamitra.com/api

### Important: RTSP URLs
All cameras use the format: `rtsp://admin:cctv1234!@192.168.12.120:554/Streaming/Channels/[101|201|301|401]`

## Architecture Overview

### Core Streaming Architecture
The system uses a sophisticated MJPEG streaming pipeline:

1. **MJPEGStreamer** (`/server/services/mjpegStreamer.js`):
   - Manages FFmpeg processes for each camera
   - Contains `JPEGFrameParser` class for proper frame boundary detection
   - Handles client connections with automatic start/stop
   - Optimized for 12.120 network with specific FFmpeg parameters

2. **Stream Routes** (`/server/routes/stream.js`):
   - Individual endpoints per camera: `/stream/camera[1-4]`
   - Proper MJPEG multipart headers
   - Client connection management

3. **Frontend Live View** (`/server/public/js/liveView.js`):
   - Manages 2x2 camera grid display
   - Auto-retry logic for failed streams
   - Real-time status monitoring

### Key Implementation Details

**FFmpeg Parameters** (optimized for 12.120 network):
```bash
-fflags +genpts -rtsp_transport tcp -i [RTSP_URL] -c:v mjpeg -pix_fmt yuvj420p -q:v 8 -r 8 -an -f mjpeg -
```

**JPEG Frame Parsing**: Uses binary boundary detection (`0xFF 0xD8` start, `0xFF 0xD9` end) to extract complete frames from FFmpeg stdout.

**Client Management**: Each camera maintains independent client lists with automatic resource cleanup.

### Directory Structure
```
server/
├── server.js                    # Main Express server (port 3009)
├── routes/
│   ├── stream.js               # MJPEG streaming endpoints
│   ├── patrolManagement.js     # Patrol CRUD and snapshot capture API
│   └── snapshots.js            # Snapshot serving endpoints
├── services/
│   ├── mjpegStreamer.js        # Core streaming service with JPEGFrameParser
│   ├── snapshotService.js      # ISAPI snapshot capture using curl/digest auth
│   └── aiService.js            # AI analysis integration (OpenWebUI)
├── public/
│   ├── index.html              # TALOS interface with dual navigation
│   ├── css/styles.css          # UI styling for both Live View and Patrol
│   ├── js/liveView.js          # Frontend camera management for streaming
│   └── js/patrolManagement.js  # Patrol CRUD, capture UI, and analysis workflow
└── data/
    ├── snapshots/              # Captured patrol images (.jpg files)
    └── patrols.json            # Patrol template storage
```

## Development Phases

### Phase 1: Live View (COMPLETED)
- MJPEG streaming for 4 cameras
- TALOS interface with 2x2 grid
- Real-time status monitoring
- Production-ready with actual RTSP cameras

### Phase 2: Patrol Functionality (IN PROGRESS - 2/5 Complete)

**Completed Components (Phase 2.1 & 2.2)**:
- `/server/routes/patrolManagement.js` - Full CRUD API for patrol templates + snapshot capture
- `/server/routes/snapshots.js` - Serves captured patrol images with security validation
- `/server/services/snapshotService.js` - ISAPI snapshot capture using curl with digest authentication
- `/server/public/js/patrolManagement.js` - Complete patrol management UI with snapshot capture modal

**Key Implementation Details**:
- **Snapshot Capture**: Uses ISAPI endpoints `http://admin:cctv1234!@192.168.12.120/ISAPI/Streaming/channels/[101|201|301|401]/picture`
- **Authentication**: Digest authentication via curl (not Basic auth)
- **File Storage**: Snapshots saved as `patrol-{uuid}-camera{1-4}-{timestamp}.jpg` in `/server/data/snapshots/`
- **UI Pattern**: Modal-based capture workflow with real-time status indicators

**Next Phase (2.3-2.5)**:
- `/server/services/aiService.js` - Sequential AI image analysis using OpenWebUI
- AI checklist generation and patrol execution workflow

## Critical Technical Notes

### MJPEG Streaming Implementation
- **Frame Parser**: Essential for proper JPEG extraction from FFmpeg
- **Client Management**: Each camera needs independent client tracking
- **FFmpeg Optimization**: TCP transport and specific pixel format required for 12.120 network
- **CSS Video Display**: Use `object-fit: contain` to prevent video cropping

### Camera Configuration Mapping
1. Camera 1: Main Entrance (Channel 101) - `http://192.168.12.120/ISAPI/Streaming/channels/101/picture`
2. Camera 2: Parking Lot (Channel 201) - `http://192.168.12.120/ISAPI/Streaming/channels/201/picture`
3. Camera 3: Back Exit (Channel 301) - `http://192.168.12.120/ISAPI/Streaming/channels/301/picture`
4. Camera 4: Office Area (Channel 401) - `http://192.168.12.120/ISAPI/Streaming/channels/401/picture`

### Patrol Snapshot Implementation
- **ISAPI Authentication**: Must use digest authentication (not Basic auth)
- **Curl Implementation**: Uses `--digest -u admin:cctv1234!` for proper authentication
- **File Naming**: `patrol-{uuid}-camera{1-4}-{ISO-timestamp}.jpg`
- **Security Validation**: Regex pattern matching prevents directory traversal attacks
- **Error Handling**: 401 errors indicate authentication issues, 404 means camera offline

### Error Handling Patterns
- Auto-restart FFmpeg processes when clients reconnect
- Proper cleanup on client disconnection
- Memory leak prevention with periodic buffer cleanup
- Graceful degradation when cameras are offline

## Documentation References

- `/PRD.md` - Complete product requirements
- `/tasks.md` - Implementation progress and next steps
- `/docs/development_guide_mjpeg_multiple.md` - Technical streaming implementation guide
- `/examples/` - UI reference mockups

## Current Production Status

**Phase 1 (Live View)**: ✅ **PRODUCTION READY**
- Successfully streams from all 4 RTSP cameras on 192.168.12.120 network
- TALOS interface with 2x2 camera grid fully functional
- Auto-retry and error handling working correctly

**Phase 2.1 & 2.2 (Patrol Management + Snapshot Capture)**: ✅ **PRODUCTION READY**
- Complete CRUD operations for patrol templates
- ISAPI snapshot capture from all 4 cameras with digest authentication
- Modal-based UI with real-time status indicators and image display
- Proper file validation and security measures implemented

**Phase 2.3-2.5 (AI Analysis)**: 🔄 **IN DEVELOPMENT**
- Next step: Implement sequential AI image analysis using OpenWebUI API
- AI service configuration already available in `/config` file
- if the port is being used probably it already run, just continue with testing or implementation. do not kill it, unless you need to restart the server.