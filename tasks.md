# TALOS Implementation Tasks

## Overview
Simple CCTV Patrol Prototype with Live View and AI-powered Auto Patrol functionality.

## Phase 1: Implement Live View (COMPLETED ✅)
**Status**: COMPLETED - All Live View functionality implemented and tested with 192.168.12.120 RTSP cameras

### Tasks
- [x] Create complete server/ directory structure
- [x] Implement main server.js with Express setup
- [x] Create MJPEG streaming service (/server/services/mjpegStreamer.js)
- [x] Build streaming routes (/server/routes/stream.js)
- [x] Create TALOS frontend interface (/server/public/index.html)
- [x] Implement 2x2 camera grid display
- [x] Add camera status indicators (Online/Offline)
- [x] Test complete Live View functionality

### Success Criteria
- [x] Complete server/ directory structure created
- [x] MJPEG streaming service implemented and working
- [x] TALOS interface built with clean branding
- [x] Live View shows 4 camera feeds in 2x2 grid
- [x] All cameras display "online" status
- [x] Video streams without errors
- [x] Clean navigation between pages

### Implementation Details (COMPLETED)
- **Server Infrastructure**: Node.js/Express server on port 3009
- **MJPEG Streaming**: Optimized FFmpeg parameters for 12.120 network
- **Camera Integration**: All 4 RTSP cameras (channels 101, 201, 301, 401) working
- **Frontend**: TALOS branding with 2-menu navigation (Live View | Patrol)
- **Video Display**: 2x2 grid with proper aspect ratio (object-fit: contain)
- **Status Monitoring**: Real-time health checks every 30 seconds
- **Error Handling**: Auto-retry logic and connection management
- **Production Ready**: Successfully tested with actual 192.168.12.120 footage

## Phase 2: Add Patrol API (READY TO START)
**Status**: Current Priority - Live View foundation completed, ready for patrol features
**Focus**: Create patrol functionality with snapshot capture

### Backend Tasks
- [ ] Create `/server/routes/patrol.js` - Patrol API endpoints
  - `POST /api/patrol/create` - Create and execute patrol
  - `GET /api/patrol/results/:id` - Get patrol results
  - `GET /api/patrol/list` - List all patrols
- [ ] Create `/server/services/snapshotService.js` - Image capture service
  - Capture image from camera stream
  - Save to `/data/snapshots/`
  - Return image path for AI analysis
- [ ] Create `/server/services/aiService.js` - OpenWebUI integration
  - Send image to OpenWebUI Custom Models (patrol-ai)
  - Return security analysis
  - Implement security assessment prompt

### Frontend Tasks
- [ ] Create `/server/public/js/patrol.js` - Frontend patrol functionality
- [ ] Build patrol creation page with simple form
  - Patrol Name input field
  - Description text area
  - "Start Patrol Now" button
- [ ] Implement patrol execution flow
- [ ] Add navigation between Live View and Patrol pages

### Dependencies
- [ ] Install required packages:
  - `axios: ^1.6.0` - for HTTP requests to OpenWebUI API
  - `multer: ^1.4.4` - for file uploads
  - `uuid: ^9.0.0` - for patrol IDs

### Success Criteria
- [ ] Patrol page with simple form (Name + Description)
- [ ] "Start Patrol Now" button works
- [ ] Takes snapshots from all 4 cameras simultaneously
- [ ] Basic patrol creation and execution flow works

## Phase 3: AI Analysis & Results Display
**Focus**: Complete the patrol workflow with AI insights

### AI Integration Tasks
- [ ] Configure OpenWebUI Custom Models (patrol-ai) integration
- [ ] Implement security analysis prompt:
  ```
  Analyze this security camera image and report:
  1. Any people or vehicles visible
  2. Any suspicious activity or security concerns
  3. Overall safety assessment (Safe/Attention Required/Alert)
  4. Brief description of what you see
  ```
- [ ] Process 4 camera snapshots through AI analysis
- [ ] Generate overall patrol status assessment

### Results Display Tasks
- [ ] Create patrol results page layout
- [ ] Display patrol metadata (timestamp, name, description)
- [ ] Show 4 captured images with individual AI analysis
- [ ] Implement overall status indicator (Safe/Attention/Alert)
- [ ] Add navigation back to patrol creation

### Data Storage Tasks
- [ ] Create `/data/snapshots/` directory structure
- [ ] Implement `/data/patrols.json` simple storage
- [ ] Store patrol metadata and results
- [ ] Organize snapshot files by patrol ID and timestamp

### Success Criteria
- [ ] AI analyzes each snapshot successfully
- [ ] Shows results with images + analysis text
- [ ] Overall patrol status displayed clearly
- [ ] Patrol history accessible through simple storage

## Phase 4: UI Polish & Integration
**Focus**: Complete TALOS interface and user experience

### Interface Tasks
- [ ] Implement TALOS branding and clean sidebar
- [ ] Ensure responsive 2x2 camera grid layout
- [ ] Polish patrol creation and results pages
- [ ] Add proper error handling and loading states
- [ ] Test complete user workflow

### Final Integration Tasks
- [ ] End-to-end testing of complete patrol workflow
- [ ] Verify all API endpoints work correctly
- [ ] Test error scenarios and edge cases
- [ ] Performance testing with multiple patrols
- [ ] Documentation updates

### Success Criteria
- [ ] Complete working prototype with all features
- [ ] Clean, professional TALOS interface
- [ ] Reliable patrol creation and execution
- [ ] Clear, actionable AI analysis results
- [ ] Stable system ready for demonstration

## Technical Architecture Summary

### Core Components
- **Frontend**: HTML + CSS + JavaScript (no frameworks)
- **Backend**: Node.js + Express
- **Video**: FFmpeg RTSP → MJPEG streaming
- **AI**: OpenWebUI Custom Models (patrol-ai for checklist generation, patrol-ai-checklist for patrol execution)
- **Storage**: Local files + simple JSON

### Camera Configuration
- Camera 1: Main Entrance
- Camera 2: Parking Lot
- Camera 3: Back Exit
- Camera 4: Office Area

### API Endpoints
- **Live View**: `/stream/camera[1-4]` - MJPEG streams
- **Patrol**: `/api/patrol/*` - Patrol management
- **Snapshots**: File-based storage in `/data/snapshots/`

## Current Status
- **Phase 1**: ✅ COMPLETED - Live View fully implemented and tested
- **Phase 2**: 🔄 READY TO START - Foundation complete, can begin patrol features
- **Phase 3**: ⏳ Pending Phases 1-2 completion and OpenWebUI API setup
- **Phase 4**: ⏳ Final integration and testing

## Next Immediate Steps
1. ✅ Create server/ directory structure and main server.js
2. ✅ Implement MJPEG streaming infrastructure from scratch
3. ✅ Build TALOS frontend interface (HTML/CSS/JS)
4. ✅ Create 2x2 camera grid Live View functionality
5. 🔄 **NEXT**: Begin Phase 2 - Implement patrol API endpoints
6. 🔄 **NEXT**: Create snapshot service for image capture
7. ⏳ Set up OpenWebUI API configuration (https://gpt.alvamitra.com/api) for AI analysis features