# Use Case Documentation - Simplified Patrol VMS

**Project:** AI-Powered CCTV Auto Patrol System (Simplified MVP)
**Version:** 1.0 Simplified
**Date:** February 5, 2026
**Status:** Proof of Concept / MVP

---

## Overview

This is a **simplified, proof-of-concept** system focused on the core value proposition:
1. Auto-capture images from CCTV cameras
2. AI analyzes images against checklists
3. Auto-generate incident reports for failed items

**Prototype Constraints:**
- Maximum 4 locations (4 CCTV cameras)
- No recurring schedules (one-time execution only)
- Simplified incident workflow (Draft → Open → Closed)
- Manual incident creation from Incident page only
- No Live View incident creation (Phase 2)

---

## Actors

| Actor | Description | Responsibilities |
|-------|-------------|-----------------|
| **User** | System operator/supervisor | Creates routes, schedules, checklists, reviews incidents |
| **System** | Automated processes | Executes patrols, captures images, AI analysis, auto-creates incidents |

---

## Module 1: Location (Camera Registry)

### Purpose
Store CCTV camera information for patrol points to reference.

### Entity Structure
```
Location:
├── Name (e.g., "Lobby", "Parking", "Warehouse")
├── CCTV IP Address (e.g., 192.168.1.10)
├── Username
└── Password
```

### Use Cases

#### UC-1.1: Add New Location
**Actor:** User
**Goal:** Register a new CCTV camera in the system

**Flow:**
1. User navigates to Location page
2. User clicks "Add Location" button
3. User enters:
   - Location name (e.g., "Lobby")
   - CCTV IP address
   - Username
   - Password
4. User saves
5. System validates and stores location

**Prototype Constraint:** Maximum 4 locations

---

#### UC-1.2: Edit Location
**Actor:** User
**Goal:** Update camera connection details

**Flow:**
1. User selects location from list
2. User clicks "Edit"
3. User modifies fields (IP, credentials, name)
4. User saves
5. System updates location

---

#### UC-1.3: Delete Location
**Actor:** User
**Goal:** Remove a location from the system

**Flow:**
1. User selects location from list
2. User clicks "Delete"
3. System shows confirmation
4. User confirms
5. System removes location

**Note:** Should warn if location is used in any patrol routes

---

#### UC-1.4: View All Locations
**Actor:** User
**Goal:** See all registered cameras

**Flow:**
1. User navigates to Location page
2. System displays table of all locations with:
   - Name
   - IP Address
   - Status (online/offline) - if implemented
3. User can filter/search locations

---

## Module 2: Checklist

### Purpose
Manage inspection templates that define what to check at each patrol point.

### Entity Structure
```
Checklist:
├── ID (auto-generated, e.g., "240221113855")
├── Name (e.g., "Point 1", "Perpus CCTV Patrol")
├── Creator (User name)
├── Description
├── Timestamp
└── Checklist Items:
    ├── Item 1: "Cek kotak umpan" (Check bait box)
    ├── Item 2: "Ganti umpan" (Change bait)
    └── Item 3: "Tutup Pintu" (Close door)
```

### Use Cases

#### UC-2.1: Create Checklist Manually
**Actor:** User
**Goal:** Create a new checklist template by typing items manually

**Flow:**
1. User navigates to Checklist page
2. User clicks "Add" button
3. User enters:
   - Judul Field (Title)
   - Deskripsi (Description)
4. User adds checklist items:
   - Clicks "TAMBAH OPSI" (Add Option)
   - Types checkbox item text
   - Repeats for all items
5. User clicks "Save"
6. System generates checklist ID and saves

**Result:** Checklist template saved in library

---

#### UC-2.2: Generate Checklist Using AI (From Patrol Route)
**Actor:** User
**Goal:** Let AI analyze a CCTV image and generate checklist items automatically

**Context:** This happens during patrol route creation/editing

**Flow:**
1. User is creating/editing a patrol route
2. User adds a patrol point and selects a Location
3. In the "Form" (Checklist) column, user sees:
   - Dropdown to select existing checklist
   - **"Generate Checklist" button** below dropdown
4. User clicks "Generate Checklist" button
5. System:
   - Captures current image from selected Location's CCTV
   - Sends image to AI with prompt: "Analyze this image and generate relevant inspection checklist items"
   - AI returns list of checklist items (e.g., "Door is closed", "No unauthorized persons", "Fire extinguisher present")
6. System shows AI-generated items to user
7. User can:
   - Edit item text
   - Delete items
   - Add more items manually
8. User saves checklist with a name
9. System creates new checklist in library
10. System auto-assigns this checklist to the current patrol point

**Result:** AI-generated checklist saved and assigned to patrol point

---

#### UC-2.3: Edit Existing Checklist
**Actor:** User
**Goal:** Modify a checklist template

**Flow:**
1. User selects checklist from list
2. User clicks "Edit"
3. User modifies:
   - Title, description
   - Add/edit/delete checklist items
4. User saves
5. System updates checklist

**Note:** Changes apply to all patrol points using this checklist

---

#### UC-2.4: Delete Checklist
**Actor:** User
**Goal:** Remove a checklist template

**Flow:**
1. User selects checklist from list
2. User clicks "HAPUS" (Delete)
3. System confirms deletion
4. User confirms
5. System removes checklist

**Note:** Should warn if checklist is used in patrol routes

---

#### UC-2.5: View Checklist Library
**Actor:** User
**Goal:** Browse all available checklist templates

**Flow:**
1. User navigates to Checklist page
2. System displays table of all checklists:
   - ID
   - Name
   - Creator
   - Description
   - Timestamp
3. User can filter/search checklists

---

## Module 3: Patrol Route

### Purpose
Define a sequence of patrol points (locations to check) that form a complete patrol route.

### Entity Structure
```
Patrol Route:
├── Route Number (auto-generated, e.g., "PR#00008")
├── Route Name (e.g., "Hybrid QR & NFC", "Night Patrol")
├── Patrol Pattern (e.g., "In Order")
├── Duration (estimated, e.g., "60 menit")
└── Patrol Points (ordered list):
    ├── Point 1:
    │   ├── Location (Required) - e.g., "Lobby"
    │   ├── Type (e.g., "CCTV Capture")
    │   ├── Checklist (Optional) - e.g., "Point 1 Checklist"
    ├── Point 2:
    │   ├── Location - e.g., "Parking"
    │   ├── Type
    │   └── Checklist (Optional)
    └── ...
```

### Use Cases

#### UC-3.1: Create Patrol Route
**Actor:** User
**Goal:** Define a new patrol route with multiple patrol points

**Flow:**
1. User navigates to Patrol (Routes) page
2. User clicks "Add Route" (or similar)
3. User enters:
   - Route Name (e.g., "Night Perimeter Check")
   - Route Number (auto-generated)
   - Patrol Pattern (e.g., "In Order")
4. User adds patrol points:
   - Clicks "+ ADD PATROL POINT"
   - Selects **Location** (Lokasi) from dropdown
   - Selects **Type** (Jenis) - e.g., "CCTV Capture"
   - **Optional:** Selects **Checklist** (Form) from dropdown
     - OR clicks "Generate Checklist" button (see UC-2.2)
   - Repeats for each patrol point
5. User can reorder points (drag-drop or up/down buttons)
6. User clicks "✓ UPDATE" to save
7. System creates patrol route

**Result:** Patrol route created with ordered patrol points

---

#### UC-3.2: Edit Patrol Route
**Actor:** User
**Goal:** Modify an existing patrol route

**Flow:**
1. User selects route from list
2. User clicks "Edit"
3. User can:
   - Change route name, pattern
   - Add new patrol points
   - Edit existing points (change location, checklist)
   - Delete patrol points (click "HAPUS" on point row)
   - Reorder patrol points
4. User clicks "✓ UPDATE"
5. System updates route

---

#### UC-3.3: Delete Patrol Route
**Actor:** User
**Goal:** Remove a patrol route

**Flow:**
1. User selects route from list
2. User clicks "Delete"
3. System confirms deletion
4. User confirms
5. System removes route

**Note:** Should warn if route has active schedules

---

#### UC-3.4: View All Patrol Routes
**Actor:** User
**Goal:** See all defined patrol routes

**Flow:**
1. User navigates to Patrol page
2. System displays list/table of routes with:
   - Route Number
   - Route Name
   - Number of patrol points
   - Status
3. User can filter/search routes

---

## Module 4: Patrol Schedule (Shift Schedule)

### Purpose
Schedule when a patrol route should be executed (one-time execution for MVP).

### Entity Structure
```
Patrol Schedule:
├── Schedule ID (auto-generated, e.g., "PS#00104")
├── Title (e.g., "Night Shift Patrol")
├── Description
├── Patrol Route (Reference to which route to execute)
├── Due Date (when to run, e.g., "05/02/2026")
├── Due Time (e.g., "22:00")
├── Assigned To (User name, e.g., "Stefanus Juanto")
├── Priority (Low/Medium/High)
├── Status (Not Started / Open / Closed)
└── Recurring (Phase 2 - keep unchecked for MVP)
```

### Relationship
- 1 Patrol Route can have multiple Shift Schedules
- 1 Shift Schedule references 1 Patrol Route
- Schedules are created FROM the Patrol Route page

### Use Cases

#### UC-4.1: Create Patrol Schedule
**Actor:** User
**Goal:** Schedule a patrol route to run at a specific date/time

**Context:** User is viewing/editing a Patrol Route

**Flow:**
1. User is on Patrol Route detail page
2. User scrolls to "Shift Schedule" section at bottom
3. User clicks "+ NEW SHIFT SCHEDULE"
4. Modal opens with form
5. User enters:
   - Schedule ID (auto-generated, e.g., "PS#00104")
   - Judul (Title)
   - Deskripsi (Description)
   - **Ulangi (Repeat)**: Keep UNCHECKED (for MVP - no recurring)
   - Batas Waktu (Due Date): Select date (e.g., "05/02/2026")
   - Tenggat Waktu (Due Time): Select time (e.g., "22:00")
   - Ditugaskan Kepada (Assigned To): Select user
   - Prioritas (Priority): Low/Medium/High
   - Status: Not Started
6. User clicks "SAVE"
7. System creates schedule linked to current patrol route
8. Schedule appears in Shift Schedule table

**Result:** One-time schedule created for the patrol route

---

#### UC-4.2: Run Patrol Manually
**Actor:** User
**Goal:** Execute a patrol immediately (outside scheduled time)

**Flow:**
1. User navigates to Patrol Schedule page
2. User finds the schedule to run
3. User clicks "Run Now" button (or similar)
4. System immediately starts patrol execution (see UC-4.4)
5. Status changes to "Open"

**Alternative:** User can run from Patrol Route page directly

---

#### UC-4.3: Automatic Patrol Execution (Scheduled)
**Actor:** System
**Goal:** Automatically execute patrol when scheduled date/time arrives

**Flow:**
1. System monitors all schedules with status "Not Started"
2. When current date/time matches schedule's Due Date/Time
3. System automatically triggers patrol execution (see UC-4.4)
4. Status changes from "Not Started" to "Open"

---

#### UC-4.4: Execute Patrol Route (Core Flow)
**Actor:** System
**Goal:** Process all patrol points in sequence, capture images, analyze checklists

**Trigger:** Manual (UC-4.2) or Scheduled (UC-4.3)

**Flow:**
1. System sets schedule status to "Open"
2. System retrieves patrol route and all patrol points (in order)
3. **For each patrol point in sequence:**

   a. System captures current image from Location's CCTV

   b. System stores captured image with metadata:
      - Timestamp
      - Location
      - Patrol point reference
      - Schedule reference

   c. **If patrol point has a Checklist assigned:**
      - System sends captured image + checklist items to AI
      - AI analyzes image against each checklist item
      - AI returns results for each item:
        - ✓ Checked (passed) - item condition is met
        - ☐ Unchecked (failed) - item condition NOT met
        - Unable to assess (if image unclear)

      d. **For each UNCHECKED (failed) checklist item:**
         - System creates a new Incident (see UC-5.1)
         - Incident status = "Draft"
         - Incident includes:
           - Title: Failed checklist item text
           - Photo: Captured CCTV image
           - Location: From patrol point
           - Link to this Shift Schedule
           - Reporter: "SYSTEM"

   e. System moves to next patrol point

4. When all patrol points processed:
   - System sets schedule status to "Closed"
   - System records completion time
   - System stores all captured images
   - System logs execution results

**Result:**
- Patrol completed
- Images captured and stored
- Incidents auto-created (Draft status) for failed checklist items
- Schedule status = Closed

**Error Handling:**
- If camera offline: Log error, skip that patrol point, continue to next
- If AI service error: Log error, mark point as "Unable to assess", continue
- System completes as many points as possible

---

#### UC-4.5: View Patrol Schedule History
**Actor:** User
**Goal:** See all past and upcoming patrol schedules

**Flow:**
1. User navigates to Patrol Schedule page
2. System displays table of all schedules:
   - Schedule ID
   - Route name
   - Due Date/Time
   - Assigned To
   - Priority
   - Status (Not Started/Open/Closed)
3. User can filter by:
   - Status
   - Date range
   - Route
   - Assigned user
4. User can search schedules

---

#### UC-4.6: Edit Patrol Schedule
**Actor:** User
**Goal:** Modify a schedule before it runs

**Flow:**
1. User selects schedule with status "Not Started"
2. User clicks "Edit"
3. User modifies:
   - Due Date/Time
   - Assigned To
   - Priority
   - Description
4. User saves
5. System updates schedule

**Note:** Can only edit schedules with status "Not Started"

---

#### UC-4.7: Delete Patrol Schedule
**Actor:** User
**Goal:** Cancel a scheduled patrol

**Flow:**
1. User selects schedule
2. User clicks "Delete"
3. System confirms
4. User confirms
5. System removes schedule

**Note:** Can delete schedules with any status (to cancel or remove history)

---

## Module 5: Incident

### Purpose
Track and manage issues found during patrols or reported manually.

### Entity Structure
```
Incident:
├── Incident ID (auto-generated, e.g., "ICD#00032")
├── Reporter (User name or "SYSTEM")
├── Title (e.g., "Gelas tdk pada tempatnya" or failed checklist item)
├── Priority (Low/Medium/High)
├── Category (e.g., "Tidak Sesuai Prosedur")
├── Status (Draft / Open / Closed)
├── Date (timestamp)
├── Description
├── Location (which location/camera)
├── Photo (CCTV image or uploaded photo)
├── Link to Shift Schedule (if auto-created from patrol)
└── Notes/Timeline (activity log)
```

### Use Cases

#### UC-5.1: Auto-Create Incident (During Patrol Execution)
**Actor:** System
**Goal:** Automatically create incident when AI detects failed checklist item

**Context:** Called during UC-4.4 (Execute Patrol Route)

**Flow:**
1. AI analyzes captured image against checklist
2. AI marks checklist item as ☐ Unchecked (failed)
3. System automatically creates new incident:
   - Incident ID: Auto-generated (e.g., "ICD#00035")
   - Reporter: "SYSTEM"
   - Title: Failed checklist item text (e.g., "Tutup Pintu")
   - Priority: Medium (default, or based on checklist item priority)
   - Category: Auto-assigned based on context
   - **Status: "Draft"** (requires manual review)
   - Date: Current timestamp
   - Description: AI reasoning (why it failed)
   - Location: From patrol point
   - Photo: Captured CCTV image
   - Link to Shift Schedule: Reference to current execution
4. System saves incident
5. System adds note: "Auto-created from patrol execution PS#XXXXX"

**Important:**
- **One incident per failed checklist item** (3 failed = 3 incidents)
- **Default status is "Draft"** (not "Open")
- Requires manual review and confirmation

**Result:** Incident created with Draft status, pending user review

---

#### UC-5.2: Review Draft Incidents
**Actor:** User
**Goal:** Review auto-created incidents and confirm relevant ones

**Flow:**
1. User navigates to Incident page
2. User filters by Status = "Draft"
3. System shows all Draft incidents (auto-created by patrols)
4. For each incident, user:
   - Views photo
   - Reads AI reasoning
   - Checks checklist item that failed
   - Verifies location
5. User decides:
   - **If valid:** Change status to "Open" (confirms incident)
   - **If false positive:** Change status to "Closed" or delete
   - **If needs more info:** Leave as "Draft", add notes
6. User saves changes

**Result:** Valid incidents moved to "Open" status for action

---

#### UC-5.3: Create Incident Manually
**Actor:** User
**Goal:** Report an issue manually (not from patrol)

**Flow:**
1. User navigates to Incident page
2. User clicks "Add Incident" (or similar)
3. User fills in form:
   - Title
   - Priority (Low/Medium/High)
   - Category
   - Status (can set directly: Draft/Open/Closed)
   - Description
   - Location (dropdown)
   - Photo (upload image file)
4. User saves
5. System creates incident:
   - Auto-generates Incident ID
   - Sets Reporter = current user name
   - Sets Date = current timestamp
   - No link to Shift Schedule (manual incident)
6. System adds note: "Manually created by [User Name]"

**Result:** Incident created manually

---

#### UC-5.4: Update Incident Status
**Actor:** User
**Goal:** Change incident status as work progresses

**Flow:**
1. User opens incident detail
2. User changes Status dropdown:
   - Draft → Open (confirm incident)
   - Open → Closed (resolve incident)
3. User adds notes explaining status change
4. User saves
5. System updates incident and logs status change in Notes

**Status Flow:**
```
Draft → Open → Closed

Draft  = Auto-created, pending review
Open   = Confirmed, being worked on
Closed = Resolved
```

---

#### UC-5.5: Add Notes to Incident
**Actor:** User
**Goal:** Document actions taken or observations

**Flow:**
1. User opens incident detail
2. User scrolls to Notes section
3. User types note in text area
4. User saves
5. System adds note with:
   - User avatar/name
   - Timestamp
   - Note content
6. Note appears in timeline

**Result:** Activity logged in incident timeline

---

#### UC-5.6: View All Incidents
**Actor:** User
**Goal:** See all incidents in the system

**Flow:**
1. User navigates to Incident page
2. System displays table of incidents:
   - ID
   - Title
   - Date
   - Reporter
   - Priority
   - Status
   - Description
   - Photo (thumbnail)
   - Location
3. User can:
   - Filter by Status (Draft/Open/Closed)
   - Filter by Priority
   - Filter by Location
   - Filter by Date range
   - Search by title/description
4. User clicks incident row to view details

---

#### UC-5.7: View Incident Details
**Actor:** User
**Goal:** See full information about an incident

**Flow:**
1. User clicks incident from list
2. System displays incident detail page/modal:
   - All incident fields
   - Full-size photo
   - Link to Shift Schedule (if auto-created)
   - Complete Notes timeline
3. User can edit fields, update status, add notes
4. User saves changes

---

#### UC-5.8: Link Incident to Patrol Execution
**Actor:** User
**Goal:** See which patrol execution found this incident

**Context:** For auto-created incidents only

**Flow:**
1. User opens incident detail
2. User sees "Shift Schedule" section showing:
   - Schedule ID
   - Route name
   - Date/Time
   - Assigned To
   - Status
3. User can click to view full patrol execution results

**Result:** User understands context of how incident was discovered

---

#### UC-5.9: Delete Incident
**Actor:** User
**Goal:** Remove an incident (e.g., false positive)

**Flow:**
1. User selects incident
2. User clicks "Delete"
3. System confirms
4. User confirms
5. System removes incident

---

## Module 6: Live View

### Purpose
View real-time camera feeds from all 4 locations simultaneously.

### Entity Structure
```
Live View:
└── 2x2 Grid displaying 4 camera feeds:
    ├── Top-left: Location 1 (e.g., Lobby)
    ├── Top-right: Location 2 (e.g., Parking)
    ├── Bottom-left: Location 3 (e.g., Warehouse)
    └── Bottom-right: Location 4 (e.g., Back Door)
```

**Prototype Constraint:** Maximum 4 locations = 2x2 grid

### Use Cases

#### UC-6.1: View All Camera Feeds
**Actor:** User
**Goal:** Monitor all 4 locations simultaneously in real-time

**Flow:**
1. User navigates to Live View page
2. System displays 2x2 grid with all 4 camera feeds
3. Each camera tile shows:
   - Location name
   - Live video stream
   - Status indicator (🟢 Online / 🔴 Offline)
   - IP address
4. User can see all feeds at once

**Result:** User has overview of all locations

---

#### UC-6.2: View Camera Status
**Actor:** User
**Goal:** Check which cameras are operational

**Flow:**
1. User views Live View page
2. System shows status for each camera:
   - 🟢 Online: Green indicator + live stream
   - 🔴 Offline: Red indicator + "No signal" message
3. User can quickly identify offline cameras

**Result:** User knows which cameras need attention

---

#### UC-6.3: Select Individual Camera (Full Screen)
**Actor:** User
**Goal:** View a single camera in larger detail

**Flow:**
1. User clicks on a camera tile in the grid
2. System expands that camera feed to full screen
3. User sees larger view of selected location
4. User clicks "Back" or closes to return to 2x2 grid

**Result:** User can see more detail from specific camera

**Note:** Phase 2 feature - MVP shows 2x2 grid only

---

### Out of Scope for MVP

- Manual incident creation from Live View (keep it on Incident page only)
- PTZ camera controls from Live View (Phase 2)
- Recording/snapshot from Live View (Phase 2)
- Full screen individual camera view (Phase 2)
- Grid layout options (1x1, 3x3, etc.) - Fixed 2x2 for MVP

---

## Module 7: Patrol Report

### Purpose
View historical patrol execution results, review captured images, and track incidents found during patrols.

### Entity Structure
```
Patrol Report:
├── Execution List (chronological)
│   ├── Execution ID
│   ├── Route Name
│   ├── Date/Time
│   ├── Status (Complete/Partial/Failed)
│   ├── Points Checked (e.g., 4/4)
│   └── Incidents Created count
└── Execution Detail (per execution)
    ├── Summary (times, duration, status)
    ├── Point-by-Point Results
    │   ├── Captured Images
    │   ├── Checklist Results
    │   └── AI Reasoning
    └── Incidents Created (list with links)
```

### Use Cases

#### UC-7.1: View Patrol Execution History
**Actor:** User
**Goal:** See all past patrol executions in chronological order

**Flow:**
1. User navigates to Patrol Report page
2. System displays table of all patrol executions:
   - Execution ID (e.g., "PS#00097-1")
   - Route Name
   - Date/Time executed
   - Status (✓ Complete, ⚠️ Partial, ❌ Failed)
   - Points Checked (e.g., "4/4" or "3/4")
   - Incidents Created (count)
3. Executions listed newest first (descending order)
4. Shows all executions (no pagination for MVP)

**Result:** User sees complete patrol history

---

#### UC-7.2: Filter Patrol Executions
**Actor:** User
**Goal:** Find specific patrol executions

**Flow:**
1. User is on Patrol Report page
2. User uses filter options:
   - **Date Range:** Last 7 days, Last 30 days, Last 90 days, Custom range
   - **Route:** All routes, or specific route from dropdown
   - **Status:** All, Complete only, Partial only, Failed only
3. User clicks "Apply"
4. System refreshes list showing filtered results
5. User can click "Reset" to clear filters

**Result:** User sees only relevant executions

---

#### UC-7.3: View Execution Details
**Actor:** User
**Goal:** See complete details of a patrol execution

**Flow:**
1. User clicks on an execution row from list
2. System displays execution detail view showing:

   **Summary Section:**
   - Execution ID
   - Route name
   - Schedule reference (if scheduled)
   - Status (Complete/Partial/Failed)
   - Start time, End time, Duration
   - Points checked count
   - Incidents created count

   **Point-by-Point Results:**
   For each patrol point in order:
   - Point number and location name
   - Time checked
   - Status (✓ Success or ❌ Failed)
   - Captured images (thumbnails)
   - Checklist used (if any)
   - Checklist results:
     - ✓ Item passed: "Door is closed"
     - ✗ Item failed: "Fire extinguisher present → Incident #ICD#00145"
   - AI reasoning (why items failed)

   **Incidents Section:**
   - Table of incidents created during this patrol
   - Each incident shows: ID, Title, Location, Priority, Status
   - Click incident ID to view incident details

3. User can click "Back to List" to return

**Result:** User sees complete patrol execution record

---

#### UC-7.4: View Captured Images
**Actor:** User
**Goal:** See the actual CCTV images captured during patrol

**Flow:**
1. User is viewing execution details
2. User sees thumbnail images for each patrol point
3. User clicks thumbnail image
4. System opens image in full size (modal/lightbox or new tab)
5. User can view full resolution image
6. User closes image to return to detail view

**Result:** User can verify what the camera captured

---

#### UC-7.5: Navigate to Incident from Report
**Actor:** User
**Goal:** View details of an incident found during patrol

**Flow:**
1. User is viewing execution details
2. User sees incident in "Incidents Created" section
3. User clicks incident ID (e.g., "ICD#00145")
4. System navigates to Incident detail page for that incident
5. User can view/edit incident details
6. User can return to patrol report

**Result:** User can act on incidents directly from report

---

#### UC-7.6: Review Failed Patrol Points
**Actor:** User
**Goal:** Understand why a patrol was marked as Partial or Failed

**Flow:**
1. User views execution with status "⚠️ Partial" or "❌ Failed"
2. User sees execution detail showing:
   - Which points succeeded (✓)
   - Which points failed (❌) with reason:
     - "Camera Offline"
     - "AI Service Error"
     - "Network Timeout"
3. User can identify which location/camera needs attention

**Result:** User knows what went wrong and can take corrective action

---

#### UC-7.7: Compare Patrol Results Over Time
**Actor:** User
**Goal:** Track patrol performance trends

**Flow:**
1. User views Patrol Report list
2. User filters by specific route
3. User sees multiple executions of same route over time
4. User compares:
   - Success rates (4/4 vs 3/4)
   - Incident counts
   - Duration changes
5. User identifies patterns (e.g., "Warehouse camera always fails at night")

**Result:** User can identify recurring issues for improvement

**Note:** Analytics dashboard with charts is Phase 2

---

### MVP Scope for Patrol Report

**Must Have (Phase 1):**
- ✅ List all patrol executions (no pagination, show all)
- ✅ Filter by date range, route, status
- ✅ Click to view execution detail
- ✅ Point-by-point results with timestamps
- ✅ Display captured images (thumbnails + full size click)
- ✅ Show checklist results (pass/fail, no confidence scores)
- ✅ Show AI reasoning for failed items
- ✅ Link to incidents created
- ✅ Execution timeline (start/end/duration)
- ✅ Error states for offline cameras/failures

**Nice to Have (Phase 2):**
- 📊 Summary statistics dashboard (total patrols, success rate)
- 📈 Trend charts (completion rate over time)
- 📥 Export to PDF/Excel
- 🔄 Re-run failed patrol points
- 📋 Mark execution as "reviewed"
- 🏷️ Add notes to execution
- 📧 Email report
- 📄 Pagination (when data grows)
- 🔢 AI confidence scores display

---

## Key User Flows

### Flow A: Setup Phase (First Time Setup)

1. **Add Locations** (UC-1.1)
   - Add 4 CCTV cameras (Lobby, Parking, Warehouse, Back Door)

2. **Create Checklists** (UC-2.1 or UC-2.2)
   - Option A: Create manually
   - Option B: Use AI to generate from camera images

3. **Create Patrol Route** (UC-3.1)
   - Define route name
   - Add patrol points (select locations + optional checklists)
   - Save route

4. **Create Schedule** (UC-4.1)
   - Schedule route to run at specific date/time
   - Or leave unscheduled for manual runs

---

### Flow B: Daily Operations - Manual Patrol Run

1. **Run Patrol Manually** (UC-4.2)
   - User triggers patrol execution
   - System executes patrol (UC-4.4):
     - Captures images from each location
     - AI analyzes against checklists
     - Auto-creates Draft incidents for failures

2. **Review Draft Incidents** (UC-5.2)
   - User reviews auto-created Draft incidents
   - Confirms valid ones (change to Open)
   - Rejects false positives (close or delete)

3. **Work on Open Incidents** (UC-5.4)
   - User takes action on confirmed incidents
   - Adds notes documenting actions
   - Changes status to Closed when resolved

4. **View Patrol Report** (Module 7)
   - Review execution results
   - Check captured images
   - Analyze patrol performance

---

### Flow C: Daily Operations - Scheduled Patrol

1. **System Automatically Runs Patrol** (UC-4.3)
   - Scheduled date/time arrives
   - System executes patrol (UC-4.4)
   - Auto-creates Draft incidents

2. **User Receives Notification** (Future)
   - User checks Incident page
   - Sees new Draft incidents

3. **Review and Act on Incidents** (same as Flow B steps 2-4)

---

### Flow D: AI-Generated Checklist Workflow

1. **Start Creating Patrol Route** (UC-3.1)
   - User adds patrol point
   - Selects Location

2. **Generate Checklist with AI** (UC-2.2)
   - User clicks "Generate Checklist" button
   - System captures current CCTV image
   - AI analyzes image and generates checklist items
   - User reviews, edits, saves checklist
   - Checklist auto-assigned to patrol point

3. **Use Checklist in Future Patrols**
   - Saved checklist appears in library
   - Can be reused in other patrol points

---

## Success Metrics (Proof of Concept)

1. **Auto-capture works:** System successfully captures images from 4 CCTV cameras
2. **AI analysis works:** AI correctly analyzes images against checklist items
3. **Incident auto-creation works:** System creates Draft incidents for failed items
4. **End-to-end flow works:** User can setup → schedule → run patrol → review incidents
5. **Time saved:** Automated patrol is faster than manual inspection

---

## Out of Scope for MVP

- Recurring schedules (Phase 2)
- Live View incident creation (Phase 2)
- PTZ camera control (Phase 2)
- Multi-camera patrol points (Phase 2)
- User management / roles (single user for MVP)
- Notifications / alerts (Phase 2)
- Advanced reporting / analytics (Phase 2)
- Mobile app (Phase 2)

---

**Document History**

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-05 | Discussion with User | Initial simplified MVP use cases |
