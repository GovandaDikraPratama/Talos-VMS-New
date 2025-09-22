# TALOS CCTV Patrol System - Development Plan

## Executive Summary

The TALOS CCTV Patrol System is a two-phase development project that combines real-time video monitoring with AI-powered automated patrol capabilities. This document outlines a structured 10-14 week development approach focused on delivering a production-ready security management system.

**Project Goals:**
- Phase 1 (4-6 weeks): Deliver a stable 4-channel MJPEG live view system
- Phase 2 (6-8 weeks): Implement AI-powered patrol automation with GPT-4 Vision
- Total Timeline: 10-14 weeks to full deployment

**Key Success Metrics:**
- Sub-second video latency (< 1 second)
- 99% system uptime during operational hours
- Successful AI patrol analysis with 90%+ confidence scores
- Support for up to 10 concurrent users

---

## 1. Project Overview

### 1.1 System Architecture Overview

The TALOS system follows a three-tier architecture:

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Frontend      │    │     Backend      │    │   External      │
│                 │    │                  │    │                 │
│ • 2x2 Grid UI   │◄──►│ • Node.js/Express│◄──►│ • RTSP Cameras  │
│ • MJPEG Display │    │ • FFmpeg Stream  │    │ • OpenAI API    │
│ • Patrol UI     │    │ • SQLite DB      │    │ • File System   │
│ • Data Tables   │    │ • AI Integration │    │                 │
└─────────────────┘    └──────────────────┘    └─────────────────┘
```

### 1.2 Technology Stack

| Layer | Technology | Purpose |
|-------|------------|---------|
| **Frontend** | HTML5, CSS3, Vanilla JS | Responsive UI with 2x2 grid layout |
| **Backend** | Node.js + Express.js | RESTful API and MJPEG streaming |
| **Streaming** | FFmpeg | RTSP to MJPEG conversion |
| **Database** | SQLite | Patrol data and AI analysis storage |
| **AI Integration** | OpenAI GPT-4 Vision | Image analysis and checklist generation |
| **Authentication** | JWT Tokens | Secure session management |

### 1.3 Development Phases

**Phase 1: Live View Foundation (Weeks 1-6)**
Focus on core video streaming functionality with stable 4-channel MJPEG display.

**Phase 2: AI Patrol Implementation (Weeks 7-14)**
Add intelligent patrol creation, execution, and analysis capabilities.

**Phase 3: Advanced Features (Future)**
Scheduled automation, real-time notifications, and performance optimization.

---

## 2. Phase 1: Live View Implementation (4-6 Weeks)

### 2.1 Phase 1 Objectives

**Primary Goals:**
- Establish stable MJPEG streaming from 4 RTSP cameras
- Implement 2x2 grid interface with TALOS branding
- Achieve sub-second video latency
- Build foundation for Phase 2 patrol features

**Success Criteria:**
- ✅ 4 simultaneous MJPEG streams at 720p, 10 FPS
- ✅ Real-time connection status indicators
- ✅ Manual snapshot capture functionality
- ✅ Responsive 2x2 grid layout
- ✅ System uptime > 95% during testing

### 2.2 Week-by-Week Breakdown

#### Week 1: Project Foundation & Environment Setup
**Focus:** Development environment and core infrastructure

**Deliverables:**
- Project structure following `/docs/development_guide_mjpeg.md`
- Node.js server with Express.js framework
- Configuration system reading from `/config` file
- Basic logging and error handling
- Git repository initialization

**Technical Tasks:**
```bash
# Project structure
server/
├── app.js                 # Main server entry point
├── routes/
│   ├── stream.js          # MJPEG streaming endpoints
│   └── api.js             # API routes placeholder
├── services/
│   ├── mjpegStreamer.js   # Core streaming service
│   ├── cameraService.js   # Camera configuration management
│   └── configLoader.js    # Config file parser
├── utils/
│   ├── jpegParser.js      # JPEG frame extraction class
│   └── ffmpegManager.js   # FFmpeg process management
└── middleware/
    ├── auth.js            # Authentication middleware
    └── errorHandler.js    # Global error handling
```

**Key Implementation:**
- Environment setup with all dependencies
- Config file parsing for camera settings
- Basic Express.js server structure
- Development tools (nodemon, debugging setup)

#### Week 2: MJPEG Streaming Core Implementation
**Focus:** Core video streaming functionality

**Deliverables:**
- JPEGFrameParser class for frame extraction
- FFmpeg integration with RTSP to MJPEG conversion
- Single camera streaming endpoint
- Multipart HTTP response handling

**Technical Implementation:**
```javascript
// Core streaming components
class JPEGFrameParser {
  constructor() {
    this.buffer = Buffer.alloc(0);
    this.maxBufferSize = 1024 * 1024; // 1MB limit
  }

  addData(chunk) {
    // JPEG frame extraction logic
    // SOI (0xFFD8) to EOI (0xFFD9) detection
  }
}

// FFmpeg configuration for optimal performance
const ffmpegParams = [
  '-fflags', '+genpts',
  '-rtsp_transport', 'tcp',
  '-i', CAMERA_RTSP_URL,
  '-c:v', 'mjpeg',
  '-pix_fmt', 'yuvj420p',
  '-q:v', '5',
  '-r', '10',
  '-vf', 'scale=1280:720',
  '-an',
  '-f', 'mjpeg',
  '-'
];
```

**Testing Criteria:**
- Single camera stream works consistently
- Frame rate stable at 10 FPS
- Memory usage < 100MB for single stream
- Automatic reconnection on camera disconnect

#### Week 3: Multi-Camera Support & Grid Implementation
**Focus:** Expand to 4-camera support

**Deliverables:**
- 4 simultaneous MJPEG streams (`/stream/camera1` to `/stream/camera4`)
- Camera configuration loading from `/config` file
- Connection status monitoring for all cameras
- Basic client connection management

**API Endpoints:**
```javascript
// Streaming endpoints
GET /stream/camera1    // Top-left camera
GET /stream/camera2    // Top-right camera
GET /stream/camera3    // Bottom-left camera
GET /stream/camera4    // Bottom-right camera

// Status endpoints
GET /api/cameras/status      // Real-time connection status
GET /api/cameras/config      // Camera configurations
```

**Performance Requirements:**
- 4 streams at 720p, 10 FPS each
- Total bandwidth: ~2-4 Mbps
- Memory usage: < 300MB for 4 streams
- CPU usage: < 50% on target hardware

#### Week 4: Frontend Development - 2x2 Grid Interface
**Focus:** User interface implementation

**Deliverables:**
- Responsive 2x2 camera grid layout
- TALOS branding and navigation structure
- Real-time status indicators
- Basic error handling and reconnection

**Frontend Structure:**
```html
<!DOCTYPE html>
<html>
<head>
    <title>TALOS Security Management</title>
    <link rel="stylesheet" href="css/styles.css">
</head>
<body>
    <div class="talos-container">
        <nav class="sidebar">
            <div class="brand">TALOS</div>
            <ul class="nav-menu">
                <li class="active">Live View</li>
                <li class="disabled">Patrol</li>
            </ul>
        </nav>

        <main class="content">
            <header class="page-header">
                <h1>Live View</h1>
            </header>

            <div class="camera-grid">
                <div class="camera-feed" id="camera1">
                    <img src="/stream/camera1" alt="Main Entrance">
                    <div class="camera-info">
                        <span class="camera-name">Main Entrance</span>
                        <span class="status online">●</span>
                    </div>
                </div>
                <!-- Repeat for cameras 2-4 -->
            </div>
        </main>
    </div>

    <script src="js/liveView.js"></script>
</body>
</html>
```

**CSS Framework:**
- CSS Grid for 2x2 layout
- Responsive design (mobile-first approach)
- TALOS brand colors and typography
- Status indicator styling

#### Week 5: Manual Snapshot & Error Handling
**Focus:** User interaction features and robustness

**Deliverables:**
- Manual snapshot capture for each camera
- Automatic error recovery and reconnection
- Client connection management
- Performance monitoring and logging

**Snapshot Implementation:**
```javascript
// Snapshot capture endpoint
POST /api/cameras/snapshot
{
  "cameraId": "camera1",
  "quality": "high"
}

// Response
{
  "success": true,
  "filename": "snapshot_camera1_20240122_143022.jpg",
  "path": "/data/images/snapshot_camera1_20240122_143022.jpg",
  "timestamp": "2024-01-22T14:30:22Z"
}
```

**Error Handling Features:**
- FFmpeg process auto-restart on crashes
- Client disconnect detection and cleanup
- Network timeout handling
- Graceful degradation when cameras offline

#### Week 6: Testing, Documentation & Phase 1 Deployment
**Focus:** System validation and preparation for Phase 2

**Deliverables:**
- Comprehensive testing suite
- Performance benchmarking
- System documentation
- Phase 1 deployment package

**Testing Checklist:**
- [ ] Load testing: 10 concurrent users
- [ ] Stress testing: Camera disconnect/reconnect scenarios
- [ ] Performance testing: Latency < 1 second
- [ ] Memory leak testing: 24-hour continuous operation
- [ ] Cross-browser compatibility testing
- [ ] Network failure recovery testing

**Phase 1 Acceptance Criteria:**
- ✅ 4 camera streams operational simultaneously
- ✅ 2x2 grid interface fully functional
- ✅ Manual snapshot capture working
- ✅ System stability > 95% uptime over 48 hours
- ✅ Memory usage stable under 400MB
- ✅ All cameras auto-reconnect after network issues

---

## 3. Phase 2: AI-Powered Patrol System (6-8 Weeks)

### 3.1 Phase 2 Objectives

**Primary Goals:**
- Implement AI-powered checklist generation using GPT-4 Vision
- Build patrol execution system with image capture and analysis
- Create patrol results interface with AI assessments
- Develop data management and export capabilities

**Success Criteria:**
- ✅ AI checklist generation based on camera locations
- ✅ Manual patrol execution with "Execute Patrol" button
- ✅ GPT-4 Vision analysis of captured images
- ✅ Structured patrol reports with confidence scores
- ✅ Data export functionality (PDF/CSV)

### 3.2 Week-by-Week Breakdown

#### Week 7: AI Integration Foundation
**Focus:** OpenAI GPT-4 Vision integration setup

**Deliverables:**
- OpenAI API integration with GPT-4 Vision
- Configuration system for multiple LLM providers
- Basic prompt engineering for security analysis
- Image preprocessing pipeline

**Technical Implementation:**
```javascript
// AI Service Architecture
class LLMService {
  constructor(config) {
    this.provider = config.LLM_PROVIDER;
    this.model = config.LLM_MODEL;
    this.apiKey = config.LLM_API_KEY;
  }

  async generateChecklist(cameraLocations) {
    const prompt = `
    Generate a security patrol checklist for these camera locations:
    ${cameraLocations.map(cam => `- ${cam.name}: ${cam.location}`).join('\n')}

    Create specific, actionable security inspection points for each location.
    `;

    return await this.callLLM(prompt);
  }

  async analyzePatrolImage(image, checklistItems, cameraContext) {
    // Vision analysis implementation
  }
}
```

**API Configuration:**
```javascript
// Multi-provider LLM support
const llmProviders = {
  openai: {
    baseURL: 'https://api.openai.com/v1',
    model: 'gpt-4-vision-preview'
  },
  anthropic: {
    baseURL: 'https://api.anthropic.com',
    model: 'claude-3-vision'
  },
  ollama: {
    baseURL: 'http://localhost:11434',
    model: 'llava:13b'
  }
};
```

#### Week 8: Patrol Creation Interface & Wizard
**Focus:** User interface for patrol setup

**Deliverables:**
- Multi-step patrol creation wizard
- AI checklist generation interface
- Patrol scheduling and configuration
- Draft save functionality

**Patrol Creation Workflow:**
```javascript
// Step 1: Basic Information
{
  name: "Security Patrol",
  schedule: "Daily 08:00",
  reportFormat: "Report-template",
  surveyType: "Security Survey",
  description: "Routine security inspection"
}

// Step 2: AI Checklist Generation
{
  aiEnabled: true,
  smartPatrol: true,
  customItems: [],
  generatedItems: [] // AI-generated checklist
}

// Step 3: Configuration & Deployment
{
  cameras: ["camera1", "camera2", "camera3", "camera4"],
  executionType: "manual", // Phase 2 only manual
  enabled: true
}
```

**Frontend Components:**
- Modal-based wizard interface
- Progressive disclosure design
- AI configuration panel
- Real-time checklist preview

#### Week 9: AI Checklist Generation System
**Focus:** Intelligent checklist creation

**Deliverables:**
- Context-aware checklist generation
- Location-specific security questions
- Template management system
- Checklist optimization algorithms

**AI Prompt Engineering:**
```javascript
const checklistPrompts = {
  generation: `
    You are a security expert creating patrol checklists.

    Camera Locations:
    ${cameras.map(cam => `${cam.name} (${cam.location})`).join('\n')}

    Generate 8-12 specific, actionable security inspection points.
    Focus on:
    - Physical security (doors, windows, barriers)
    - Personnel activity (authorized access, suspicious behavior)
    - Equipment status (lighting, alarms, cameras)
    - Environmental factors (visibility, obstacles)

    Format each item as: [Location] - [Specific task/question]
  `,

  optimization: `
    Review this existing checklist and suggest improvements:
    ${existingItems.join('\n')}

    Based on recent patrol findings:
    ${recentFindings.join('\n')}

    Suggest additions, modifications, or removals to improve effectiveness.
  `
};
```

**Database Schema:**
```sql
-- AI-Generated Checklists
CREATE TABLE checklists (
    id INTEGER PRIMARY KEY,
    name VARCHAR(255),
    ai_generated BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    optimized_at TIMESTAMP,
    usage_count INTEGER DEFAULT 0
);

CREATE TABLE checklist_items (
    id INTEGER PRIMARY KEY,
    checklist_id INTEGER,
    description TEXT NOT NULL,
    location VARCHAR(100),
    priority VARCHAR(20) DEFAULT 'medium',
    ai_confidence DECIMAL(3,2),
    FOREIGN KEY (checklist_id) REFERENCES checklists(id)
);
```

#### Week 10: Patrol Execution Engine
**Focus:** Core patrol execution functionality

**Deliverables:**
- Manual patrol trigger system
- High-resolution image capture
- Synchronized multi-camera snapshots
- Patrol session management

**Execution Flow:**
```javascript
// Patrol Execution API
POST /api/patrols/{id}/execute
{
  "executionType": "manual",
  "cameras": ["camera1", "camera2", "camera3", "camera4"],
  "quality": "high",
  "timestamp": "2024-01-22T14:30:00Z"
}

// Execution Process
class PatrolExecution {
  async execute(patrolId, options) {
    // 1. Validate patrol configuration
    const patrol = await this.getPatrol(patrolId);

    // 2. Capture images from selected cameras
    const images = await this.captureImages(options.cameras);

    // 3. Store images with metadata
    const imagePaths = await this.storeImages(images, patrolId);

    // 4. Trigger AI analysis
    const analysis = await this.analyzeImages(imagePaths, patrol.checklist);

    // 5. Generate patrol report
    const report = await this.generateReport(analysis, patrol);

    return { executionId, images: imagePaths, analysis, report };
  }
}
```

**Image Capture System:**
```javascript
// High-resolution snapshot capture
async capturePatrolImages(cameraIds) {
  const captures = await Promise.all(
    cameraIds.map(async (cameraId) => {
      const ffmpegParams = [
        '-i', getCameraRTSPUrl(cameraId),
        '-vframes', '1',           // Single frame
        '-q:v', '2',               // High quality
        '-vf', 'scale=1920:1080',  // Full HD
        '-f', 'image2',
        'pipe:1'
      ];

      return await captureFrame(ffmpegParams, cameraId);
    })
  );

  return captures;
}
```

#### Week 11: AI Vision Analysis Implementation
**Focus:** GPT-4 Vision integration for patrol analysis

**Deliverables:**
- Image analysis pipeline with GPT-4 Vision
- Contextual security assessment
- Confidence scoring system
- Structured analysis results

**Vision Analysis System:**
```javascript
class VisionAnalysisService {
  async analyzePatrolImages(images, checklistItems, cameraContext) {
    const analyses = [];

    for (const image of images) {
      const analysis = await this.analyzeImage({
        image: image.buffer,
        camera: image.cameraId,
        location: cameraContext[image.cameraId].location,
        checklist: checklistItems,
        timestamp: image.timestamp
      });

      analyses.push(analysis);
    }

    return this.consolidateAnalyses(analyses);
  }

  async analyzeImage({ image, camera, location, checklist, timestamp }) {
    const prompt = `
    Analyze this security camera image from: ${location}

    Patrol Checklist Items:
    ${checklist.map((item, i) => `${i+1}. ${item.description}`).join('\n')}

    Provide analysis in JSON format:
    {
      "checklistAssessment": [
        {
          "itemId": 1,
          "status": "pass|fail|attention",
          "confidence": 0.95,
          "observation": "Detailed observation",
          "recommendation": "Action needed if any"
        }
      ],
      "securityAssessment": {
        "overallStatus": "secure|concern|alert",
        "riskLevel": "low|medium|high",
        "anomalies": ["List any unusual observations"],
        "recommendations": ["Action items for security team"]
      },
      "incidentLevel": "routine|minor|major|critical",
      "assetType": "Classification of observed elements"
    }
    `;

    return await this.llmService.analyzeWithVision(image, prompt);
  }
}
```

**Analysis Response Format:**
```json
{
  "executionId": "patrol_20240122_143000",
  "timestamp": "2024-01-22T14:30:00Z",
  "overallStatus": "completed",
  "summary": {
    "totalItems": 12,
    "passedItems": 10,
    "failedItems": 1,
    "attentionItems": 1,
    "riskLevel": "low",
    "confidence": 0.92
  },
  "cameraAnalyses": [
    {
      "cameraId": "camera1",
      "location": "Main Entrance",
      "imagePath": "/data/images/patrol_20240122_143000_camera1.jpg",
      "analysis": {
        "checklistResults": [...],
        "securityFindings": [...],
        "recommendations": [...]
      }
    }
  ]
}
```

#### Week 12: Patrol Results Interface
**Focus:** User interface for viewing patrol results

**Deliverables:**
- Detail patrol point modal interface
- AI analysis visualization
- Image viewer with annotations
- Patrol tracking system

**Results Interface Components:**
```html
<!-- Detail Patrol Point Modal -->
<div class="modal-overlay" id="patrolDetailModal">
  <div class="modal-content">
    <header class="modal-header">
      <h2>Detail Patrol Point</h2>
      <span class="patrol-id">#SystemCode4200001</span>
    </header>

    <div class="modal-body">
      <!-- High-resolution image display -->
      <div class="image-viewer">
        <img id="patrolImage" src="" alt="Patrol Evidence">
        <div class="image-metadata">
          <span class="timestamp">2024-01-22 14:30:22</span>
          <span class="camera-name">Main Entrance</span>
        </div>
      </div>

      <!-- AI Analysis Results -->
      <div class="analysis-results">
        <div class="assessment-grid">
          <div class="assessment-item">
            <label>Incident Level</label>
            <span class="value routine">Routine</span>
          </div>
          <div class="assessment-item">
            <label>Asset Type</label>
            <span class="value">Security Infrastructure</span>
          </div>
          <div class="assessment-item">
            <label>Risk Assessment</label>
            <span class="value low">Low Risk</span>
          </div>
        </div>

        <!-- Detailed findings -->
        <div class="findings-section">
          <h3>Security Assessment</h3>
          <div class="checklist-results">
            <!-- AI analysis results for each checklist item -->
          </div>
        </div>
      </div>
    </div>
  </div>
</div>
```

**JavaScript Interaction:**
```javascript
class PatrolResultsViewer {
  async loadPatrolDetails(patrolId) {
    const response = await fetch(`/api/patrols/${patrolId}/results`);
    const data = await response.json();

    this.displayPatrolImages(data.images);
    this.renderAnalysisResults(data.analysis);
    this.updatePatrolMetadata(data.metadata);
  }

  renderAnalysisResults(analysis) {
    const container = document.getElementById('analysisContainer');

    // Render checklist assessment
    analysis.checklistAssessment.forEach(item => {
      const element = this.createChecklistItem(item);
      container.appendChild(element);
    });

    // Render security assessment
    this.renderSecurityAssessment(analysis.securityAssessment);
  }
}
```

#### Week 13: Data Management & Export System
**Focus:** Patrol history and reporting features

**Deliverables:**
- Patrol data table interface
- Search and filtering capabilities
- PDF/CSV export functionality
- Performance analytics

**Data Table Implementation:**
```javascript
// Patrol History API
GET /api/patrols/history?page=1&limit=20&sort=date&order=desc

// Response format
{
  "data": [
    {
      "id": "patrol_20240122_143000",
      "name": "Daily Security Patrol",
      "location": "All Areas",
      "type": "Security Survey",
      "date": "2024-01-22T14:30:00Z",
      "status": "completed",
      "thumbnail": "/data/images/thumbnails/patrol_20240122_143000.jpg",
      "settings": {
        "cameras": 4,
        "checklist_items": 12,
        "ai_enabled": true
      }
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "hasMore": true
  }
}
```

**Export System:**
```javascript
// PDF Export
POST /api/patrols/export/pdf
{
  "patrolIds": ["patrol_20240122_143000", "patrol_20240121_143000"],
  "includeImages": true,
  "includeAnalysis": true,
  "format": "detailed"
}

// CSV Export
POST /api/patrols/export/csv
{
  "dateRange": {
    "start": "2024-01-01",
    "end": "2024-01-31"
  },
  "fields": ["date", "status", "risk_level", "findings_count"]
}
```

**Data Table Interface:**
```html
<div class="patrol-data-table">
  <header class="table-header">
    <h1>Patrol Data</h1>
    <div class="table-controls">
      <input type="search" placeholder="Search patrols...">
      <button class="export-btn">Export</button>
    </div>
  </header>

  <table class="data-table">
    <thead>
      <tr>
        <th sortable="name">Name</th>
        <th sortable="location">Location</th>
        <th sortable="type">Type</th>
        <th sortable="date">Date</th>
        <th sortable="status">Status</th>
        <th>Settings</th>
      </tr>
    </thead>
    <tbody id="patrolTableBody">
      <!-- Dynamic content loaded via JavaScript -->
    </tbody>
  </table>

  <footer class="table-footer">
    <div class="pagination-controls">
      <!-- Pagination buttons -->
    </div>
  </footer>
</div>
```

#### Week 14: Testing, Integration & Phase 2 Deployment
**Focus:** System integration and production readiness

**Deliverables:**
- End-to-end testing suite
- Performance optimization
- Security hardening
- Production deployment guide

**Integration Testing:**
```javascript
// E2E Test Suite
describe('TALOS Patrol System E2E', () => {
  test('Complete patrol workflow', async () => {
    // 1. Create new patrol with AI checklist
    const patrol = await createPatrol({
      name: 'Test Security Patrol',
      aiEnabled: true
    });

    // 2. Generate AI checklist
    const checklist = await generateChecklist(patrol.id);
    expect(checklist.items.length).toBeGreaterThan(8);

    // 3. Execute patrol manually
    const execution = await executePatrol(patrol.id);
    expect(execution.images.length).toBe(4);

    // 4. Verify AI analysis
    const analysis = await getPatrolAnalysis(execution.id);
    expect(analysis.confidence).toBeGreaterThan(0.7);

    // 5. Export patrol report
    const report = await exportPatrolPDF(execution.id);
    expect(report.success).toBe(true);
  });
});
```

**Performance Benchmarks:**
- AI analysis completion: < 30 seconds per patrol
- Checklist generation: < 10 seconds
- Image capture: < 5 seconds for 4 cameras
- Report generation: < 15 seconds
- Memory usage: < 512MB during patrol execution

**Security Hardening:**
- JWT token authentication
- API rate limiting
- Input validation and sanitization
- HTTPS enforcement (production)
- File upload restrictions
- SQL injection prevention

---

## 4. Technical Architecture

### 4.1 Backend Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    TALOS Backend Services                   │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────┐  │
│  │   HTTP Server   │  │  MJPEG Stream   │  │ AI Service  │  │
│  │   (Express.js)  │  │    Service      │  │ (GPT-4 V)   │  │
│  │                 │  │                 │  │             │  │
│  │ • REST API      │  │ • FFmpeg Mgmt   │  │ • Checklist │  │
│  │ • Authentication│  │ • Frame Parser  │  │ • Analysis  │  │
│  │ • File Serving  │  │ • Client Mgmt   │  │ • Reporting │  │
│  └─────────────────┘  └─────────────────┘  └─────────────┘  │
│           │                     │                   │       │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────┐  │
│  │   Camera Mgmt   │  │   Patrol Mgmt   │  │   Storage   │  │
│  │   Service       │  │    Service      │  │   Service   │  │
│  │                 │  │                 │  │             │  │
│  │ • Config Load   │  │ • Schedule Mgmt │  │ • SQLite DB │  │
│  │ • Status Check  │  │ • Execution     │  │ • File Mgmt │  │
│  │ • RTSP Validate │  │ • History       │  │ • Exports   │  │
│  └─────────────────┘  └─────────────────┘  └─────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

### 4.2 MJPEG Streaming Pipeline

Following the proven methodology from `/docs/development_guide_mjpeg.md`:

```
[RTSP Camera] → [FFmpeg Process] → [JPEG Parser] → [HTTP Stream] → [Browser]
      ↓               ↓                ↓               ↓            ↓
   Camera 1-4    MJPEG Conversion   Frame Extract   Multipart    2x2 Grid
   720p/10fps    Quality=5          SOI/EOI         Response     Display
```

**Key Components:**

1. **JPEGFrameParser Class**
```javascript
class JPEGFrameParser {
  constructor() {
    this.buffer = Buffer.alloc(0);
    this.maxBufferSize = 1024 * 1024; // 1MB limit
  }

  addData(chunk) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    const frames = [];

    while (true) {
      const startIndex = this.buffer.indexOf(Buffer.from([0xFF, 0xD8]));
      if (startIndex === -1) break;

      const endIndex = this.buffer.indexOf(Buffer.from([0xFF, 0xD9]), startIndex + 2);
      if (endIndex === -1) break;

      frames.push(this.buffer.slice(startIndex, endIndex + 2));
      this.buffer = this.buffer.slice(endIndex + 2);
    }

    return frames;
  }
}
```

2. **FFmpeg Configuration**
```javascript
const ffmpegParams = [
  '-fflags', '+genpts',        // Generate timestamps
  '-rtsp_transport', 'tcp',    // TCP for reliability
  '-i', RTSP_URL,              // Camera input
  '-c:v', 'mjpeg',             // MJPEG output
  '-pix_fmt', 'yuvj420p',      // JPEG color space
  '-q:v', '5',                 // Quality (1-31, lower=better)
  '-r', '10',                  // 10 FPS for patrol use
  '-vf', 'scale=1280:720',     // 720p resolution
  '-an',                       // No audio
  '-f', 'mjpeg',               // MJPEG format
  '-'                          // Output to stdout
];
```

### 4.3 AI Integration Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                   AI Processing Pipeline                    │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│ Input: Camera Config → AI Checklist Generator               │
│        + Locations     • Context Analysis                   │
│                       • Security Focus                     │
│                       • Template Creation                  │
│                                                             │
│ Input: Patrol Images → AI Vision Analyzer                  │
│        + Checklist     • GPT-4 Vision API                 │
│        + Context       • Multi-image Processing           │
│                       • Confidence Scoring                │
│                                                             │
│ Output: Structured   → Report Generator                     │
│         Analysis       • Natural Language                  │
│                       • Action Items                       │
│                       • Risk Assessment                    │
└─────────────────────────────────────────────────────────────┘
```

**AI Service Implementation:**
```javascript
class AIPatrolService {
  async generateChecklist(cameras) {
    const context = cameras.map(cam => ({
      name: cam.name,
      location: cam.location,
      type: this.categorizeLocation(cam.location)
    }));

    const prompt = this.buildChecklistPrompt(context);
    const response = await this.llmService.complete(prompt);

    return this.parseChecklistResponse(response);
  }

  async analyzePatrolImages(images, checklist, context) {
    const analyses = [];

    for (const image of images) {
      const analysis = await this.analyzeImage({
        image: image.buffer,
        checklist: checklist,
        camera: context[image.cameraId],
        timestamp: image.timestamp
      });

      analyses.push(analysis);
    }

    return this.consolidateAnalyses(analyses);
  }
}
```

### 4.4 Database Design

```sql
-- Core Tables
CREATE TABLE patrols (
    id VARCHAR(20) PRIMARY KEY,        -- #SystemCode4200001 format
    name VARCHAR(255) NOT NULL,
    schedule VARCHAR(100),
    report_format VARCHAR(50),
    survey_type VARCHAR(100),
    description TEXT,
    ai_enabled BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(20) DEFAULT 'draft'
);

CREATE TABLE checklists (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    patrol_id VARCHAR(20),
    name VARCHAR(255),
    ai_generated BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (patrol_id) REFERENCES patrols(id)
);

CREATE TABLE checklist_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    checklist_id INTEGER,
    description TEXT NOT NULL,
    location VARCHAR(100),
    priority VARCHAR(20) DEFAULT 'medium',
    ai_confidence DECIMAL(3,2),
    order_index INTEGER,
    FOREIGN KEY (checklist_id) REFERENCES checklists(id)
);

CREATE TABLE patrol_executions (
    id VARCHAR(30) PRIMARY KEY,       -- patrol_20240122_143000
    patrol_id VARCHAR(20),
    execution_type VARCHAR(20) DEFAULT 'manual',
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP,
    status VARCHAR(20) DEFAULT 'running',
    image_count INTEGER DEFAULT 0,
    FOREIGN KEY (patrol_id) REFERENCES patrols(id)
);

CREATE TABLE captured_images (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    execution_id VARCHAR(30),
    camera_id VARCHAR(20),
    camera_name VARCHAR(100),
    file_path VARCHAR(500),
    file_size INTEGER,
    resolution VARCHAR(20),
    captured_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (execution_id) REFERENCES patrol_executions(id)
);

CREATE TABLE ai_analyses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    execution_id VARCHAR(30),
    image_id INTEGER,
    incident_level VARCHAR(50),
    asset_type VARCHAR(100),
    risk_assessment VARCHAR(50),
    overall_confidence DECIMAL(3,2),
    analysis_data JSON,              -- Full AI response
    processed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (execution_id) REFERENCES patrol_executions(id),
    FOREIGN KEY (image_id) REFERENCES captured_images(id)
);

CREATE TABLE security_findings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    analysis_id INTEGER,
    checklist_item_id INTEGER,
    finding_type VARCHAR(50),
    status VARCHAR(20),              -- pass, fail, attention
    confidence DECIMAL(3,2),
    observation TEXT,
    recommendation TEXT,
    action_required BOOLEAN DEFAULT false,
    FOREIGN KEY (analysis_id) REFERENCES ai_analyses(id),
    FOREIGN KEY (checklist_item_id) REFERENCES checklist_items(id)
);

-- Indexes for performance
CREATE INDEX idx_patrols_status ON patrols(status);
CREATE INDEX idx_executions_patrol ON patrol_executions(patrol_id);
CREATE INDEX idx_executions_date ON patrol_executions(started_at);
CREATE INDEX idx_images_execution ON captured_images(execution_id);
CREATE INDEX idx_analyses_execution ON ai_analyses(execution_id);
CREATE INDEX idx_findings_analysis ON security_findings(analysis_id);
```

---

## 5. API Endpoint Specifications

### 5.1 Live View Endpoints

```javascript
// MJPEG Streaming (2x2 Grid)
GET /stream/camera1              // Top-left camera MJPEG stream
GET /stream/camera2              // Top-right camera MJPEG stream
GET /stream/camera3              // Bottom-left camera MJPEG stream
GET /stream/camera4              // Bottom-right camera MJPEG stream

// Camera Management
GET /api/cameras/status          // Real-time connection status
Response: {
  "camera1": { "online": true, "lastSeen": "2024-01-22T14:30:00Z" },
  "camera2": { "online": true, "lastSeen": "2024-01-22T14:30:00Z" },
  "camera3": { "online": false, "lastSeen": "2024-01-22T14:25:00Z" },
  "camera4": { "online": true, "lastSeen": "2024-01-22T14:30:00Z" }
}

GET /api/cameras/config          // Camera configurations from /config
Response: {
  "cameras": [
    {
      "id": "camera1",
      "name": "Main Entrance",
      "location": "Front entrance lobby area",
      "rtspUrl": "rtsp://admin:***@192.168.1.100:554/stream1"
    }
  ]
}

POST /api/cameras/snapshot       // Manual snapshot capture
Request: {
  "cameraId": "camera1",
  "quality": "high"
}
Response: {
  "success": true,
  "filename": "snapshot_camera1_20240122_143022.jpg",
  "path": "/data/images/snapshots/snapshot_camera1_20240122_143022.jpg",
  "timestamp": "2024-01-22T14:30:22Z"
}
```

### 5.2 Patrol Management Endpoints

```javascript
// Patrol CRUD Operations
GET /api/patrols                 // List all patrols
GET /api/patrols/{id}           // Get specific patrol
POST /api/patrols               // Create new patrol
PUT /api/patrols/{id}           // Update patrol
DELETE /api/patrols/{id}        // Delete patrol

// Patrol Creation Workflow
POST /api/patrols/create        // Multi-step patrol creation
Request: {
  "step": 1,
  "data": {
    "name": "Daily Security Patrol",
    "schedule": "Daily 08:00",
    "reportFormat": "Report-template",
    "surveyType": "Security Survey",
    "description": "Routine security inspection"
  }
}

GET /api/patrols/templates      // Available report templates
Response: {
  "templates": [
    "Report-template",
    "Security-Assessment",
    "Incident-Report",
    "Compliance-Check"
  ]
}

// AI Checklist Generation
POST /api/ai/generate-checklist // Generate AI checklist
Request: {
  "patrolId": "patrol_001",
  "cameras": ["camera1", "camera2", "camera3", "camera4"],
  "focusAreas": ["access_control", "perimeter_security", "equipment_status"]
}
Response: {
  "checklistId": "checklist_001",
  "items": [
    {
      "id": 1,
      "description": "Verify main entrance door locks and access control system",
      "location": "Main Entrance",
      "priority": "high",
      "aiConfidence": 0.95
    },
    {
      "id": 2,
      "description": "Check parking lot lighting and visibility conditions",
      "location": "Parking Lot",
      "priority": "medium",
      "aiConfidence": 0.88
    }
  ],
  "generatedAt": "2024-01-22T14:30:00Z"
}

// Draft Management
POST /api/patrols/draft         // Save patrol draft
PUT /api/patrols/{id}/draft     // Update draft
POST /api/patrols/{id}/deploy   // Deploy patrol (make active)
```

### 5.3 Patrol Execution Endpoints

```javascript
// Manual Patrol Execution
POST /api/patrols/{id}/execute  // Start manual patrol execution
Request: {
  "executionType": "manual",
  "cameras": ["camera1", "camera2", "camera3", "camera4"],
  "captureSettings": {
    "quality": "high",
    "resolution": "1920x1080"
  }
}
Response: {
  "executionId": "patrol_20240122_143000",
  "status": "running",
  "startedAt": "2024-01-22T14:30:00Z",
  "estimatedDuration": 60
}

GET /api/patrols/executions/{id}/status  // Check execution status
Response: {
  "executionId": "patrol_20240122_143000",
  "status": "completed",
  "progress": {
    "step": "ai_analysis",
    "percentage": 85,
    "currentCamera": "camera3"
  }
}

GET /api/patrols/executions/{id}/results // Get execution results
Response: {
  "executionId": "patrol_20240122_143000",
  "patrolId": "patrol_001",
  "summary": {
    "status": "completed",
    "overallRisk": "low",
    "passedItems": 10,
    "failedItems": 1,
    "attentionItems": 1,
    "confidence": 0.92
  },
  "images": [
    {
      "cameraId": "camera1",
      "path": "/data/images/patrol_20240122_143000_camera1.jpg",
      "capturedAt": "2024-01-22T14:30:15Z"
    }
  ],
  "analysis": {
    "incidentLevel": "routine",
    "assetType": "security_infrastructure",
    "riskAssessment": "low",
    "findings": [...],
    "recommendations": [...]
  }
}

// Image Management
GET /api/patrols/executions/{id}/images     // Get captured images
GET /api/patrols/executions/{id}/images/{imageId}  // Get specific image
```

### 5.4 AI Analysis Endpoints

```javascript
// AI Vision Analysis
POST /api/ai/analyze-images     // Analyze patrol images
Request: {
  "executionId": "patrol_20240122_143000",
  "images": [
    {
      "cameraId": "camera1",
      "imagePath": "/data/images/patrol_20240122_143000_camera1.jpg",
      "context": {
        "location": "Main Entrance",
        "checklistItems": [...]
      }
    }
  ]
}
Response: {
  "analysisId": "analysis_001",
  "status": "completed",
  "results": [
    {
      "cameraId": "camera1",
      "checklistAssessment": [
        {
          "itemId": 1,
          "status": "pass",
          "confidence": 0.95,
          "observation": "Door locks appear secure and properly engaged",
          "recommendation": null
        }
      ],
      "securityAssessment": {
        "overallStatus": "secure",
        "riskLevel": "low",
        "anomalies": [],
        "recommendations": []
      }
    }
  ],
  "processedAt": "2024-01-22T14:31:30Z"
}

// Analysis History
GET /api/ai/analyses            // List AI analyses
GET /api/ai/analyses/{id}       // Get specific analysis
```

### 5.5 Data Management Endpoints

```javascript
// Patrol History & Search
GET /api/patrols/history        // Paginated patrol history
Query Parameters:
  - page: Page number (default: 1)
  - limit: Results per page (default: 20, max: 100)
  - sort: Sort field (date, name, status, risk_level)
  - order: Sort order (asc, desc)
  - status: Filter by status (completed, running, failed)
  - dateRange: Filter by date range (start,end)
  - search: Text search in name/description

Response: {
  "data": [
    {
      "id": "patrol_20240122_143000",
      "name": "Daily Security Patrol",
      "location": "All Areas",
      "type": "Security Survey",
      "date": "2024-01-22T14:30:00Z",
      "status": "completed",
      "riskLevel": "low",
      "thumbnail": "/data/images/thumbnails/patrol_20240122_143000.jpg",
      "settings": {
        "cameras": 4,
        "checklistItems": 12,
        "aiEnabled": true
      }
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "hasMore": true,
    "nextCursor": "patrol_20240121_143000"
  }
}

// Export Functions
POST /api/patrols/export/pdf    // Export patrols to PDF
Request: {
  "patrolIds": ["patrol_20240122_143000"],
  "includeImages": true,
  "includeAnalysis": true,
  "format": "detailed",
  "dateRange": {
    "start": "2024-01-01",
    "end": "2024-01-31"
  }
}
Response: {
  "exportId": "export_001",
  "status": "processing",
  "estimatedTime": 30
}

GET /api/exports/{id}/status    // Check export status
GET /api/exports/{id}/download  // Download completed export

POST /api/patrols/export/csv    // Export patrols to CSV
Request: {
  "filters": {
    "dateRange": {"start": "2024-01-01", "end": "2024-01-31"},
    "status": "completed"
  },
  "fields": ["id", "name", "date", "status", "risk_level", "findings_count"]
}

// Bulk Operations
POST /api/patrols/bulk          // Bulk patrol operations
Request: {
  "operation": "delete",
  "patrolIds": ["patrol_001", "patrol_002"]
}

// Analytics
GET /api/analytics/summary      // Patrol analytics summary
Response: {
  "totalPatrols": 150,
  "completedPatrols": 142,
  "averageRiskLevel": "low",
  "topFindings": [
    {"type": "lighting_issue", "count": 12},
    {"type": "access_concern", "count": 8}
  ],
  "trends": {
    "daily": [...],
    "weekly": [...],
    "monthly": [...]
  }
}
```

### 5.6 Authentication & System Endpoints

```javascript
// Authentication
POST /api/auth/login           // User login
Request: {
  "username": "security_operator",
  "password": "secure_password"
}
Response: {
  "success": true,
  "token": "jwt_token_here",
  "user": {
    "id": "user_001",
    "username": "security_operator",
    "role": "operator",
    "permissions": ["live_view", "patrol_execute"]
  },
  "expiresAt": "2024-01-22T18:30:00Z"
}

POST /api/auth/logout          // User logout
GET /api/auth/verify           // Verify token validity
GET /api/auth/refresh          // Refresh JWT token

// System Management
GET /api/system/status         // System health check
Response: {
  "status": "healthy",
  "uptime": 86400,
  "version": "1.0.0",
  "services": {
    "mjpeg_streaming": "running",
    "ai_service": "running",
    "database": "running"
  },
  "cameras": {
    "online": 4,
    "offline": 0
  },
  "resources": {
    "memory": "245MB/512MB",
    "cpu": "23%",
    "disk": "12GB/50GB"
  }
}

GET /api/system/logs           // System logs
GET /api/system/config         // System configuration
POST /api/system/restart       // Restart services
```

---

## 6. Testing Strategies

### 6.1 Phase 1 Testing (Live View)

#### Unit Testing
```javascript
// MJPEG Frame Parser Tests
describe('JPEGFrameParser', () => {
  test('should extract complete JPEG frames', () => {
    const parser = new JPEGFrameParser();
    const mockData = Buffer.concat([
      Buffer.from([0xFF, 0xD8]), // SOI
      Buffer.from('image_data'),
      Buffer.from([0xFF, 0xD9]), // EOI
      Buffer.from([0xFF, 0xD8]), // Next frame SOI
      Buffer.from('partial_data')
    ]);

    const frames = parser.addData(mockData);
    expect(frames).toHaveLength(1);
    expect(frames[0][0]).toBe(0xFF);
    expect(frames[0][1]).toBe(0xD8);
  });
});

// Camera Service Tests
describe('CameraService', () => {
  test('should load camera config from file', () => {
    const service = new CameraService('/path/to/config');
    const cameras = service.getCameras();

    expect(cameras).toHaveLength(4);
    expect(cameras[0].name).toBe('Main Entrance');
  });
});
```

#### Integration Testing
```javascript
// MJPEG Streaming Integration
describe('MJPEG Streaming', () => {
  test('should stream MJPEG from all 4 cameras', async () => {
    const response1 = await request(app).get('/stream/camera1');
    const response2 = await request(app).get('/stream/camera2');
    const response3 = await request(app).get('/stream/camera3');
    const response4 = await request(app).get('/stream/camera4');

    expect(response1.headers['content-type']).toContain('multipart/x-mixed-replace');
    expect(response2.headers['content-type']).toContain('multipart/x-mixed-replace');
    expect(response3.headers['content-type']).toContain('multipart/x-mixed-replace');
    expect(response4.headers['content-type']).toContain('multipart/x-mixed-replace');
  });

  test('should handle camera disconnection gracefully', async () => {
    // Simulate camera disconnect
    await disconnectCamera('camera1');

    const response = await request(app).get('/api/cameras/status');
    expect(response.body.camera1.online).toBe(false);

    // Should auto-reconnect
    await wait(5000);
    const response2 = await request(app).get('/api/cameras/status');
    expect(response2.body.camera1.online).toBe(true);
  });
});
```

#### Performance Testing
```javascript
// Load Testing Script
const loadTest = async () => {
  const clients = [];

  // Simulate 10 concurrent viewers
  for (let i = 0; i < 10; i++) {
    const client = new WebSocket(`ws://localhost:3000/stream/camera${(i % 4) + 1}`);
    clients.push(client);
  }

  // Monitor for 5 minutes
  await wait(300000);

  // Verify all streams still active
  clients.forEach(client => {
    expect(client.readyState).toBe(WebSocket.OPEN);
  });
};
```

### 6.2 Phase 2 Testing (AI Patrol)

#### AI Service Testing
```javascript
// AI Checklist Generation
describe('AI Checklist Generation', () => {
  test('should generate relevant security checklist', async () => {
    const cameras = [
      { name: 'Main Entrance', location: 'Front entrance lobby area' },
      { name: 'Parking Lot', location: 'Main parking area and vehicle access' }
    ];

    const checklist = await aiService.generateChecklist(cameras);

    expect(checklist.items.length).toBeGreaterThan(8);
    expect(checklist.items.some(item => item.location === 'Main Entrance')).toBe(true);
    expect(checklist.items.some(item => item.description.includes('access'))).toBe(true);
  });
});

// AI Vision Analysis
describe('AI Vision Analysis', () => {
  test('should analyze patrol images correctly', async () => {
    const mockImage = fs.readFileSync('test/fixtures/patrol_image.jpg');
    const checklist = [
      { id: 1, description: 'Check door locks', location: 'Main Entrance' }
    ];

    const analysis = await aiService.analyzeImage({
      image: mockImage,
      checklist: checklist,
      camera: { name: 'Main Entrance', location: 'Front entrance lobby area' }
    });

    expect(analysis.checklistAssessment).toHaveLength(1);
    expect(analysis.checklistAssessment[0].confidence).toBeGreaterThan(0.7);
    expect(analysis.securityAssessment.riskLevel).toMatch(/low|medium|high/);
  });
});
```

#### End-to-End Testing
```javascript
// Complete Patrol Workflow
describe('Patrol E2E Workflow', () => {
  test('complete patrol creation and execution', async () => {
    // 1. Create patrol
    const patrol = await request(app)
      .post('/api/patrols')
      .send({
        name: 'Test Security Patrol',
        aiEnabled: true
      });

    expect(patrol.status).toBe(201);

    // 2. Generate AI checklist
    const checklist = await request(app)
      .post('/api/ai/generate-checklist')
      .send({
        patrolId: patrol.body.id,
        cameras: ['camera1', 'camera2']
      });

    expect(checklist.body.items.length).toBeGreaterThan(0);

    // 3. Execute patrol
    const execution = await request(app)
      .post(`/api/patrols/${patrol.body.id}/execute`)
      .send({
        cameras: ['camera1', 'camera2']
      });

    expect(execution.status).toBe(200);

    // 4. Wait for completion and verify results
    await waitForPatrolCompletion(execution.body.executionId);

    const results = await request(app)
      .get(`/api/patrols/executions/${execution.body.executionId}/results`);

    expect(results.body.status).toBe('completed');
    expect(results.body.analysis).toBeDefined();
    expect(results.body.images.length).toBe(2);
  });
});
```

### 6.3 System Testing

#### Security Testing
```javascript
// Authentication Testing
describe('Security', () => {
  test('should require authentication for protected routes', async () => {
    const response = await request(app).get('/api/patrols');
    expect(response.status).toBe(401);
  });

  test('should validate JWT tokens', async () => {
    const invalidToken = 'invalid.jwt.token';
    const response = await request(app)
      .get('/api/patrols')
      .set('Authorization', `Bearer ${invalidToken}`);

    expect(response.status).toBe(401);
  });

  test('should prevent unauthorized access to streams', async () => {
    const response = await request(app).get('/stream/camera1');
    expect(response.status).toBe(401);
  });
});

// Input Validation
describe('Input Validation', () => {
  test('should validate patrol creation input', async () => {
    const response = await request(app)
      .post('/api/patrols')
      .set('Authorization', `Bearer ${validToken}`)
      .send({
        name: '', // Invalid empty name
        schedule: 'invalid_schedule'
      });

    expect(response.status).toBe(400);
    expect(response.body.errors).toContain('name is required');
  });
});
```

#### Performance Benchmarks
```javascript
// Performance Testing
describe('Performance', () => {
  test('MJPEG latency should be < 1 second', async () => {
    const startTime = Date.now();

    const stream = request(app).get('/stream/camera1')
      .set('Authorization', `Bearer ${validToken}`);

    // Wait for first frame
    await new Promise(resolve => {
      stream.on('data', () => resolve());
    });

    const latency = Date.now() - startTime;
    expect(latency).toBeLessThan(1000);
  });

  test('AI analysis should complete < 30 seconds', async () => {
    const startTime = Date.now();

    const execution = await executeTestPatrol();
    await waitForPatrolCompletion(execution.id);

    const duration = Date.now() - startTime;
    expect(duration).toBeLessThan(30000);
  });
});
```

---

## 7. Success Criteria

### 7.1 Phase 1 Success Criteria

**Technical Requirements:**
- ✅ 4 simultaneous MJPEG streams at 720p, 10 FPS
- ✅ Sub-second latency (< 1 second) for live viewing
- ✅ 2x2 grid interface fully responsive
- ✅ Real-time connection status for all cameras
- ✅ Manual snapshot capture functionality
- ✅ System memory usage < 400MB during normal operation
- ✅ Automatic reconnection when cameras come back online

**User Experience:**
- ✅ Clean, intuitive TALOS-branded interface
- ✅ Immediate visual feedback for camera status
- ✅ Smooth video playback without stuttering
- ✅ Quick snapshot capture (< 3 seconds)
- ✅ Graceful handling of camera disconnections

**Reliability:**
- ✅ System uptime > 95% during testing period
- ✅ No memory leaks during 24-hour continuous operation
- ✅ Automatic recovery from FFmpeg process crashes
- ✅ Proper error handling and user feedback

### 7.2 Phase 2 Success Criteria

**AI Integration:**
- ✅ AI checklist generation completing in < 10 seconds
- ✅ Generated checklists contain 8-12 relevant security items
- ✅ AI analysis confidence scores > 70% average
- ✅ Vision analysis completing in < 30 seconds per patrol
- ✅ Natural language reports generated for all analyses

**Patrol Functionality:**
- ✅ Manual patrol execution via "Execute Patrol" button
- ✅ High-resolution image capture from selected cameras
- ✅ Structured patrol results with AI assessments
- ✅ Unique patrol ID tracking for all executions
- ✅ Complete patrol workflow from creation to results

**Data Management:**
- ✅ Patrol history table with sorting and filtering
- ✅ PDF export generation in < 15 seconds
- ✅ CSV export for data analysis
- ✅ Image thumbnails in data tables
- ✅ Search functionality across patrol records

**User Interface:**
- ✅ Multi-step patrol creation wizard
- ✅ Detail patrol point modal interface
- ✅ AI analysis visualization
- ✅ Status indicators and progress feedback
- ✅ Export controls and bulk operations

### 7.3 System-Wide Success Criteria

**Performance:**
- ✅ Support for 10 concurrent users
- ✅ API response times < 500ms for standard operations
- ✅ Database query performance < 100ms average
- ✅ File upload/download speeds appropriate for network
- ✅ System resource usage within defined limits

**Security:**
- ✅ JWT-based authentication working correctly
- ✅ API rate limiting preventing abuse
- ✅ Input validation on all endpoints
- ✅ Secure file storage and access controls
- ✅ HTTPS enforcement in production

**Scalability:**
- ✅ Database design supports growth to 1000+ patrols
- ✅ File storage system organized and efficient
- ✅ API endpoints designed for future expansion
- ✅ Code architecture supports additional features
- ✅ Configuration system flexible for different deployments

---

## 8. Risk Mitigation Strategies

### 8.1 Technical Risks

#### Risk: FFmpeg Process Instability
**Impact:** Video streams could fail unexpectedly
**Probability:** Medium
**Mitigation:**
- Implement automatic FFmpeg restart on process crash
- Add process health monitoring with heartbeat checks
- Use multiple FFmpeg instances for redundancy
- Configure process watchdog with maximum restart attempts
- Log detailed error information for troubleshooting

```javascript
// FFmpeg Process Management
class FFmpegManager {
  constructor(cameraId) {
    this.cameraId = cameraId;
    this.restartCount = 0;
    this.maxRestarts = 5;
    this.healthCheckInterval = 10000; // 10 seconds
  }

  startProcess() {
    this.process = spawn('ffmpeg', this.getParams());
    this.setupErrorHandling();
    this.startHealthCheck();
  }

  setupErrorHandling() {
    this.process.on('exit', (code) => {
      if (this.restartCount < this.maxRestarts) {
        setTimeout(() => this.startProcess(), 3000);
        this.restartCount++;
      } else {
        this.notifyFailure();
      }
    });
  }
}
```

#### Risk: AI API Rate Limiting or Failures
**Impact:** Patrol analysis could be delayed or fail
**Probability:** Medium
**Mitigation:**
- Implement exponential backoff for API retries
- Add request queuing for rate limit management
- Configure fallback to local AI models (Ollama)
- Cache analysis results to reduce API calls
- Implement partial analysis completion

```javascript
// AI Service with Fallback
class AIServiceWithFallback {
  async analyzeImage(image, context) {
    try {
      return await this.primaryAI.analyze(image, context);
    } catch (error) {
      if (this.isRateLimited(error)) {
        await this.waitForRateLimit();
        return await this.analyze(image, context);
      }

      // Fallback to local model
      return await this.fallbackAI.analyze(image, context);
    }
  }
}
```

#### Risk: Database Corruption or Performance Issues
**Impact:** Loss of patrol data and system degradation
**Probability:** Low
**Mitigation:**
- Implement automated daily database backups
- Use SQLite WAL mode for better concurrency
- Add database integrity checks
- Monitor query performance and optimize as needed
- Implement database repair procedures

### 8.2 Development Risks

#### Risk: AI Analysis Quality Below Expectations
**Impact:** Unreliable patrol results and user distrust
**Probability:** Medium
**Mitigation:**
- Implement confidence score thresholds
- Allow manual review and correction of AI results
- Continuously improve prompts based on results
- Provide confidence indicators to users
- Add human verification workflows for critical findings

#### Risk: Integration Complexity Between Components
**Impact:** Delays in development and deployment
**Probability:** Medium
**Mitigation:**
- Design clear API contracts between components
- Implement comprehensive integration testing
- Use standardized data formats (JSON schemas)
- Create mock services for independent development
- Maintain detailed documentation for all interfaces

#### Risk: Performance Issues with Multiple Concurrent Users
**Impact:** System slowdown and poor user experience
**Probability:** Medium
**Mitigation:**
- Implement load testing early in development
- Use connection pooling for database access
- Add caching layers for frequently accessed data
- Monitor system resources and set alerts
- Design horizontal scaling capabilities

### 8.3 Operational Risks

#### Risk: Camera Network Connectivity Issues
**Impact:** Loss of video feeds and inability to perform patrols
**Probability:** High
**Mitigation:**
- Implement robust reconnection logic
- Add network connectivity monitoring
- Provide clear status indicators for offline cameras
- Enable partial patrol execution with available cameras
- Create network troubleshooting documentation

#### Risk: Storage Space Exhaustion
**Impact:** System inability to store new patrol images and reports
**Probability:** Medium
**Mitigation:**
- Implement automatic cleanup of old files
- Add storage monitoring and alerts
- Compress images without quality loss
- Provide storage usage dashboard
- Create archive/export procedures for old data

```javascript
// Storage Management
class StorageManager {
  async cleanupOldFiles() {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - 30); // 30 days

    const oldFiles = await this.findFilesOlderThan(cutoffDate);

    for (const file of oldFiles) {
      if (await this.confirmNotReferenced(file)) {
        await this.archiveAndDelete(file);
      }
    }
  }

  async checkStorageSpace() {
    const usage = await this.getDiskUsage();
    if (usage > 0.85) { // 85% full
      await this.triggerCleanup();
      await this.notifyAdministrators();
    }
  }
}
```

### 8.4 Security Risks

#### Risk: Unauthorized Access to Camera Feeds
**Impact:** Security breach and privacy violations
**Probability:** Medium
**Mitigation:**
- Implement strong JWT-based authentication
- Use HTTPS for all communications
- Add session timeout and rotation
- Implement role-based access control
- Log all access attempts for audit

#### Risk: AI Analysis Data Exposure
**Impact:** Sensitive security information leaked
**Probability:** Low
**Mitigation:**
- Encrypt stored images and reports
- Use secure API communication with AI providers
- Implement data retention policies
- Add access logging and monitoring
- Regular security assessments

### 8.5 User Adoption Risks

#### Risk: Complex User Interface Reducing Adoption
**Impact:** Poor user acceptance and system underutilization
**Probability:** Low
**Mitigation:**
- Follow simple 2-menu navigation design
- Provide comprehensive user training
- Implement progressive disclosure for complex features
- Gather user feedback early and iterate
- Create user documentation and tutorials

#### Risk: AI Results Not Trusted by Security Staff
**Impact:** System bypass and manual processes preferred
**Probability:** Medium
**Mitigation:**
- Provide confidence scores and detailed explanations
- Allow manual override and annotation
- Show improvement over time through metrics
- Implement gradual rollout with pilot users
- Provide comparison with manual inspection results

---

## 9. Future Phase 3 Considerations (Deferred)

While not part of the immediate 10-14 week development plan, these features represent the natural evolution of the TALOS system:

### 9.1 Scheduled Patrol Automation
- **Cron-based Scheduling:** Automatic patrol execution at specified intervals
- **Smart Scheduling:** AI-optimized timing based on historical data
- **Calendar Integration:** Schedule patrols around events and shifts

### 9.2 Real-time Notifications
- **Instant Alerts:** Real-time notifications for critical findings
- **Multi-channel Delivery:** Email, SMS, push notifications
- **Escalation Procedures:** Automated escalation for unresponded alerts

### 9.3 Advanced Analytics
- **Trend Analysis:** Historical pattern recognition and reporting
- **Predictive Analytics:** AI-powered risk prediction
- **Performance Metrics:** System and security team performance tracking

### 9.4 Mobile Application
- **Remote Monitoring:** Mobile app for live view access
- **Patrol Management:** Mobile patrol creation and review
- **Push Notifications:** Real-time alerts on mobile devices

### 9.5 Integration Capabilities
- **Alarm Systems:** Integration with existing security alarms
- **Access Control:** Connection to door and gate control systems
- **Third-party VMS:** Integration with existing video management systems

---

## 10. Conclusion

The TALOS CCTV Patrol System development plan provides a structured approach to building a comprehensive security management solution. The two-phase approach ensures early delivery of core functionality while building toward advanced AI-powered capabilities.

**Key Success Factors:**
1. **Proven Technology Stack:** Building on established MJPEG streaming methodology
2. **Incremental Development:** Phase 1 provides immediate value while Phase 2 adds intelligence
3. **Clear Success Criteria:** Measurable goals for each phase ensure quality delivery
4. **Risk Mitigation:** Proactive identification and mitigation of potential issues
5. **Scalable Architecture:** Design supports future enhancements and growth

**Timeline Summary:**
- **Weeks 1-6:** Phase 1 - Live View Implementation
- **Weeks 7-14:** Phase 2 - AI Patrol System
- **Future:** Phase 3 - Advanced Features

The development plan balances ambition with practicality, ensuring the delivery of a production-ready system that meets the immediate needs of security operations while providing a foundation for future enhancements.

---

**Document Information:**
- **Version:** 1.0
- **Created:** 2024-01-22
- **Authors:** Development Team
- **Status:** Approved for Implementation
- **Next Review:** End of Phase 1 (Week 6)