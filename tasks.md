# TALOS Implementation Tasks

## Overview
Simple CCTV Patrol Prototype with Live View and AI-powered Auto Patrol functionality.

## Phase 1: Implement Live View (Not Started)
**Status**: Current Priority - No implementation exists yet, starting from scratch

### Tasks
- [ ] Create complete server/ directory structure
- [ ] Implement main server.js with Express setup
- [ ] Create MJPEG streaming service (/server/services/mjpegStreamer.js)
- [ ] Build streaming routes (/server/routes/stream.js)
- [ ] Create TALOS frontend interface (/server/public/index.html)
- [ ] Implement 2x2 camera grid display
- [ ] Add camera status indicators (Online/Offline)
- [ ] Test complete Live View functionality

### Success Criteria
- [ ] Complete server/ directory structure created
- [ ] MJPEG streaming service implemented and working
- [ ] TALOS interface built with clean branding
- [ ] Live View shows 4 camera feeds in 2x2 grid
- [ ] All cameras display "online" status
- [ ] Video streams without errors
- [ ] Clean navigation between pages

## Phase 2: Add Patrol API (To Be Implemented)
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
- [ ] Create `/server/services/aiService.js` - OpenAI integration
  - Send image to OpenAI Vision API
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
  - `openai: ^4.0.0` - for AI analysis
  - `multer: ^1.4.5` - for file uploads
  - `uuid: ^9.0.0` - for patrol IDs

### Success Criteria
- [ ] Patrol page with simple form (Name + Description)
- [ ] "Start Patrol Now" button works
- [ ] Takes snapshots from all 4 cameras simultaneously
- [ ] Basic patrol creation and execution flow works

## Phase 3: AI Analysis & Results Display
**Focus**: Complete the patrol workflow with AI insights

### AI Integration Tasks
- [ ] Configure OpenAI Vision API integration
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
- **AI**: OpenAI GPT-4 Vision API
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
- **Phase 1**: Not Started - Complete new implementation required
- **Phase 2**: Pending Phase 1 completion
- **Phase 3**: Pending Phases 1-2 completion and OpenAI API setup
- **Phase 4**: Final integration and testing

## Next Immediate Steps
1. Create server/ directory structure and main server.js
2. Implement MJPEG streaming infrastructure from scratch
3. Build TALOS frontend interface (HTML/CSS/JS)
4. Create 2x2 camera grid Live View functionality
5. Set up OpenAI API credentials for future patrol features