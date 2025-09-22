# Technology Stack: CCTV Patrol System

## Core Technology Stack

### Backend Framework
- **Node.js**: JavaScript runtime environment
- **Express.js**: Web framework for API endpoints and HTTP server
- **SQLite**: Lightweight database for local data persistence
- **FFmpeg**: Video processing and RTSP to MJPEG conversion

### Frontend Technology
- **Vanilla JavaScript**: No framework dependencies for simplicity
- **HTML5**: Modern web standards with video streaming support
- **CSS3**: Dark theme with responsive design
- **HTTP Multipart Streaming**: Real-time video display

### AI/LLM Integration
- **Multiple Provider Support**:
  - **OpenAI GPT-4 Vision** (Primary): `gpt-4-vision-preview`
  - **Anthropic Claude 3 Vision** (Secondary): `claude-3-vision`
  - **Ollama LLaVA** (Local): `llava:13b` model

### Video Processing Pipeline
- **RTSP Protocol**: Camera input handling
- **MJPEG Encoding**: Ultra-low latency streaming format
- **HTTP Multipart**: Browser-compatible streaming delivery

## Development Environment

### Runtime Requirements
- **Node.js**: Version 16+ recommended
- **FFmpeg**: System installation required for video processing
- **Operating System**: Cross-platform (Windows, macOS, Linux)

### Development Tools
- **Git**: Version control
- **VSCode**: Recommended IDE with extensions
- **Postman/Insomnia**: API testing (optional)

## Dependencies and Libraries

### Core Backend Dependencies
```json
{
  "express": "^4.18.0",
  "sqlite3": "^5.1.0",
  "dotenv": "^16.0.0",
  "cors": "^2.8.5",
  "helmet": "^6.0.0",
  "morgan": "^1.10.0"
}
```

### AI Provider Dependencies
```json
{
  "openai": "^4.0.0",
  "anthropic": "^0.15.0",
  "axios": "^1.4.0"
}
```

### Video Processing Dependencies
```json
{
  "child_process": "built-in",
  "stream": "built-in",
  "buffer": "built-in"
}
```

### Development Dependencies
```json
{
  "nodemon": "^2.0.20",
  "jest": "^29.0.0",
  "supertest": "^6.2.4"
}
```

## Configuration Management

### Environment Variables (from [`config`](config))
- **LLM Configuration**: Provider selection, API keys, model parameters
- **Camera Setup**: RTSP URLs, locations, naming
- **System Settings**: Ports, quality, performance parameters
- **Security**: JWT secrets, session timeouts
- **Storage**: Database and file paths

### Key Configuration Parameters
```bash
# AI/LLM Settings
LLM_PROVIDER=openai
LLM_MODEL=gpt-4-vision-preview
LLM_MAX_TOKENS=4000
LLM_TEMPERATURE=0.2

# Video Streaming
STREAM_QUALITY=5
STREAM_FPS=10
STREAM_RESOLUTION=1280x720

# System Performance
SERVER_PORT=3000
MAX_CONCURRENT_USERS=10
MAX_PATROL_DURATION=300
```

## System Requirements

### Hardware Specifications
- **CPU**: Multi-core processor (4+ cores recommended)
- **RAM**: 4GB minimum, 8GB recommended
- **Storage**: 50GB available space for data and logs
- **Network**: Stable internet connection for AI providers
- **Camera Network**: Local network access to RTSP cameras

### Performance Targets
- **Video Latency**: < 1 second end-to-end
- **Concurrent Streams**: 4 simultaneous RTSP feeds
- **AI Response Time**: < 30 seconds per analysis
- **System Uptime**: 99%+ availability requirement

## Development Setup Workflow

### 1. Environment Preparation
```bash
# Install Node.js and npm
node --version  # Should be 16+
npm --version

# Install FFmpeg
# macOS: brew install ffmpeg
# Ubuntu: sudo apt install ffmpeg
# Windows: Download from ffmpeg.org

# Verify FFmpeg installation
ffmpeg -version
```

### 2. Project Initialization
```bash
# Clone/setup project
cd /Users/srjuanto/bot/patrolVMS
npm init -y
npm install express sqlite3 dotenv cors helmet morgan
npm install --save-dev nodemon jest supertest
```

### 3. Database Setup
```sql
-- SQLite schema creation
CREATE TABLE cameras (...);
CREATE TABLE patrols (...);
CREATE TABLE patrol_results (...);
CREATE TABLE settings (...);
CREATE TABLE ai_checklists (...);
```

### 4. Configuration Setup
- Copy and configure environment variables
- Set up AI provider API keys
- Configure RTSP camera URLs
- Set system parameters

## Critical Technical Constraints

### Video Processing Limitations
- **FFmpeg Dependency**: System must have FFmpeg installed
- **RTSP Protocol**: Only RTSP cameras supported
- **Concurrent Limit**: Maximum 4 simultaneous streams
- **Format Restriction**: MJPEG output only

### AI Integration Constraints
- **Internet Dependency**: Cloud AI providers require stable connection
- **Rate Limits**: API rate limiting from AI providers
- **Token Limits**: Maximum tokens per request (4000 for GPT-4V)
- **Sequential Processing**: One analysis at a time to avoid overwhelming

### Performance Constraints
- **Memory Usage**: Target < 1GB total system usage
- **CPU Usage**: Target < 50% during normal operation
- **Database Size**: SQLite file should stay < 100MB
- **Network Bandwidth**: RTSP + internet for AI analysis

## Security Considerations

### Data Security
- **Local Storage**: All video data remains local
- **API Key Protection**: Environment variable management
- **Input Validation**: RTSP URL sanitization
- **Session Management**: JWT-based authentication

### Network Security
- **RTSP Authentication**: Camera access credentials
- **HTTPS Support**: Optional SSL/TLS encryption
- **Firewall Configuration**: Port management for camera access

## Testing Strategy

### Unit Testing
- **Jest Framework**: JavaScript testing
- **Coverage Target**: > 80% code coverage
- **Mock Services**: AI provider mocking for tests

### Integration Testing
- **API Testing**: Endpoint validation
- **Video Stream Testing**: MJPEG output validation
- **Database Testing**: SQLite operations

### System Testing
- **Performance Testing**: Latency and throughput
- **Load Testing**: Multiple concurrent streams
- **Failover Testing**: AI provider fallback scenarios

## Deployment Architecture

### Single Facility Deployment
- **Local Installation**: On-premises server
- **Database**: Local SQLite file
- **Camera Network**: Local RTSP camera access
- **AI Processing**: Cloud API calls

### Scaling Considerations
- **Multi-Site**: Configuration replication approach
- **Load Distribution**: Resource allocation per site
- **Data Synchronization**: Report aggregation strategy

## Troubleshooting and Maintenance

### Common Issues
- **FFmpeg Installation**: Path and dependency issues
- **RTSP Connectivity**: Network and authentication problems
- **AI API Limits**: Rate limiting and quota management
- **Database Corruption**: SQLite backup and recovery

### Monitoring Points
- **Video Stream Health**: Frame rate and quality monitoring
- **AI Response Times**: Analysis performance tracking
- **Database Performance**: Query execution times
- **System Resources**: CPU and memory usage

### Backup Strategy
- **Database Backup**: Regular SQLite file copies
- **Configuration Backup**: Environment and settings
- **Log Rotation**: Prevent disk space issues