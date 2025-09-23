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
├── server.js              # Main Express server (port 3009)
├── routes/
│   └── stream.js          # MJPEG streaming endpoints
├── services/
│   └── mjpegStreamer.js   # Core streaming service with JPEGFrameParser
├── public/
│   ├── index.html         # TALOS interface
│   ├── css/styles.css     # UI styling
│   └── js/liveView.js     # Frontend camera management
└── data/
    ├── snapshots/         # Patrol image storage
    └── patrols.json       # Patrol data (Phase 2)
```

## Development Phases

### Phase 1: Live View (COMPLETED)
- MJPEG streaming for 4 cameras
- TALOS interface with 2x2 grid
- Real-time status monitoring
- Production-ready with actual RTSP cameras

### Phase 2: Patrol Functionality (IN PROGRESS)
Key files to implement:
- `/server/routes/patrol.js` - Patrol API endpoints
- `/server/services/snapshotService.js` - Image capture
- `/server/services/aiService.js` - OpenWebUI integration (gpt.alvamitra.com)

## Critical Technical Notes

### MJPEG Streaming Implementation
- **Frame Parser**: Essential for proper JPEG extraction from FFmpeg
- **Client Management**: Each camera needs independent client tracking
- **FFmpeg Optimization**: TCP transport and specific pixel format required for 12.120 network
- **CSS Video Display**: Use `object-fit: contain` to prevent video cropping

### Camera Configuration Mapping
1. Camera 1: Main Entrance (Channel 101)
2. Camera 2: Parking Lot (Channel 201)
3. Camera 3: Back Exit (Channel 301)
4. Camera 4: Office Area (Channel 401)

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

This system is production-ready for Phase 1 (Live View) and successfully tested with real RTSP cameras on the 192.168.12.120 network.