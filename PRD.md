# CCTV Patrol System - Product Requirements Document (PRD)

## 1. Product Overview

### 1.1 Product Name
**CCTV Patrol System** - AI-Powered Video Management and Automated Patrol Solution

### 1.2 Product Vision
**TALOS** - A simplified, intelligent CCTV management system that combines real-time video monitoring with AI-powered automated patrol capabilities, enabling efficient security surveillance through scheduled inspections and custom checklists.

### 1.3 Brand Identity
**System Name**: TALOS Security Management System
**Core Philosophy**: Simplicity meets intelligence - Two-menu navigation with comprehensive AI-powered security capabilities
**Reference**: Complete user workflow documented in `/docs/STORYBOARD.md`

### 1.4 Product Goals
- Provide real-time monitoring of up to 4 CCTV channels
- Enable automated patrol scheduling with AI-assisted inspection
- Reduce manual patrol workload through intelligent automation
- Maintain security compliance through customizable checklists

## 2. Target Users

### 2.1 Primary Users
- **Security Operators**: Monitor live feeds and manage patrol schedules
- **Security Supervisors**: Review patrol reports and system performance
- **Facility Managers**: Oversee security operations and compliance

### 2.2 User Personas
- **Security Guard (Primary)**: Needs simple interface for monitoring and patrol management
- **Security Manager (Secondary)**: Requires patrol scheduling and reporting capabilities

## 3. Product Requirements

### 3.1 System Architecture
- **Frontend**: Web-based interface based on existing VMS mockup
- **Backend**: RTSP to MJPEG conversion service
- **AI Integration**: LLM service for patrol analysis
- **Storage**: Image capture and patrol report storage

### 3.2 Technical Constraints
- Maximum 4 CCTV channels supported
- RTSP input streams converted to MJPEG for web display
- Web-based interface compatible with modern browsers
- Real-time video streaming capabilities
- Node.js backend with FFmpeg dependency
- Ultra-low latency requirement (< 1 second) for patrol effectiveness

### 3.3 Project Structure
Following the MJPEG development guide methodology:
```
cctv-patrol-system/
├── server/
│   ├── app.js                 # Main Node.js server
│   ├── routes/
│   │   ├── stream.js          # MJPEG streaming endpoints
│   │   ├── patrol.js          # Patrol API endpoints
│   │   ├── checklist.js       # AI checklist generation endpoints
│   │   └── auth.js            # Authentication routes
│   ├── services/
│   │   ├── mjpegStreamer.js   # MJPEG streaming service
│   │   ├── patrolService.js   # Patrol scheduling & execution
│   │   ├── llmService.js      # AI/LLM integration & checklist generation
│   │   ├── visionService.js   # Image analysis & patrol execution
│   │   └── cameraService.js   # Camera management
│   ├── models/
│   │   ├── patrol.js          # Patrol data models
│   │   ├── checklist.js       # AI-generated checklist models
│   │   └── camera.js          # Camera configuration from config file
│   └── utils/
│       ├── jpegParser.js      # JPEG frame parser class
│       ├── ffmpegManager.js   # FFmpeg process management
│       └── configLoader.js    # Config file parser and loader
├── public/
│   ├── index.html             # Main VMS interface
│   ├── css/
│   │   └── styles.css         # UI styling (based on mockup)
│   ├── js/
│   │   ├── liveView.js        # Live streaming client
│   │   ├── patrol.js          # Patrol management UI
│   │   ├── aiChecklist.js     # AI checklist generation UI
│   │   └── common.js          # Shared utilities
│   └── assets/               # Static assets
├── data/
│   ├── reports/               # AI-generated patrol reports
│   ├── images/                # Patrol captured images
│   ├── checklists/            # AI-generated checklists
│   └── patrol.db              # SQLite database
├── docs/
│   ├── development_guide_mjpeg.md  # MJPEG implementation guide
│   └── PRD.md                      # This document
├── config                     # Main configuration file (LLM + RTSP)
├── package.json              # Node.js dependencies
└── README.md                  # Setup instructions
```

## 4. Feature Requirements

### 4.1 Core Navigation
**Simplified 2-Menu Interface:**
- **Live View**: Real-time CCTV monitoring
- **Patrol**: Automated patrol management

### 4.2 Live View Module

#### 4.2.1 Video Display
- **Grid Layout**: 2x2 grid for 4 CCTV channels
- **Stream Protocol**: RTSP to MJPEG conversion
- **Video Quality**: Configurable resolution (720p/1080p)
- **Real-time Display**: Live video feeds with minimal latency

#### 4.2.2 Camera Management
- **Channel Configuration**:
  - Camera name/location labels
  - RTSP URL configuration per channel
  - Connection status indicators (online/offline)
- **Basic Controls**:
  - Individual camera view selection
  - Fullscreen mode for single camera
  - Manual snapshot capture

#### 4.2.3 Status Indicators
- **Connection Status**: Green (online) / Red (offline)
- **Timestamp**: Current time overlay on each feed
- **Stream Quality**: Resolution and FPS indicators

### 4.3 Patrol Module

#### 4.3.1 Patrol Scheduling
- **Schedule Creation**:
  - Set patrol start time and frequency
  - Select cameras to include in patrol
  - Define patrol duration
- **Schedule Types**:
  - One-time patrol
  - Recurring daily patrol
  - Custom interval patrol
- **Schedule Management**:
  - View active schedules
  - Enable/disable schedules
  - Delete schedules

#### 4.3.2 AI-Powered Checklist Generator
Using the configured LLM model from `/config` file:

- **Intelligent Checklist Creation**:
  - AI analyzes camera locations and contexts from config
  - Auto-generates relevant inspection points per location
  - Creates security-focused tasks based on area type
  - Suggests optimal inspection frequency
  - Contextual questions based on camera positioning

- **AI-Generated Templates**:
  - **Entrance Security**: Access control, visitor verification, security barriers
  - **Parking Area**: Vehicle authorization, lighting conditions, obstacle clearance
  - **Office Space**: Equipment status, emergency exits, unauthorized presence
  - **Perimeter**: Fence integrity, lighting, suspicious activity
  - **Custom AI Templates**: Generated based on specific location descriptions

- **Smart Checklist Management**:
  - AI-assisted checklist refinement based on patrol results
  - Automatic template updates from learning patterns
  - Priority scoring based on historical security incidents
  - Location-specific question optimization

#### 4.3.3 AI-Powered Patrol Execution
Using the configured vision-capable LLM model:

- **Intelligent Image Capture**:
  - Synchronized capture from selected cameras at patrol time
  - High-resolution snapshots with metadata (timestamp, location, camera name)
  - Strategic timing based on AI-optimized patrol schedules

- **Advanced LLM Analysis**:
  - **Vision Processing**: AI analyzes captured images using GPT-4 Vision
  - **Contextual Understanding**: Includes camera location and specific checklist items
  - **Security Assessment**: Evaluates each checklist item against visual evidence
  - **Anomaly Detection**: Identifies unusual activities or security concerns
  - **Compliance Verification**: Checks safety protocols and security measures

- **AI-Generated Reports**:
  - Natural language summaries of patrol findings
  - Checklist item completion with confidence scores
  - Security recommendations and priority alerts
  - Photographic evidence with AI annotations
  - Risk assessment and suggested follow-up actions

- **Patrol Trigger Options**:
  - **Scheduled Patrol**: Automatic execution based on configured schedules
  - **Manual Patrol**: "Start Patrol Now" with camera and checklist selection
  - **Smart Patrol**: AI suggests optimal patrol timing based on activity patterns

#### 4.3.4 Patrol Reports
- **Report Generation**:
  - Timestamp of patrol execution
  - Images captured during patrol
  - AI analysis results per checklist item
  - Overall patrol status (Pass/Fail/Attention Required)
- **Report History**:
  - View past patrol reports
  - Filter by date range
  - Export reports (PDF/CSV)

## 5. User Interface Requirements

### 5.1 UI/UX Design Principles (Based on Mockup Analysis)
Reference: `/docs/STORYBOARD.md` - Complete 4-scene user workflow

#### 5.1.1 Simplicity & Focus
- **Two-menu navigation**: TALOS brand with Live View and Patrol only
- **Clean layouts**: Prioritizes essential information without clutter
- **Consistent branding**: "TALOS" identity maintained throughout system
- **Responsive grids**: 2x2 camera layout adaptable to different screen sizes

#### 5.1.2 Progressive Disclosure
- **Wizard interfaces**: Multi-step patrol creation (Choose Name → Checklist Items → Configure Events)
- **Modal dialogs**: "Form Builder Patrol" and "Detail Patrol Point" popups
- **Expandable forms**: Basic to advanced configuration options
- **Layered information**: Summary views to detailed patrol analysis

#### 5.1.3 Visual Hierarchy
- **Clear titles**: "Live View", "Create New Patrol", "Patrol Data" page headers
- **Status indicators**: Green "Completed" badges and color-coded system states
- **Grid layouts**: Organized 2x2 camera feeds and data table presentation
- **Action buttons**: Prominent "Configure", "Save Draft", "Submit" elements

### 5.2 Core UI Components (Mockup-Derived)

#### 5.2.1 Navigation Framework
- **Left Sidebar**: TALOS branding with two primary navigation items
- **Live View**: Default landing page for security operators
- **Patrol**: Comprehensive patrol management interface

#### 5.2.2 Live View Interface
- **2x2 Camera Grid**: Four simultaneous MJPEG stream displays
- **Minimal Overlay**: Clean interface prioritizing video content
- **Real-time Status**: Connection indicators for each camera feed
- **Quick Actions**: Manual snapshot capture capabilities

#### 5.2.3 Patrol Creation Wizard
- **Multi-step Form**: Progressive disclosure with step indicators
- **Form Fields**:
  - Name [Text Input]
  - Time/Schedule [Dropdown Selection]
  - Report Format [Dropdown - "Report-template"]
  - Survey Type [Text Input - "Security Survey"]
  - Created Date [Auto-generated]
  - Description [Dropdown Selection]
- **AI Integration**: Smart patrol checkboxes and AI configuration options
- **Action Buttons**: Save Draft and Submit/Deploy functions

#### 5.2.4 Patrol Results Display
- **Modal Interface**: "Detail Patrol Point" with patrol ID tracking
- **Visual Evidence**: High-resolution security camera snapshots
- **AI Analysis Section**: Structured security assessment display
- **Metadata Display**: Timestamps, incident levels, risk assessments

#### 5.2.5 Data Management Table
- **Sortable Columns**: Name | Location | Type | Date | Status | Settings
- **Visual Indicators**: Green "Completed" status badges
- **Embedded Thumbnails**: Security camera snapshots in table rows
- **Bulk Operations**: Multi-select and export capabilities

### 5.3 Visual Design System

#### 5.3.1 Color Palette
- **Primary Brand**: TALOS system branding colors
- **Status Colors**:
  - Green: Completed patrols/Online cameras
  - Red: Error states/Offline systems
  - Orange: Warning/Attention required
  - Blue: Information/Active processes
- **Background**: Clean, minimal backgrounds prioritizing content

#### 5.3.2 Typography & Layout
- **Headers**: Clear page titles ("Live View", "Create New Patrol")
- **Form Labels**: Descriptive field identifiers
- **Status Text**: Readable indicators for system states
- **Grid Systems**: Responsive layouts for various screen sizes

#### 5.3.3 Interactive Elements
- **Buttons**: Prominent action buttons with clear labeling
- **Form Controls**: Dropdowns, checkboxes, text inputs
- **Modal Dialogs**: Focused interaction overlays
- **Table Interfaces**: Sortable, searchable data presentations

## 6. Functional Requirements

### 6.1 Live View Functionality
1. **Video Stream Management**
   - Convert RTSP streams to MJPEG format
   - Display up to 4 simultaneous video feeds
   - Handle stream connection failures gracefully
   - Provide reconnection capabilities

2. **Camera Configuration**
   - Allow RTSP URL input for each channel
   - Save camera configurations persistently
   - Test camera connections before saving

3. **Video Controls**
   - Snapshot capture and save
   - Fullscreen toggle for individual cameras
   - Basic zoom and pan controls (if camera supports PTZ)

### 6.2 Patrol Functionality
1. **Schedule Management**
   - Create, edit, and delete patrol schedules
   - Support multiple active schedules
   - Provide schedule conflict detection

2. **Checklist System**
   - Create custom inspection checklists
   - Support various question types (yes/no, text, multiple choice)
   - Template system for common patrol types

3. **AI Integration**
   - Capture images automatically during scheduled patrols
   - Send images and checklists to LLM service
   - Parse and display AI responses
   - Handle API failures gracefully

4. **Report System**
   - Generate detailed patrol reports
   - Store report history with searchable metadata
   - Export capabilities for external review

## 7. Technical Requirements

### 7.1 Backend Architecture (Node.js)
- **Runtime**: Node.js v14 or higher
- **Framework**: Express.js for REST API and web server
- **Video Processing**: FFmpeg for RTSP to MJPEG conversion
- **Implementation Reference**: Follow `/docs/development_guide_mjpeg.md` methodology
- **Dependencies**:
  - `express` - Web framework
  - `dotenv` - Environment configuration
  - `child_process` - FFmpeg integration
  - `fs` - File system operations
  - `multer` - File upload handling

### 7.2 MJPEG Streaming Implementation
Following the proven approach from `development_guide_mjpeg.md`:

#### 7.2.1 Stream Processing Pipeline
```
[RTSP Camera] → [FFmpeg] → [JPEG Frames] → [HTTP Server] → [Browser]
     📹           🔧         🖼️ images       🌐             👀
```

#### 7.2.2 Key Components
- **JPEGFrameParser Class**: Extract complete JPEG frames from FFmpeg output
- **Multipart HTTP Response**: Stream frames using `multipart/x-mixed-replace`
- **Client Management**: Handle multiple simultaneous viewers
- **Frame Quality Control**: Configurable quality settings per camera

#### 7.2.3 FFmpeg Configuration
```javascript
// Optimized settings for 4-channel CCTV
ffmpeg_params = [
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

### 7.3 Performance Requirements
- **Video Latency**: < 1 second for RTSP to MJPEG conversion (MJPEG advantage)
- **Frame Rate**: 10 FPS per camera (patrol-optimized)
- **Resolution**: 720p (1280x720) per channel
- **System Response**: < 1 second for UI interactions
- **Concurrent Users**: Support up to 10 simultaneous users
- **Memory Usage**: < 512MB for 4-camera operation
- **Uptime**: 99% availability during operational hours

### 7.4 Security Requirements
- **Authentication**: Token-based authentication for stream access
- **Data Protection**: Secure storage of patrol images and reports
- **Network Security**: HTTPS encryption for all communications
- **Access Control**: Restrict camera configuration to authorized users
- **Rate Limiting**: Prevent abuse of streaming endpoints
- **Input Validation**: Validate RTSP URLs and user inputs

### 7.5 Integration Requirements
- **RTSP Support**: Compatible with standard RTSP cameras (H.264/H.265)
- **LLM API**: Multi-provider support (OpenAI, Anthropic, Ollama) configured via `/config`
- **Vision Models**: GPT-4 Vision, Claude 3 Vision, or LLaVA for image analysis
- **File Storage**: Local filesystem for images, reports, and checklists
- **Database**: SQLite for patrol data, schedules, and AI-generated content
- **FFmpeg**: System dependency for RTSP to MJPEG conversion
- **Configuration**: Centralized `/config` file for all system settings
- **Camera Integration**: Named camera locations with contextual descriptions

### 7.6 API Endpoints Specification (Mockup-Derived)

#### 7.6.1 Live View Endpoints
```javascript
// MJPEG Stream endpoints (2x2 grid implementation)
GET /stream/camera1    // Camera 1 MJPEG stream (top-left)
GET /stream/camera2    // Camera 2 MJPEG stream (top-right)
GET /stream/camera3    // Camera 3 MJPEG stream (bottom-left)
GET /stream/camera4    // Camera 4 MJPEG stream (bottom-right)

// Camera management and status
GET  /api/cameras/streams        // MJPEG stream URLs for grid
GET  /api/cameras/status         // Real-time connection status
POST /api/cameras/snapshot       // Manual snapshot capture
GET  /api/cameras/config         // Camera configurations from config file
```

#### 7.6.2 Patrol Creation Endpoints (Wizard-Based)
```javascript
// Patrol wizard form submission
POST /api/patrols/create        // Form Builder Patrol wizard submission
GET  /api/patrols/templates     // AI-generated report templates
POST /api/ai/generate-checklist // AI Smart Patrol checklist generation

// Basic patrol configuration
GET    /api/patrols/forms       // Get form field options (Schedule, Report Format, Survey Type)
POST   /api/patrols/draft       // Save patrol draft
POST   /api/patrols/deploy      // Submit/Deploy patrol schedule
```

#### 7.6.3 Patrol Execution & Analysis Endpoints
```javascript
// Patrol execution
POST   /api/patrols/:id/execute   // Manual "Start Patrol Now" trigger
GET    /api/patrols/:id/results   // Detail Patrol Point modal data
GET    /api/patrols/:id/images    // High-resolution captured security images

// AI analysis results
GET    /api/patrols/:id/analysis  // AI assessment (Incident Level, Asset Type, Risk Assessment)
GET    /api/patrols/:id/tracking  // Patrol ID tracking (#SystemCode4200001 format)
POST   /api/ai/analyze-images     // AI vision processing endpoint
```

#### 7.6.4 Data Management Endpoints (Table Interface)
```javascript
// Patrol Data Table
GET    /api/patrols/history      // Table data with columns (Name|Location|Type|Date|Status|Settings)
GET    /api/patrols/search       // Search and filter capabilities
POST   /api/patrols/bulk-ops     // Bulk operations for multiple patrol selection
POST   /api/patrols/export       // PDF/CSV export generation

// Table sorting and pagination
GET    /api/patrols/history?sort=date&order=desc&page=1&limit=20
GET    /api/patrols/thumbnails   // Embedded security image thumbnails
```

#### 7.6.5 Authentication & System Endpoints
```javascript
POST /api/auth/login        // TALOS system login
POST /api/auth/logout       // User logout
GET  /api/auth/verify       // Session verification
GET  /api/system/status     // TALOS system health check
```

### 7.7 Frontend Technical Specifications (Mockup Analysis)

#### 7.7.1 Framework Requirements
- **JavaScript Framework**: Modern framework (React/Vue recommended) for component-based UI
- **Responsive Design**: Mobile-first approach with CSS Grid for 2x2 camera layout
- **Modal System**: Overlay components for "Form Builder Patrol" and "Detail Patrol Point"
- **Real-time Updates**: WebSocket integration for live camera status and patrol updates

#### 7.7.2 Component Architecture
```javascript
// Core UI Components (based on mockup structure)
TalosApp/
├── Navigation/
│   ├── Sidebar (TALOS branding + Live View/Patrol menu)
│   └── PageHeader (Live View, Create New Patrol, Patrol Data titles)
├── LiveView/
│   ├── CameraGrid (2x2 MJPEG stream display)
│   ├── CameraFeed (Individual stream component)
│   └── SnapshotControls (Manual capture functionality)
├── PatrolManagement/
│   ├── PatrolWizard (Multi-step Form Builder)
│   ├── PatrolForm (Name, Schedule, Report Format, Survey Type fields)
│   ├── AIConfigPanel (Smart Patrol checkboxes and AI settings)
│   └── DraftSaveControls (Save Draft, Submit actions)
├── PatrolResults/
│   ├── DetailModal (Patrol Point analysis display)
│   ├── ImageViewer (High-resolution security snapshots)
│   ├── AIAnalysis (Structured assessment display)
│   └── PatrolTracking (Unique ID and metadata)
└── DataManagement/
    ├── PatrolTable (Sortable data table interface)
    ├── StatusBadges (Green "Completed" indicators)
    ├── ThumbnailGrid (Embedded security images)
    └── ExportControls (PDF/CSV generation)
```

#### 7.7.3 Image Handling Requirements
- **High-resolution Display**: Support for security camera snapshot viewing
- **Thumbnail Generation**: Embedded image previews in data tables
- **Real-time Streaming**: MJPEG stream handling for 2x2 grid
- **Image Storage**: Captured patrol evidence with timestamp metadata

### 7.8 Database Schema (Mockup-Inferred)
```sql
-- Core Tables (based on UI data requirements)
patrols (
    id VARCHAR(20) PRIMARY KEY,  -- #SystemCode4200001 format
    name VARCHAR(255),
    schedule VARCHAR(100),
    report_format VARCHAR(50),   -- "Report-template" dropdown
    survey_type VARCHAR(100),    -- "Security Survey"
    created_date TIMESTAMP,
    description TEXT,
    status VARCHAR(20),          -- "Completed", "Pending", "Failed"
    ai_enabled BOOLEAN           -- AI Smart Patrol checkbox
);

checklist_items (
    id INT PRIMARY KEY,
    patrol_id VARCHAR(20),
    description TEXT,
    ai_generated BOOLEAN,
    priority VARCHAR(10),
    FOREIGN KEY (patrol_id) REFERENCES patrols(id)
);

patrol_executions (
    id INT PRIMARY KEY,
    patrol_id VARCHAR(20),
    execution_time TIMESTAMP,
    status VARCHAR(20),
    image_path VARCHAR(255),     -- High-resolution snapshot path
    FOREIGN KEY (patrol_id) REFERENCES patrols(id)
);

ai_analyses (
    id INT PRIMARY KEY,
    execution_id INT,
    incident_level VARCHAR(50),  -- AI assessment category
    asset_type VARCHAR(100),     -- Classification of observed elements
    risk_assessment VARCHAR(50), -- AI-determined threat level
    confidence_score DECIMAL(3,2),
    recommendations TEXT,        -- Natural language suggestions
    analysis_timestamp TIMESTAMP,
    FOREIGN KEY (execution_id) REFERENCES patrol_executions(id)
);

security_findings (
    id INT PRIMARY KEY,
    analysis_id INT,
    finding_type VARCHAR(50),
    risk_level VARCHAR(20),
    description TEXT,
    action_required BOOLEAN,
    FOREIGN KEY (analysis_id) REFERENCES ai_analyses(id)
);
```

### 7.9 Configuration Management
**Primary Configuration**: All settings stored in `/config` file (not `.env`)

#### 7.9.1 Configuration File Structure
The system uses a centralized `config` file containing:

**LLM Configuration:**
```config
LLM_PROVIDER=openai
LLM_MODEL=gpt-4-vision-preview
LLM_API_KEY=your_openai_api_key_here
CHECKLIST_GENERATION_MODEL=gpt-4-vision-preview
PATROL_EXECUTION_MODEL=gpt-4-vision-preview
```

**CCTV Camera Configuration:**
```config
CAMERA1_NAME=Main Entrance
CAMERA1_RTSP_URL=rtsp://admin:password@192.168.1.100:554/stream1
CAMERA1_LOCATION=Front entrance lobby area
# ... up to CAMERA4
```

**System Settings:**
```config
SERVER_PORT=3000
STREAM_QUALITY=5
STREAM_FPS=10
STREAM_RESOLUTION=1280x720
```

#### 7.9.2 AI Model Integration Strategy
The system utilizes the configured LLM for dual purposes:

**1. Intelligent Checklist Generation:**
- AI analyzes camera locations and contexts
- Generates security-focused inspection points
- Creates location-specific patrol tasks
- Suggests optimal patrol schedules

**2. Patrol Execution & Analysis:**
- Real-time image analysis during patrols
- Checklist item validation through computer vision
- Anomaly detection and reporting
- Natural language patrol summaries

## 8. User Stories (Based on Storyboard Analysis)

### 8.1 Live View Stories (Scene 1: Real-time Monitoring)
- **As a security operator starting my shift**, I want to log into TALOS and immediately see the Live View dashboard so I can begin monitoring all areas
- **As a security operator**, I want to view 4 camera feeds in a 2x2 grid simultaneously so I can monitor the entire premises efficiently
- **As a security operator**, I want to see real-time connection status for each camera so I know which areas are being monitored
- **As a security operator**, I want to capture manual snapshots when I detect issues so I can document incidents for follow-up
- **As a security operator**, I want a clean, minimal interface so I can focus on the video content without UI distractions

### 8.2 Patrol Creation Stories (Scene 2: AI-Powered Setup)
- **As a security supervisor**, I want to click "Patrol" in the sidebar and access patrol management so I can create systematic inspections
- **As a security supervisor**, I want to use a "Form Builder Patrol" wizard so I can create patrols step-by-step without confusion
- **As a security supervisor**, I want to configure basic patrol information (Name, Schedule, Report Format, Survey Type) so patrols are properly defined
- **As a security supervisor**, I want to enable "AI Smart Patrol" options so the system generates intelligent checklists automatically
- **As a security supervisor**, I want to save patrol drafts and submit them for deployment so I can work on complex patrols over time
- **As a security supervisor**, I want AI to analyze camera locations from the config file and suggest relevant inspection points

### 8.3 Patrol Analysis Stories (Scene 3: AI Execution Results)
- **As a security operator**, I want to access completed patrol results through a "Detail Patrol Point" interface so I can review findings
- **As a security operator**, I want to see high-resolution security camera snapshots with timestamps so I have visual evidence of patrol areas
- **As a security operator**, I want AI to provide structured analysis (Incident Level, Asset Type, Risk Assessment) so I can quickly understand security status
- **As a security operator**, I want AI-generated natural language reports with confidence scores so I can trust the assessments
- **As a security operator**, I want unique patrol IDs (#SystemCode4200001) for tracking so I can reference specific patrol executions
- **As a security manager**, I want actionable recommendations from AI analysis so I know what follow-up actions to take

### 8.4 Data Management Stories (Scene 4: Patrol History)
- **As a security manager**, I want to access "Patrol Data Table" view so I can review comprehensive patrol history
- **As a security manager**, I want to see sortable columns (Name, Location, Type, Date, Status, Settings) so I can organize patrol data effectively
- **As a security manager**, I want green "Completed" status badges and visual indicators so I can quickly assess patrol outcomes
- **As a security manager**, I want embedded security image thumbnails in table rows so I can preview patrol evidence
- **As a security manager**, I want to export patrol data (PDF/CSV) so I can generate compliance reports for external review
- **As a security manager**, I want bulk operations and filtering capabilities so I can efficiently manage multiple patrol records

### 8.5 Complete Workflow Stories (Based on User Journeys)
- **As a security operator**, I want to detect issues in Live View and immediately create follow-up patrols so incidents are properly investigated
- **As a security supervisor**, I want to create AI-assisted patrols, schedule their execution, and review results in a seamless workflow
- **As a security manager**, I want to review patrol trends, export reports, and optimize patrol schedules based on historical data and AI insights

## 9. Success Metrics

### 9.1 Performance Metrics
- **System Uptime**: > 99%
- **Video Stream Reliability**: > 95% uptime per camera
- **AI Response Time**: < 30 seconds for patrol analysis
- **User Satisfaction**: > 4.0/5.0 rating from operators

### 9.2 Business Metrics
- **Patrol Completion Rate**: > 90% of scheduled patrols executed successfully
- **Issue Detection Rate**: AI identifies security concerns in patrol reports
- **Time Savings**: 50% reduction in manual patrol time
- **Compliance**: 100% of required patrols completed and documented

## 10. Constraints and Assumptions

### 10.1 Technical Constraints
- Limited to 4 CCTV channels maximum
- RTSP protocol support only
- Web browser compatibility required
- Internet connection required for AI features

### 10.2 Business Constraints
- Single facility deployment initially
- Budget constraints limit advanced features
- Existing camera infrastructure must be compatible

### 10.3 Assumptions
- Users have basic computer literacy
- RTSP cameras are already installed and configured
- Reliable internet connection is available
- LLM API service is accessible and reliable

## 11. Development Phases & Implementation Strategy

### 11.1 Two-Phase Development Approach
**Reference**: Complete development strategy in `/development_plan.md`

#### Phase 1: Live View Implementation (4-6 weeks)
**Primary Objective**: Establish stable 4-channel MJPEG streaming foundation

**Week 1-2: Backend Infrastructure**
- Node.js + Express server with FFmpeg integration
- JPEGFrameParser implementation for frame extraction
- Configuration system reading from `/config` file
- Basic authentication and error handling

**Week 3-4: Frontend Development**
- TALOS-branded 2x2 camera grid interface
- Real-time status indicators and manual snapshots
- Responsive design with clean, minimal layout
- Connection management and auto-reconnection

**Week 5-6: Integration & Testing**
- Performance optimization for sub-second latency
- Load testing with 10 concurrent users
- 24-hour stability testing
- Cross-browser compatibility validation

**Phase 1 Success Criteria:**
- ✅ 4 simultaneous MJPEG streams at 720p, 10 FPS
- ✅ Sub-second latency (< 1 second) for live viewing
- ✅ System uptime > 95% during testing
- ✅ Memory usage < 400MB during normal operation

#### Phase 2: AI-Powered Patrol System (6-8 weeks)
**Primary Objective**: Implement intelligent patrol with AI analysis

**Week 7-8: AI Integration Foundation**
- OpenAI GPT-4 Vision API integration
- Multi-provider LLM support (OpenAI, Anthropic, Ollama)
- Prompt engineering for security analysis
- SQLite database setup for patrol data

**Week 9-10: Patrol Creation & AI Checklist Generation**
- Multi-step wizard interface ("Form Builder Patrol")
- Context-aware checklist generation from camera locations
- AI Smart Patrol options and template management
- Draft save and deployment functionality

**Week 11-12: Patrol Execution & Vision Analysis**
- Manual "Execute Patrol" button implementation
- High-resolution image capture from selected cameras
- GPT-4 Vision analysis with confidence scoring
- Structured patrol results with AI assessments

**Week 13-14: Data Management & Reporting**
- "Patrol Data Table" interface with sorting/filtering
- Detail patrol point modal with AI analysis display
- PDF/CSV export functionality
- Comprehensive testing and deployment

**Phase 2 Success Criteria:**
- ✅ AI checklist generation completing in < 10 seconds
- ✅ Vision analysis confidence scores > 70% average
- ✅ Manual patrol execution via "Execute Patrol" button
- ✅ Complete patrol workflow from creation to results

### 11.2 Technical Implementation Details

#### MJPEG Streaming Pipeline (Phase 1)
Based on proven methodology from `/docs/development_guide_mjpeg.md`:

```
[RTSP Camera] → [FFmpeg Process] → [JPEG Parser] → [HTTP Stream] → [Browser]
      ↓               ↓                ↓               ↓            ↓
   Camera 1-4    MJPEG Conversion   Frame Extract   Multipart    2x2 Grid
   720p/10fps    Quality=5          SOI/EOI         Response     Display
```

**Key Components:**
- JPEGFrameParser class for frame extraction
- FFmpeg configuration optimized for security use
- Multipart HTTP response streaming
- Auto-reconnection and error recovery

#### AI Integration Architecture (Phase 2)
```
Camera Config → AI Checklist Generator → Location-specific Security Points
Patrol Images → GPT-4 Vision Analyzer → Structured Security Assessment
AI Analysis → Report Generator → Natural Language + Action Items
```

**AI Service Features:**
- Context-aware checklist generation
- Multi-image analysis with confidence scoring
- Natural language report generation
- Risk assessment and recommendations

### 11.3 Success Metrics & Performance Targets

#### Phase 1 Targets:
- **Video Latency**: < 1 second (MJPEG advantage)
- **Concurrent Users**: 10 simultaneous viewers
- **Memory Usage**: < 400MB for 4-camera operation
- **System Uptime**: > 95% during operational testing

#### Phase 2 Targets:
- **AI Analysis Time**: < 30 seconds per patrol execution
- **Checklist Generation**: < 10 seconds for camera analysis
- **Report Generation**: < 15 seconds for comprehensive reports
- **AI Confidence**: > 70% average across all analyses

### 11.4 Future Phase 3 Enhancements (Deferred)

#### Scheduled Automation
- Cron-based patrol scheduling
- Smart scheduling with AI optimization
- Calendar integration for shift management

#### Advanced Features
- Real-time notifications and alerts
- Mobile application for remote access
- Integration with alarm and access control systems
- Multi-site management capabilities

#### Analytics & Intelligence
- Trend analysis and pattern recognition
- Predictive analytics for risk assessment
- Performance metrics and optimization
- Advanced reporting and dashboards

## 12. Acceptance Criteria (Phased Implementation)
**Reference**: Detailed implementation milestones in `/development_plan.md`

### 12.1 Phase 1 Acceptance Criteria (Live View - Weeks 1-6)

#### Backend Infrastructure Foundation
- ✅ Node.js server with Express.js framework operational
- ✅ FFmpeg integration following `development_guide_mjpeg.md` methodology
- ✅ JPEGFrameParser class extracting complete JPEG frames from RTSP streams
- ✅ Multipart HTTP responses streaming MJPEG to browsers
- ✅ Configuration system reading from `/config` file (not `.env`)
- ✅ Basic JWT authentication and session management
- ✅ Error handling, logging, and automatic recovery systems

#### Live View Core Functionality
- ✅ Display 4 RTSP camera feeds simultaneously via MJPEG streams
- ✅ Individual stream endpoints (`/stream/camera1` through `/stream/camera4`)
- ✅ Real-time connection status via `/api/cameras/status`
- ✅ TALOS-branded 2x2 grid interface with responsive design
- ✅ Sub-second latency (< 1 second) for live viewing
- ✅ 720p resolution at 10 FPS per camera (configurable quality)
- ✅ Manual snapshot capture via `/api/cameras/snapshot`
- ✅ Automatic reconnection when cameras come back online

#### Phase 1 Performance & Reliability
- ✅ System uptime > 95% during 48-hour continuous testing
- ✅ Memory usage < 400MB for 4-camera operation
- ✅ Support for up to 10 concurrent users
- ✅ FFmpeg process auto-restart on failures
- ✅ Cross-browser compatibility validation
- ✅ Load testing with multiple simultaneous viewers

### 12.2 Phase 2 Acceptance Criteria (AI Patrol - Weeks 7-14)

#### AI Integration & Database Foundation
- ✅ OpenAI GPT-4 Vision API integration operational
- ✅ Multi-provider LLM support (OpenAI, Anthropic, Ollama) via config
- ✅ SQLite database with complete patrol schema implementation
- ✅ Prompt engineering system for security-focused analysis
- ✅ Image preprocessing and AI analysis pipeline

#### Patrol Creation & Management
- ✅ Multi-step "Form Builder Patrol" wizard interface
- ✅ AI-powered checklist generation based on camera locations from config
- ✅ Context-aware security inspection points (Entrance, Parking, Office, Exit)
- ✅ AI Smart Patrol checkbox and template management
- ✅ Draft save and patrol deployment functionality
- ✅ Patrol configuration with Report Format and Survey Type options

#### Patrol Execution & AI Analysis
- ✅ Manual patrol execution via "Execute Patrol" button
- ✅ High-resolution image capture from selected cameras
- ✅ GPT-4 Vision analysis with structured security assessments
- ✅ Confidence scoring system (target > 70% average)
- ✅ Natural language report generation with actionable recommendations
- ✅ Unique patrol ID tracking (#SystemCode4200001 format)
- ✅ Incident level, asset type, and risk assessment categorization

#### Data Management & Reporting Interface
- ✅ "Patrol Data Table" interface with sortable columns (Name|Location|Type|Date|Status|Settings)
- ✅ "Detail Patrol Point" modal displaying AI analysis results
- ✅ Green "Completed" status badges and visual indicators
- ✅ Embedded security image thumbnails in table rows
- ✅ Search and filtering capabilities across patrol history
- ✅ PDF export generation (< 15 seconds per report)
- ✅ CSV export functionality for data analysis
- ✅ Bulk operations for multiple patrol records

### 12.3 Complete System Acceptance (Both Phases)

#### Performance Benchmarks
- ✅ MJPEG stream latency < 1 second (Phase 1 requirement)
- ✅ AI checklist generation < 10 seconds (Phase 2 requirement)
- ✅ Vision analysis completion < 30 seconds per patrol (Phase 2)
- ✅ Report generation < 15 seconds for comprehensive reports
- ✅ API response times < 500ms for standard operations
- ✅ System startup time < 30 seconds
- ✅ Memory leak prevention with proper buffer management

#### Security & Authentication
- ✅ JWT-based authentication with configurable session timeout
- ✅ Rate limiting on API endpoints to prevent abuse
- ✅ Input validation and sanitization on all user inputs
- ✅ Secure configuration file handling (sensitive data protection)
- ✅ File upload restrictions and security scanning
- ✅ HTTPS enforcement capability for production deployment

#### Reliability & Scalability
- ✅ System uptime > 99% during operational hours
- ✅ Automatic recovery from FFmpeg and AI service failures
- ✅ Database design supporting growth to 1000+ patrol records
- ✅ File storage organization and automatic cleanup procedures
- ✅ Graceful degradation when cameras or AI services unavailable
- ✅ Comprehensive error logging and monitoring capabilities

#### User Interface & Experience
- ✅ TALOS branding maintained throughout all interfaces
- ✅ Simple 2-menu navigation (Live View, Patrol)
- ✅ Progressive disclosure in complex workflows (Form Builder Patrol)
- ✅ Responsive design adapting to various screen sizes
- ✅ Real-time progress feedback during patrol execution
- ✅ Clear visual hierarchy and status indicators

#### Integration & Configuration
- ✅ Camera configuration loading from `/config` file
- ✅ Multi-provider AI configuration flexibility
- ✅ Easy deployment and setup procedures
- ✅ Environment-specific configuration management
- ✅ Compatibility with standard RTSP camera systems
- ✅ Documentation and setup guides for deployment

---

**Document Version**: 1.0
**Created**: 2025-01-22
**Author**: System Architect
**Status**: Draft for Review