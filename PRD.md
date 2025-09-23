# TALOS - Simple CCTV Patrol Prototype

## 1. Product Overview

### 1.1 Product Name
**TALOS** - Simple Video Management System with AI Patrol

### 1.2 Product Vision
A **simple prototype** that demonstrates core CCTV monitoring with AI-powered patrol capabilities. Focus on essential functionality: Live View + Auto Patrol.

### 1.3 Core Features (Prototype)
1. **Live View**: Real-time 2x2 camera grid display
2. **Auto Patrol**: Snapshot cameras and analyze with AI
3. **Simple UI**: Clean TALOS branding with 2-menu navigation

### 1.4 Product Goals (Simplified)
- Display live feeds from 4 CCTV cameras in 2x2 grid
- Create simple patrol that captures snapshots
- Analyze images with AI for security insights
- Show patrol results with photos and analysis

## 2. Simple User Story

**As a security operator**, I want to:
1. **See live camera feeds** in a clean 2x2 grid
2. **Create a patrol** with a simple form
3. **Take snapshots** from all cameras automatically
4. **Get AI analysis** of what's happening in each image
5. **View results** with photos and security insights

## 3. Simple Architecture

### 3.1 Core Components (Prototype)
- **Frontend**: Simple TALOS interface with 2 pages (Live View + Patrol)
- **Backend**: MJPEG streaming + Snapshot capture + AI analysis
- **AI**: OpenAI Vision API for image analysis
- **Storage**: Simple file storage for snapshots and results

### 3.2 Simple Tech Stack
- **Frontend**: HTML + CSS + JavaScript (no frameworks)
- **Backend**: Node.js + Express
- **Video**: FFmpeg RTSP → MJPEG streaming
- **AI**: OpenAI GPT-4 Vision API
- **Storage**: Local files + simple JSON

### 3.3 Simple Project Structure
```
server/
├── server.js                 # Main server
├── routes/
│   ├── stream.js            # MJPEG video streams (TO BE CREATED)
│   └── patrol.js            # Simple patrol API (TO BE CREATED)
├── services/
│   ├── mjpegStreamer.js     # Video streaming (TO BE CREATED)
│   ├── snapshotService.js   # Capture images (TO BE CREATED)
│   └── aiService.js         # OpenAI analysis (TO BE CREATED)
├── public/
│   ├── index.html           # TALOS interface (TO BE CREATED)
│   ├── css/styles.css       # Simple styling (TO BE CREATED)
│   └── js/
│       ├── liveView.js      # 2x2 video grid (TO BE CREATED)
│       └── patrol.js        # Patrol creation (TO BE CREATED)
└── data/
    ├── snapshots/           # Captured images
    └── patrols.json         # Simple patrol storage
```

## 4. Simple Features

### 4.1 TALOS Interface
**2-Menu Navigation:**
- **Live View**: 2x2 camera grid
- **Patrol**: Create and view patrols

### 4.2 Live View (Simple)
- **2x2 Grid**: Display 4 camera feeds
- **Camera Labels**: Main Entrance, Parking Lot, Back Exit, Office Area
- **Status Indicators**: Online/Offline status
- **Clean Layout**: No complex controls, just live video

### 4.3 Auto Patrol (Simple)

#### 4.3.1 Create Patrol
**Simple Form (like screenshots):**
- **Patrol Name**: Text input (e.g., "Security Check")
- **Description**: Optional text area
- **Execute Button**: "Start Patrol Now"

#### 4.3.2 Patrol Execution
**Automatic Process:**
1. **Capture**: Take snapshot from all 4 cameras simultaneously
2. **Analyze**: Send images to OpenAI Vision API with security prompt
3. **Results**: Generate simple analysis report

#### 4.3.3 AI Analysis (OpenAI Vision)
**Security Analysis Prompt:**
```
Analyze this security camera image and report:
1. Any people or vehicles visible
2. Any suspicious activity or security concerns
3. Overall safety assessment (Safe/Attention Required/Alert)
4. Brief description of what you see
```

#### 4.3.4 Patrol Results (Simple)
**Display Format:**
- **Timestamp**: When patrol was executed
- **4 Images**: Snapshots from each camera
- **AI Analysis**: Text analysis for each camera
- **Overall Status**: Safe/Attention/Alert

## 5. Simple UI Design (Based on Screenshots)

### 5.1 TALOS Branding
- **Clean sidebar**: TALOS logo + 2 menu items
- **Simple navigation**: Live View | Patrol
- **Minimal design**: Focus on functionality

### 5.2 Live View Page
```
┌─────────────┬──────────────────────────────────────┐
│   TALOS     │            Live View                 │
│             │                                      │
│ Live View   │  ┌─────────┐  ┌─────────┐           │
│ Patrol      │  │Camera 1 │  │Camera 2 │           │
│             │  │Main Ent │  │Parking  │           │
│             │  └─────────┘  └─────────┘           │
│             │  ┌─────────┐  ┌─────────┐           │
│             │  │Camera 3 │  │Camera 4 │           │
│             │  │Back Exit│  │Office   │           │
│             │  └─────────┘  └─────────┘           │
└─────────────┴──────────────────────────────────────┘
```

### 5.3 Patrol Creation Page
```
┌─────────────┬──────────────────────────────────────┐
│   TALOS     │         Create New Patrol            │
│             │                                      │
│ Live View   │  Name: [_________________]           │
│ Patrol      │  Description: [__________]           │
│             │                                      │
│             │  [ Start Patrol Now ]                │
│             │                                      │
└─────────────┴──────────────────────────────────────┘
```

### 5.4 Patrol Results Page
```
┌─────────────┬──────────────────────────────────────┐
│   TALOS     │           Patrol Results             │
│             │                                      │
│ Live View   │  Patrol: Security Check              │
│ Patrol      │  Time: 2024-01-15 14:30:25          │
│             │                                      │
│             │  ┌─────────────────────────┐        │
│             │  │     [Camera Image]      │        │
│             │  │                         │        │
│             │  │  AI Analysis:           │        │
│             │  │  - 2 people visible     │        │
│             │  │  - Normal activity      │        │
│             │  │  - Status: Safe         │        │
│             │  └─────────────────────────┘        │
└─────────────┴──────────────────────────────────────┘
```

## 6. Simple API Requirements

### 6.1 Live View API
- `GET /stream/camera1` - Camera 1 MJPEG stream
- `GET /stream/camera2` - Camera 2 MJPEG stream
- `GET /stream/camera3` - Camera 3 MJPEG stream
- `GET /stream/camera4` - Camera 4 MJPEG stream

### 6.2 Patrol API (NEW)
- `POST /api/patrol/create` - Create and execute patrol
- `GET /api/patrol/results/:id` - Get patrol results
- `GET /api/patrol/list` - List all patrols

### 6.3 Snapshot Service (NEW)
- Capture image from camera stream
- Save to `/data/snapshots/`
- Return image path for AI analysis

### 6.4 AI Service (NEW)
- Send image to OpenAI Vision API
- Return security analysis
- Simple prompt for security assessment

## 7. Implementation Plan (Simple)

### 7.1 Phase 1: Implement Live View (Not Started)
- **Current Status**: No implementation exists yet - starting from scratch
- **Required**: Build complete MJPEG streaming and display system
- **Target**: Working 2x2 camera grid with TALOS interface

### 7.2 Phase 2: Add Patrol API (NEW)
**Create these new files:**
1. `/server/routes/patrol.js` - Patrol API endpoints
2. `/server/services/snapshotService.js` - Image capture
3. `/server/services/aiService.js` - OpenAI integration
4. `/server/public/js/patrol.js` - Frontend patrol functionality

### 7.3 Phase 3: Simple Data Storage
- `/data/snapshots/` - Store captured images
- `/data/patrols.json` - Simple JSON file for patrol data
- No complex database needed for prototype

### 7.4 Required Dependencies
```json
{
  "openai": "^4.0.0",  // NEW - for AI analysis
  "multer": "^1.4.5",  // NEW - for file uploads
  "uuid": "^9.0.0"     // NEW - for patrol IDs
}
```

## 8. Success Criteria (Simple)

### 8.1 Phase 1 Complete (Not Started)
- [ ] Create server/ directory structure
- [ ] Implement MJPEG streaming service
- [ ] Build TALOS frontend interface
- [ ] Live View shows 4 camera feeds in 2x2 grid
- [ ] All cameras display "online" status
- [ ] Video streams without errors

### 8.2 Phase 2 Complete
- [ ] Patrol page with simple form (Name + Description)
- [ ] "Start Patrol Now" button works
- [ ] Takes snapshots from all 4 cameras

### 8.3 Phase 3 Complete
- [ ] AI analyzes each snapshot
- [ ] Shows results with images + analysis
- [ ] Overall patrol status displayed

## 9. Next Steps

1. **Create complete server implementation** (current priority)
2. **Add patrol creation form**
3. **Implement snapshot capture**
4. **Add OpenAI integration**
5. **Create results display**

---

**Simple TALOS Prototype**
**Focus**: Live View + Auto Patrol
**Goal**: Working demo of core functionality
