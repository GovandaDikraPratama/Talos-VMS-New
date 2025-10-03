# TALOS VMS - Project Brief

## Project Overview
**TALOS VMS** is a Video Management System with AI-powered patrol capabilities designed to stream live CCTV footage from 4 RTSP cameras and provide automated security patrol functionality with AI analysis.

## Core Requirements
- **Live View**: Real-time 2x2 camera grid display from 4 RTSP cameras on 192.168.12.120 network
- **Auto Patrol**: Snapshot capture from cameras with AI analysis for security insights
- **Simple UI**: Clean TALOS branding with dual navigation (Live View | Patrol)

## Technical Constraints
- **Network**: Must work with 192.168.12.120 RTSP cameras (channels 101, 201, 301, 401)
- **Authentication**: ISAPI endpoints require digest authentication (admin:cctv1234!)
- **Streaming**: MJPEG conversion from RTSP using FFmpeg with specific parameters
- **AI Service**: Integration with OpenWebUI API at https://gpt.alvamitra.com/api

## Camera Configuration
1. Camera 1: Main Entrance (Channel 101)
2. Camera 2: Parking Lot (Channel 201) 
3. Camera 3: Back Exit (Channel 301)
4. Camera 4: Office Area (Channel 401)

## Development Approach
- **Prototype Focus**: Simple, working demonstration over complex features
- **No Frameworks**: Pure HTML/CSS/JavaScript frontend
- **File-based Storage**: JSON files and local image storage
- **Incremental Phases**: Live View → Patrol Management → AI Analysis → Execution

## Success Criteria
- All 4 cameras stream reliably in 2x2 grid
- Patrol workflow: Create → Capture → Analyze → Execute
- AI generates actionable security checklists
- System runs on single Node.js server on port 3009