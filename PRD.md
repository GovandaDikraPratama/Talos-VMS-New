# CCTV Patrol System - Product Requirements Document (PRD)

## 1. Product Overview

### 1.1 Product Name
**CCTV Patrol System** - AI-Powered Video Management and Automated Patrol Solution

### 1.2 Product Vision
A simplified, intelligent CCTV management system that combines real-time video monitoring with AI-powered automated patrol capabilities, enabling efficient security surveillance through scheduled inspections and custom checklists.

### 1.3 Product Goals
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

### 5.1 Design Principles
- **Simplicity**: Clean, minimal interface with only essential features
- **Consistency**: Maintain design language from existing VMS mockup
- **Accessibility**: Clear status indicators and readable text
- **Responsiveness**: Adapt to different screen sizes

### 5.2 UI Components
- **Header**: System title, current time, navigation menu
- **Live View**: 2x2 video grid with camera controls
- **Patrol Dashboard**: Schedule list, checklist management, report access
- **Modals**: Configuration dialogs, report viewers

### 5.3 Visual Design
- **Color Scheme**: Dark theme based on existing VMS design
- **Status Colors**:
  - Green: Online/Success
  - Red: Offline/Error
  - Orange: Warning/Attention
  - Blue: Information/Active
- **Typography**: Clear, readable fonts for status text and reports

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

### 7.6 API Endpoints Specification

#### 7.6.1 Live View Endpoints
```javascript
// MJPEG Stream endpoints (per camera)
GET /stream/camera1    // Camera 1 MJPEG stream
GET /stream/camera2    // Camera 2 MJPEG stream
GET /stream/camera3    // Camera 3 MJPEG stream
GET /stream/camera4    // Camera 4 MJPEG stream

// Camera management
GET  /api/cameras           // Get camera configurations
POST /api/cameras           // Add/update camera config
GET  /api/cameras/status    // Get all camera connection status
POST /api/cameras/test      // Test RTSP connection
```

#### 7.6.2 Patrol Endpoints
```javascript
// Patrol scheduling
GET    /api/patrols              // Get all patrol schedules
POST   /api/patrols              // Create new patrol schedule
PUT    /api/patrols/:id          // Update patrol schedule
DELETE /api/patrols/:id          // Delete patrol schedule
POST   /api/patrols/:id/execute  // Manually trigger patrol

// Checklist management
GET    /api/checklists                    // Get all checklists
POST   /api/checklists                    // Create new checklist
PUT    /api/checklists/:id                // Update checklist
DELETE /api/checklists/:id                // Delete checklist

// AI-powered checklist generation
POST   /api/checklists/generate           // AI-generate checklist for location
POST   /api/checklists/optimize/:id       // AI-optimize existing checklist
GET    /api/checklists/templates          // Get AI-generated templates

// Patrol reports
GET    /api/reports              // Get patrol report history
GET    /api/reports/:id          // Get specific report
POST   /api/reports/export       // Export reports (PDF/CSV)
```

#### 7.6.3 Authentication Endpoints
```javascript
POST /api/auth/login        // User login
POST /api/auth/logout       // User logout
GET  /api/auth/verify       // Verify token validity
```

### 7.7 Configuration Management
**Primary Configuration**: All settings stored in `/config` file (not `.env`)

#### 7.7.1 Configuration File Structure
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

#### 7.7.2 AI Model Integration Strategy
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

## 8. User Stories

### 8.1 Live View Stories
- **As a security operator**, I want to view all 4 camera feeds simultaneously so I can monitor the entire premises at once
- **As a security operator**, I want to see connection status for each camera so I know which areas are being monitored
- **As a security operator**, I want to capture snapshots manually so I can document incidents

### 8.2 Patrol Stories
- **As a security supervisor**, I want to create custom patrol schedules so routine inspections happen automatically
- **As a security supervisor**, I want AI to generate location-specific checklists so I don't miss important security points
- **As a security operator**, I want to trigger manual patrols so I can get immediate AI analysis when needed
- **As a security manager**, I want to review AI-generated patrol reports so I can assess security compliance and performance

### 8.3 AI Integration Stories
- **As a security supervisor**, I want AI to analyze camera locations and generate appropriate checklists so patrol coverage is comprehensive
- **As a security operator**, I want AI to examine patrol images and provide security assessments so I can focus on priority issues
- **As a security manager**, I want AI to identify anomalies in patrol images so potential security threats are not missed
- **As a system administrator**, I want to configure different AI models via the config file so I can optimize for performance and accuracy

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

## 11. Future Enhancements

### 11.1 Phase 2 Features
- Mobile application for remote monitoring
- Advanced AI analytics (object detection, behavior analysis)
- Integration with alarm systems
- Multi-site management capabilities

### 11.2 Potential Integrations
- Access control systems
- Fire safety systems
- Building management systems
- External security services

## 12. Acceptance Criteria

### 12.1 Backend Infrastructure Acceptance
- ✅ Node.js server with Express.js framework operational
- ✅ FFmpeg integration following `development_guide_mjpeg.md` methodology
- ✅ JPEGFrameParser class extracting complete frames from RTSP streams
- ✅ Multipart HTTP responses streaming MJPEG to browsers
- ✅ Environment configuration via `.env` file
- ✅ SQLite database for patrol and checklist data
- ✅ RESTful API endpoints for all system functions

### 12.2 Live View Acceptance
- ✅ Display 4 RTSP camera feeds simultaneously via MJPEG streams
- ✅ Individual stream endpoints (`/stream/camera1` through `/stream/camera4`)
- ✅ Real-time connection status for each camera via API
- ✅ Sub-second latency (< 1 second) for live viewing
- ✅ 720p resolution at 10 FPS per camera
- ✅ Automatic reconnection when cameras come back online
- ✅ Manual snapshot capture and storage

### 12.3 Patrol Acceptance
- ✅ RESTful API for patrol schedule CRUD operations
- ✅ AI-powered checklist generation based on camera locations from config file
- ✅ Custom checklist creation and management via API
- ✅ AI checklist optimization and template suggestions
- ✅ Scheduled patrol execution with cron-like functionality
- ✅ Manual patrol trigger via "Start Patrol Now" button
- ✅ High-resolution image capture from selected cameras during patrol
- ✅ Multi-provider LLM integration (OpenAI, Anthropic, Ollama) via config
- ✅ Vision-based analysis of patrol images with contextual understanding
- ✅ AI-generated patrol reports with security assessments and recommendations
- ✅ Anomaly detection and priority alert generation
- ✅ Patrol history storage and retrieval with AI insights
- ✅ Report export functionality (PDF/CSV) with AI annotations

### 12.4 System Acceptance
- ✅ Simple 2-menu navigation (Live View, Patrol)
- ✅ Consistent UI design based on existing VMS mockup
- ✅ Token-based authentication with JWT
- ✅ Rate limiting and input validation
- ✅ Support for up to 10 concurrent users
- ✅ Memory usage < 512MB for 4-camera operation
- ✅ 99% uptime during operational hours
- ✅ Error handling and graceful degradation
- ✅ HTTPS encryption for all communications

### 12.5 Performance Acceptance
- ✅ MJPEG stream latency < 1 second (following development guide specifications)
- ✅ API response times < 500ms for standard operations
- ✅ Patrol execution and AI analysis < 60 seconds per patrol
- ✅ System startup time < 30 seconds
- ✅ Automatic FFmpeg process recovery on failures
- ✅ Memory leak prevention with proper buffer management

---

**Document Version**: 1.0
**Created**: 2025-01-22
**Author**: System Architect
**Status**: Draft for Review