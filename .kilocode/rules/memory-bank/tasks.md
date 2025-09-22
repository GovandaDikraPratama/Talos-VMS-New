# Common Tasks: CCTV Patrol System

## Implement Live View Interface
**Last performed:** Never (template for future use)
**Files to modify:**
- `src/frontend/live-view.js` (planned) - Live camera grid management
- `src/video/mjpeg-streamer.js` (planned) - MJPEG streaming backend
- `src/api/routes/cameras.js` (planned) - Camera status API endpoints
- Frontend UI components for quad-view and fullscreen modes

**Steps:**
1. Implement quad-view camera grid (2x2 layout) as shown in Live-View.png:
   - Real-time MJPEG stream display for up to 4 cameras
   - Camera status indicators (online/offline)
   - Click-to-fullscreen functionality
   - Recording status and timestamp overlays

2. Set up MJPEG streaming backend:
   - FFmpeg RTSP to MJPEG conversion: `ffmpeg -i {rtsp_url} -f mjpeg -q:v 3 -r 10 pipe:1`
   - JPEGFrameParser for frame boundary detection
   - HTTP multipart streaming with ultra-low latency (< 1 second)

3. Add camera management features:
   - Real-time camera status monitoring
   - Stream quality adjustment controls
   - Error handling and reconnection logic

**Important notes:**
- Ultra-low latency requirement: < 1 second from camera to browser
- Support concurrent viewing of all 4 camera feeds
- Frame rate: 10 FPS default, quality level 3 for balance of speed/clarity
- Browser compatibility through multipart/x-mixed-replace streaming

---

## Create New Patrol Workflow
**Last performed:** Never (template for future use)
**Files to modify:**
- `src/patrol/patrol-creator.js` (planned) - Patrol creation logic
- `src/ai/checklist-generator.js` (planned) - Dynamic checklist generation
- `src/database/patrol-schema.sql` (planned) - Patrol tables
- Frontend UI for Create-New-Patrol interface

**Steps:**
1. Implement patrol creation interface as shown in Create-New-Patrol.png:
   - Patrol scheduling form (time, frequency, cameras)
   - Location-specific checklist generation
   - AI provider selection (OpenAI GPT-4V, Claude 3V, Ollama LLaVA)
   - Patrol execution parameters configuration

2. Build AI-powered checklist generator:
   - Use camera location descriptions from [`config`](../../config)
   - Generate contextual security checklists using vision LLM
   - Store checklists in database with versioning
   - Allow manual editing of AI-generated checklists

3. Create patrol scheduling system:
   - Database schema for patrols, schedules, and execution history
   - Background job scheduler for automated patrol execution
   - API endpoints for CRUD operations on patrol configurations

**Important notes:**
- Checklists must be location-specific and actionable
- AI analysis target: < 30 seconds per camera
- Support multiple patrol schedules running concurrently
- Maintain audit trail of all patrol configurations and changes

---

## Implement Patrol Data Management
**Last performed:** Never (template for future use)
**Files to modify:**
- `src/patrol/data-manager.js` (planned) - Patrol results processing
- `src/database/patrol-results-schema.sql` (planned) - Results storage
- `src/api/routes/patrol-data.js` (planned) - Data retrieval endpoints
- Frontend components for Patrol-Data.png and Patrol-Data-Table.png views

**Steps:**
1. Build patrol execution engine:
   - Frame capture from live MJPEG streams without interruption
   - Send captured frames + checklists to vision LLM providers
   - Process AI responses into structured patrol reports
   - Store results with timestamps and camera references

2. Implement patrol data storage:
   ```sql
   -- Core tables for patrol data
   CREATE TABLE patrol_results (
     id INTEGER PRIMARY KEY,
     patrol_id INTEGER,
     camera_id INTEGER,
     execution_time DATETIME,
     ai_analysis TEXT,
     checklist_results JSON,
     anomalies_detected INTEGER,
     confidence_score REAL
   );
   ```

3. Create data visualization components:
   - Patrol results dashboard showing success/failure rates
   - Detailed patrol reports with natural language summaries
   - Tabular data view with filtering and search capabilities
   - Historical trending and pattern analysis

**Important notes:**
- Store both raw AI responses and processed summaries
- Implement data retention policies (default: 30 days)
- Index database for fast querying of patrol history
- Generate actionable insights from patrol data patterns

---

## Add New Camera Support
**Last performed:** Never (template for future use)
**Files to modify:**
- [`config`](../../config) - Add camera configuration variables
- `src/video/camera-manager.js` (planned) - Register new camera
- `src/database/cameras-schema.sql` (planned) - Camera metadata storage
- Frontend UI updates for additional camera support

**Steps:**
1. Add camera configuration to config file:
   ```env
   CAMERA5_NAME=New Location Name
   CAMERA5_RTSP_URL=rtsp://admin:password@192.168.1.104:554/stream1
   CAMERA5_LOCATION=Detailed location description for AI context analysis
   ```

2. Update video streaming infrastructure:
   - Extend MJPEG streamer to handle additional concurrent streams
   - Update camera manager to register and monitor new feed
   - Modify frontend grid layout if expanding beyond 4-camera limit

3. Update database schema:
   - Add camera metadata to database
   - Update patrol scheduling to include new camera
   - Regenerate AI checklists for new camera location

**Important notes:**
- Current system designed for 4 concurrent RTSP streams maximum
- Camera location descriptions are critical for AI checklist generation
- Test RTSP connectivity and authentication before production deployment
- Consider bandwidth and processing constraints for additional cameras

---

## Extend LLM Provider Support
**Last performed:** Never (template for future use)
**Files to modify:**
- [`config`](../../config) - Add provider configuration
- `src/ai/provider-factory.js` (planned) - Provider abstraction layer
- `src/ai/providers/new-provider.js` (planned) - Provider-specific implementation
- Frontend provider selection interface

**Steps:**
1. Add new provider configuration:
   ```env
   # Additional LLM Provider
   # LLM_PROVIDER=google_gemini
   # LLM_MODEL=gemini-pro-vision
   # LLM_API_KEY=provider_api_key_here
   # LLM_BASE_URL=https://api.provider.com/v1
   ```

2. Implement provider interface:
   - Create standardized vision analysis API wrapper
   - Implement frame analysis methods for patrol functionality
   - Add provider to factory pattern with fallback support
   - Test with actual security footage and validation scenarios

3. Update fallback chain:
   - Configure provider priority: Primary → Secondary → Local (Ollama)
   - Implement retry logic with exponential backoff
   - Monitor provider performance and automatically switch on failures

**Important notes:**
- All providers must support vision analysis for security footage
- Maintain consistent response format across providers
- Test rate limiting and token consumption for cost optimization
- Document provider-specific capabilities and limitations

---

## Optimize MJPEG Streaming Performance
**Last performed:** Never (template for future use)
**Files to modify:**
- `src/video/mjpeg-streamer.js` - Core streaming implementation
- `src/video/jpeg-frame-parser.js` - Frame parsing optimization
- FFmpeg parameter configuration
- Client connection management

**Steps:**
1. Profile current streaming performance:
   - Monitor memory usage during 4-stream operation
   - Measure end-to-end latency (camera to browser)
   - Track frame drops and connection stability
   - Analyze CPU usage under concurrent load

2. Optimize streaming pipeline:
   ```javascript
   // Optimized FFmpeg parameters for security monitoring
   const ffmpegArgs = [
     '-i', rtspUrl,
     '-f', 'mjpeg',
     '-q:v', '4',        // Balance quality/speed for security use
     '-r', '10',         // 10 FPS optimal for patrol analysis
     '-vf', 'scale=1280:720',  // Standardized resolution
     '-tune', 'zerolatency',   // Minimize latency
     'pipe:1'
   ];
   ```

3. Implement adaptive quality controls:
   - Dynamic quality adjustment based on client count
   - Bandwidth-aware streaming with quality fallback
   - Client-side buffering optimization

**Important notes:**
- Maintain < 1 second latency requirement for real-time monitoring
- Balance video quality with system resource constraints
- Test performance with varying network conditions
- Document optimal settings for different deployment scenarios

---

## Database Schema Optimization
**Last performed:** Never (template for future use)
**Files to modify:**
- `src/database/migrations/` - Schema migration scripts
- `src/database/models/` - Data model definitions
- `src/database/indexes.sql` - Performance indexes
- Query optimization for patrol data retrieval

**Steps:**
1. Design optimized database schema:
   ```sql
   -- Optimized patrol results with indexing
   CREATE TABLE patrol_executions (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     patrol_id INTEGER NOT NULL,
     started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
     completed_at DATETIME,
     status TEXT CHECK(status IN ('running', 'completed', 'failed')),
     total_cameras INTEGER,
     INDEX idx_patrol_time (started_at),
     INDEX idx_patrol_status (status, started_at)
   );
   ```

2. Implement data retention policies:
   - Automatic cleanup of old patrol data (configurable retention period)
   - Archive completed patrols to separate storage
   - Maintain performance with growing dataset

3. Optimize query performance:
   - Create indexes for frequently accessed data
   - Implement efficient pagination for patrol history
   - Use prepared statements for security and performance

**Important notes:**
- SQLite has specific limitations for schema modifications
- Always create backup before schema changes
- Test migration scripts with realistic data volumes
- Monitor query performance as data grows over time

---

## Security Hardening Implementation
**Last performed:** Never (template for future use)
**Files to modify:**
- [`config`](../../config) - Security configuration parameters
- `src/auth/` - Authentication and authorization modules
- `src/middleware/security.js` - Security middleware
- SSL/TLS certificate configuration

**Steps:**
1. Implement authentication system:
   - JWT-based session management
   - Role-based access control (operator, supervisor, admin)
   - Secure password policies and storage
   - Session timeout and automatic logout

2. Secure RTSP and API endpoints:
   - Input validation for all RTSP URLs
   - Rate limiting for API endpoints
   - HTTPS enforcement for production deployment
   - Protection against common security vulnerabilities

3. Audit and logging implementation:
   - Comprehensive audit trail for all patrol activities
   - Security event logging and monitoring
   - Failed authentication attempt tracking
   - Configuration change history

**Important notes:**
- Never commit actual API keys or secrets to version control
- Use environment variables for all sensitive configuration
- Regular security testing and vulnerability assessment
- Implement proper backup and recovery procedures for security data