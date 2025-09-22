# CCTV Patrol System - User Workflow Storyboard

## 📱 Overview
Based on the mockup screenshots in `/screenshots/`, this document outlines the complete user workflow for the CCTV Patrol System. The system features a simple 2-menu navigation (Live View and Patrol) with comprehensive AI-powered patrol management capabilities.

## 🏗️ UI Structure Analysis

### Navigation Framework
**Brand Identity**: "TALOS" - Security Management System
**Core Navigation**:
- **Live View** - Real-time CCTV monitoring
- **Patrol** - AI-powered patrol management

## 📋 Complete User Workflow

### 🎯 **SCENE 1: Live View - Real-time Monitoring**
*Screenshot: `Live-View.png`*

#### User Context
- **Who**: Security operator starting their shift
- **Goal**: Monitor all camera feeds for real-time security surveillance
- **Environment**: Security control room, multiple monitors available

#### User Actions & Flow
1. **System Entry**
   - User logs into TALOS system
   - Default landing on Live View screen
   - System displays "Live View" title prominently

2. **Camera Grid Display**
   - **Layout**: 2x2 grid showing 4 camera feeds simultaneously
   - **Feed Areas**: Empty placeholder boxes representing MJPEG streams
   - **Visual Status**: Clean, minimal interface for focus on video content

3. **Live Monitoring Activities**
   - Monitor all 4 camera locations continuously
   - Watch for security incidents or unusual activity
   - Take manual snapshots when needed
   - Identify areas requiring closer inspection

#### Key Features Observed
- ✅ **Simple Navigation**: Two-menu sidebar (Live View, Patrol)
- ✅ **Clean Layout**: Uncluttered 4-camera grid view
- ✅ **Focus on Content**: Minimal UI elements to prioritize video feeds
- ✅ **Responsive Design**: Grid adapts to screen size

#### Technical Requirements
- MJPEG streams from 4 configured RTSP cameras
- Real-time status indicators (online/offline)
- Sub-second latency for immediate threat detection
- Manual snapshot capture capability

---

### 🛡️ **SCENE 2: Patrol Creation - AI-Powered Setup**
*Screenshot: `Create-New-Patrol.png`*

#### User Context
- **Who**: Security supervisor setting up patrol schedules
- **Goal**: Create comprehensive, AI-assisted patrol checklists
- **Trigger**: Need for systematic security inspections

#### User Actions & Flow

**Step 1: Navigation to Patrol Creation**
1. User clicks "Patrol" in left sidebar
2. System navigates to patrol management area
3. User initiates "Create New Patrol" action

**Step 2: Basic Patrol Configuration**
- **Modal Dialog**: "Form Builder Patrol" popup appears
- **Progress Indicator**: 3-step wizard (Step 1: Basic Info)
  - Choose Name ✓
  - Checklist Items ✓
  - Configure Events ✓

**Step 3: Basic Information Form**
```
Form Fields Visible:
├── Name [Text Input]
├── Time/Schedule [Dropdown Selection]
├── Report Format [Dropdown - "Report-template"]
├── Survey Type [Text Input - "Security Survey"]
├── Created Date [Text Input]
└── Description [Dropdown Selection]
```

**Step 4: Advanced Configuration (Expanded View)**
- **Checklist Section**:
  - Checkboxes for predefined items
  - ☑️ AI Smart Patrol (selected)
  - ☑️ [Additional patrol options]
  - ☑️ Smart Security Inspection

- **AI Integration Points**:
  - "ChannelFile" toggle - presumably for AI model selection
  - "🗂️" icons suggesting AI-generated content
  - Green "Configure" button for AI settings

**Step 5: Completion Actions**
- **Save Draft**: Store incomplete patrol for later
- **Submit/Deploy**: Activate the patrol schedule

#### Key Features Observed
- ✅ **Multi-step Wizard**: Progressive disclosure of complex form
- ✅ **AI Integration**: Smart patrol options with AI assistance
- ✅ **Template System**: Predefined report formats and survey types
- ✅ **Flexible Scheduling**: Time/schedule configuration options
- ✅ **Checklist Builder**: Custom inspection point creation

#### AI Integration Points
- **Smart Patrol Selection**: AI analyzes camera locations from config
- **Automated Checklist Generation**: AI suggests relevant inspection items
- **Template Optimization**: AI refines patrol templates based on location data

---

### 📊 **SCENE 3: Patrol Execution Results - AI Analysis**
*Screenshot: `Patrol-Data.png`*

#### User Context
- **Who**: Security operator reviewing completed patrol
- **Goal**: Analyze AI-generated patrol findings and take action
- **Trigger**: Completed patrol execution (manual or scheduled)

#### User Actions & Flow

**Step 1: Patrol Results Access**
1. User navigates to completed patrol from patrol list
2. System opens "Detail Patrol Point" modal
3. **Patrol ID**: #SystemCode4200001 displayed for tracking

**Step 2: Visual Evidence Review**
- **Camera Image**: Black and white security camera footage displayed
- **Timestamp**: "2024-12-04" visible in image
- **Image Quality**: High-resolution snapshot for detailed analysis
- **Visual Context**: Shows overhead view of security area (appears to be parking/corridor)

**Step 3: AI Analysis Results**
```
AI Assessment Categories:
├── Incident Level: [Security Level Indicator]
├── Asset Type: [Classification of observed elements]
├── Risk Assessment: [AI-determined threat level]
└── Recommendations: [Suggested follow-up actions]
```

**Step 4: Detailed Findings**
- **AI-Generated Report**: Natural language description of observations
- **Security Status**: Pass/Fail/Attention Required indicators
- **Confidence Scores**: AI certainty levels for each assessment
- **Action Items**: Recommended next steps based on analysis

#### Key Features Observed
- ✅ **Visual Evidence**: High-quality camera snapshots
- ✅ **AI Analysis**: Automated interpretation of security footage
- ✅ **Structured Data**: Organized presentation of findings
- ✅ **Unique Tracking**: System-generated patrol IDs
- ✅ **Actionable Intelligence**: Clear recommendations for security team

#### AI Processing Workflow
1. **Image Capture**: High-res snapshot from selected camera
2. **Context Integration**: AI receives camera location and checklist items
3. **Visual Analysis**: Computer vision processes security imagery
4. **Assessment Generation**: AI creates security evaluation and recommendations
5. **Report Compilation**: Structured findings with confidence indicators

---

### 📋 **SCENE 4: Patrol History Management - Data Overview**
*Screenshot: `Patrol-Data-Table.png`*

#### User Context
- **Who**: Security manager reviewing patrol history and trends
- **Goal**: Track patrol completion, identify patterns, export reports
- **Trigger**: Daily/weekly security review meetings

#### User Actions & Flow

**Step 1: Patrol History Access**
1. User navigates to "Patrol Data Table" view
2. System displays comprehensive patrol history
3. **Table Structure**:
   ```
   Columns: Name | Location | Type | Date | Status | Settings
   ```

**Step 2: Data Review & Analysis**
- **Patrol Entries**: Multiple completed patrol records visible
- **Status Indicators**:
  - Green "Completed" badges for successful patrols
  - Visual status differentiation for quick assessment
- **Image Thumbnails**: Security camera snapshots in rightmost column
- **Sortable Data**: Click column headers to sort by different criteria

**Step 3: Individual Record Actions**
- **Record Selection**: Click any row to view detailed patrol results
- **Settings Access**: Configuration options for each patrol type
- **Image Preview**: Thumbnail view of captured security footage
- **Export Options**: Generate reports for external review

**Step 4: Management Functions**
- **Bulk Operations**: Select multiple patrols for batch actions
- **Filter Controls**: Search and filter by date, location, status
- **Export Functions**: PDF/CSV generation for reporting
- **Trend Analysis**: Historical pattern identification

#### Key Features Observed
- ✅ **Tabular Data Management**: Clear, sortable patrol history
- ✅ **Visual Status Indicators**: Quick assessment of patrol outcomes
- ✅ **Image Integration**: Security snapshots embedded in records
- ✅ **Bulk Operations**: Efficient management of multiple patrols
- ✅ **Export Capabilities**: Data portability for external reporting

#### Data Management Workflow
1. **Historical View**: Complete patrol execution history
2. **Status Tracking**: Visual indicators for patrol success/failure
3. **Evidence Archive**: Organized storage of security imagery
4. **Performance Metrics**: Completion rates and trend analysis
5. **Compliance Reporting**: Export capabilities for audit requirements

---

## 🔄 **Complete System Workflow Integration**

### Primary User Journeys

#### 🎯 **Journey 1: Real-time Security Monitoring**
```
Live View → Monitor Feeds → Detect Issue → Manual Snapshot → Create Follow-up Patrol
```

#### 🛡️ **Journey 2: Proactive Patrol Management**
```
Patrol Menu → Create New Patrol → AI Checklist Generation → Schedule Execution → Review Results
```

#### 📊 **Journey 3: Security Operations Management**
```
Patrol History → Review Trends → Export Reports → Optimize Patrol Schedules → Update Checklists
```

### AI Integration Touch Points

#### **Intelligent Patrol Creation**
- AI analyzes camera locations from `/config` file
- Generates location-specific security checklists
- Suggests optimal patrol timing and frequency
- Creates contextual inspection questions

#### **Automated Patrol Execution**
- Captures high-resolution images during patrol time
- Processes images using vision-capable LLM (GPT-4 Vision)
- Generates natural language security assessments
- Provides actionable recommendations and risk scores

#### **Data-Driven Optimization**
- AI learns from patrol history patterns
- Optimizes checklist items based on findings
- Suggests schedule adjustments for maximum effectiveness
- Identifies security trends and anomalies

## 🎨 **UI/UX Design Principles Observed**

### **Simplicity & Focus**
- ✅ **Two-menu navigation**: Eliminates complexity
- ✅ **Clean layouts**: Prioritizes essential information
- ✅ **Consistent branding**: "TALOS" identity throughout
- ✅ **Responsive grids**: Adaptable to different screen sizes

### **Progressive Disclosure**
- ✅ **Wizard interfaces**: Step-by-step complex task completion
- ✅ **Modal dialogs**: Focused interaction without losing context
- ✅ **Expandable forms**: Basic to advanced configuration options
- ✅ **Layered information**: Summary to detailed views

### **Visual Hierarchy**
- ✅ **Clear titles**: Page purpose immediately evident
- ✅ **Status indicators**: Color-coded system states
- ✅ **Grid layouts**: Organized information presentation
- ✅ **Action buttons**: Prominent call-to-action elements

## 🚀 **Implementation Recommendations**

### **Phase 1: Core Infrastructure**
1. **Live View Implementation**: MJPEG streaming with 4-camera grid
2. **Basic Navigation**: Two-menu system with responsive design
3. **Config Integration**: Camera setup from `/config` file

### **Phase 2: AI-Powered Patrol Creation**
1. **Patrol Wizard**: Multi-step form with progressive disclosure
2. **AI Checklist Generation**: LLM integration for smart suggestions
3. **Schedule Management**: Configurable patrol timing

### **Phase 3: Intelligent Execution & Analysis**
1. **Image Capture**: High-resolution snapshots during patrols
2. **Vision Analysis**: AI-powered security assessment
3. **Report Generation**: Natural language findings with recommendations

### **Phase 4: Data Management & Optimization**
1. **Patrol History**: Comprehensive data table with search/filter
2. **Export Functions**: PDF/CSV report generation
3. **AI Learning**: Pattern recognition and optimization suggestions

---

## 📋 **Technical Specifications Derived from Mockups**

### **Frontend Requirements**
- **Framework**: Modern JavaScript (React/Vue recommended)
- **Responsive Design**: Mobile-first approach with grid layouts
- **Image Handling**: High-resolution display and thumbnail generation
- **Real-time Updates**: WebSocket integration for live status

### **Backend API Endpoints** (Inferred from UI)
```javascript
// Live View
GET /api/cameras/streams        // MJPEG stream URLs
GET /api/cameras/status         // Real-time connection status

// Patrol Creation
POST /api/patrols/create        // Wizard form submission
GET /api/patrols/templates      // AI-generated templates
POST /api/ai/generate-checklist // AI checklist generation

// Patrol Execution
POST /api/patrols/:id/execute   // Manual patrol trigger
GET /api/patrols/:id/results    // Detailed patrol findings
GET /api/patrols/:id/images     // Captured security images

// Data Management
GET /api/patrols/history        // Table data with pagination
POST /api/patrols/export        // Report generation
```

### **Database Schema** (Inferred from UI)
```sql
-- Core Tables
patrols (id, name, schedule, status, created_date)
checklist_items (id, patrol_id, description, ai_generated)
patrol_executions (id, patrol_id, execution_time, status)
ai_analyses (id, execution_id, image_path, assessment, confidence)
security_findings (id, analysis_id, type, risk_level, recommendations)
```

---

**Document Status**: ✅ Complete Analysis
**Based on**: 4 UI mockup screenshots
**Coverage**: Complete user workflow from monitoring to reporting
**AI Integration**: Comprehensive vision-based analysis and checklist generation