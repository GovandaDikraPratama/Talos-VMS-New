# Tutorial Lengkap: Membangun TALOS VMS dari Nol

> **TALOS VMS** adalah Video Management System dengan kemampuan AI Patrol otomatis. Sistem ini melakukan streaming CCTV live dari kamera RTSP dan menjalankan patrol keamanan otomatis dengan analisis AI.

---

## Daftar Isi

1. [Gambaran Umum Sistem](#1-gambaran-umum-sistem)
2. [Prasyarat & Instalasi Tools](#2-prasyarat--instalasi-tools)
3. [Inisialisasi Project](#3-inisialisasi-project)
4. [Struktur Direktori](#4-struktur-direktori)
5. [Konfigurasi Kamera (.env)](#5-konfigurasi-kamera-env)
6. [Phase 1: Live View Streaming](#phase-1-live-view-streaming)
   - [6. Data Layer – DataManager](#6-data-layer--datamanager)
   - [7. Camera Config Loader](#7-camera-config-loader)
   - [8. MJPEG Streamer Service](#8-mjpeg-streamer-service)
   - [9. Stream Routes](#9-stream-routes)
   - [10. Frontend HTML & CSS](#10-frontend-html--css)
   - [11. Frontend JavaScript – Live View](#11-frontend-javascript--live-view)
   - [12. Main Server Entry Point](#12-main-server-entry-point)
7. [Phase 2: Patrol Management](#phase-2-patrol-management)
   - [13. Locations API](#13-locations-api)
   - [14. Checklists API](#14-checklists-api)
   - [15. Routes API](#15-routes-api)
   - [16. Schedules API](#16-schedules-api)
   - [17. Snapshot Service](#17-snapshot-service)
   - [18. AI Service (Two-Stage Analysis)](#18-ai-service-two-stage-analysis)
   - [19. Execution Engine](#19-execution-engine)
   - [20. Executions API (Reports)](#20-executions-api-reports)
   - [21. Incidents API](#21-incidents-api)
8. [Menjalankan Sistem](#8-menjalankan-sistem)
9. [Alur Kerja Lengkap](#9-alur-kerja-lengkap)
10. [Troubleshooting](#10-troubleshooting)

---

## 1. Gambaran Umum Sistem

TALOS VMS dibangun di atas stack berikut:

```
Backend  : Node.js + Express
Streaming: FFmpeg (RTSP → MJPEG)
AI       : OpenWebUI / API kompatibel OpenAI
Database : JSON file-based (tidak perlu database eksternal)
Frontend : Vanilla HTML + CSS + JavaScript
```

### Alur Data Utama

```
[Kamera RTSP] ──FFmpeg──► [MJPEG Stream] ──HTTP──► [Browser Live View]
                                ↓
[ISAPI HTTP]  ──curl───► [Snapshot .jpg] ──base64──► [AI Service]
                                                          ↓
                                                   [Checklist JSON]
                                                          ↓
                                                  [Execution Report]
                                                          ↓
                                                  [Incident Draft]
```

---

## 2. Prasyarat & Instalasi Tools

### Sistem Operasi
Tutorial ini diuji di macOS, Linux, dan Windows (dengan WSL2).

### Instalasi Node.js
```bash
# macOS dengan Homebrew
brew install node

# Ubuntu/Debian
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Verifikasi
node --version  # >= 16.0.0
npm --version   # >= 8.0.0
```

### Instalasi FFmpeg
FFmpeg digunakan untuk mengkonversi RTSP stream ke MJPEG.

```bash
# macOS
brew install ffmpeg

# Ubuntu/Debian
sudo apt-get install -y ffmpeg

# Verifikasi
ffmpeg -version
```

### Akses Kamera RTSP
Pastikan kamera Hikvision (atau kompatibel) dapat diakses dari jaringan lokal:
- **RTSP Port**: 554
- **HTTP Port**: 80
- **Autentikasi**: Digest Authentication
- **Format URL RTSP**: `rtsp://user:pass@ip:554/Streaming/Channels/[101|201|301|401]`
- **Format URL Snapshot**: `http://user:pass@ip/ISAPI/Streaming/channels/[101|201|301|401]/picture`

---

## 3. Inisialisasi Project

```bash
# Buat direktori project
mkdir patrolvms
cd patrolvms

# Buat struktur awal
mkdir -p server/routes
mkdir -p server/services
mkdir -p server/utils
mkdir -p server/public/css
mkdir -p server/public/js/modules
mkdir -p server/public/js/utils
mkdir -p server/data/snapshots

# Masuk ke server dan init npm
cd server
npm init -y
```

### Install Dependensi

```bash
npm install express dotenv axios uuid fluent-ffmpeg multer node-fetch sharp node-abort-controller
npm install --save-dev nodemon
```

Penjelasan setiap paket:
| Package | Kegunaan |
|---------|----------|
| `express` | Web framework untuk REST API |
| `dotenv` | Load environment variables dari file `.env` |
| `axios` | HTTP client untuk koneksi ke kamera |
| `uuid` | Generate unique ID untuk patrol, execution, dll |
| `fluent-ffmpeg` | Wrapper FFmpeg (opsional, kita gunakan `spawn` langsung) |
| `multer` | Middleware upload file |
| `node-fetch` | Fetch API untuk Node.js < 18 |
| `sharp` | Kompresi gambar sebelum dikirim ke AI |
| `nodemon` | Auto-restart server saat development |

### Update `package.json` scripts

```json
{
  "scripts": {
    "start": "node server.js",
    "dev": "NODE_ENV=development nodemon server.js"
  },
  "engines": {
    "node": ">=16.0.0"
  }
}
```

---

## 4. Struktur Direktori

Setelah selesai, struktur project akan seperti ini:

```
patrolvms/
├── .env                          # Konfigurasi kamera & AI (tidak di-commit)
├── .env.example                  # Template konfigurasi
├── Tutorial.md                   # File ini
└── server/
    ├── server.js                 # Entry point, setup Express + routes
    ├── package.json
    ├── data/
    │   ├── locations.json        # Data lokasi/kamera
    │   ├── checklists.json       # Template checklist AI
    │   ├── routes.json           # Rute patrol (urutan titik)
    │   ├── schedules.json        # Jadwal patrol
    │   ├── executions.json       # Histori eksekusi patrol
    │   ├── incidents.json        # Draft insiden dari AI
    │   └── snapshots/            # File .jpg hasil capture
    ├── routes/
    │   ├── stream.js             # Endpoint MJPEG streaming
    │   ├── locations.js          # CRUD lokasi/kamera
    │   ├── checklists.js         # CRUD checklist
    │   ├── routes.js             # CRUD rute patrol
    │   ├── schedules.js          # CRUD jadwal + trigger eksekusi
    │   ├── executions.js         # Read-only histori eksekusi
    │   ├── incidents.js          # CRUD insiden
    │   ├── snapshots.js          # Serve file snapshot
    │   └── patrolManagement.js   # API patrol (legacy)
    ├── services/
    │   ├── mjpegStreamer.js       # Core streaming RTSP → MJPEG
    │   ├── snapshotService.js    # Capture snapshot via ISAPI/FFmpeg
    │   ├── aiService.js          # Analisis AI dua tahap
    │   └── executionEngine.js    # Orkestrasi eksekusi patrol
    ├── utils/
    │   ├── dataManager.js        # CRUD generik berbasis JSON file
    │   └── cameraConfig.js       # Load konfigurasi kamera
    └── public/
        ├── index.html            # UI utama (SPA)
        ├── css/
        │   └── styles.css
        └── js/
            ├── liveView.js       # Manajemen kamera live
            └── modules/          # Module UI per halaman
```

---

## 5. Konfigurasi Kamera (.env)

Buat file `.env` di root project (sejajar dengan folder `server/`):

```bash
# Di direktori patrolvms/
cp server/.env.example .env
```

Edit file `.env`:

```ini
# ========================================
# CAMERA CONFIGURATION
# ========================================
# Camera 1 - Main Entrance
CAMERA_1_NAME=Main Entrance
CAMERA_1_RTSP=rtsp://admin:password@192.168.1.100:554/Streaming/Channels/101
CAMERA_1_HTTP=http://admin:password@192.168.1.100/ISAPI/Streaming/channels/101/picture

# Camera 2 - Parking Lot
CAMERA_2_NAME=Parking Lot
CAMERA_2_RTSP=rtsp://admin:password@192.168.1.100:554/Streaming/Channels/201
CAMERA_2_HTTP=http://admin:password@192.168.1.100/ISAPI/Streaming/channels/201/picture

# Camera 3 - Back Exit
CAMERA_3_NAME=Back Exit
CAMERA_3_RTSP=rtsp://admin:password@192.168.1.100:554/Streaming/Channels/301
CAMERA_3_HTTP=http://admin:password@192.168.1.100/ISAPI/Streaming/channels/301/picture

# Camera 4 - Office Area
CAMERA_4_NAME=Office Area
CAMERA_4_RTSP=rtsp://admin:password@192.168.1.100:554/Streaming/Channels/401
CAMERA_4_HTTP=http://admin:password@192.168.1.100/ISAPI/Streaming/channels/401/picture

# ========================================
# AI CONFIGURATION
# ========================================
AI_URL=https://your-openwebui-url.com/api
API_KEY=your-api-key-here
CHECKLIST_GENERATION_MODEL=gemma3:latest
PATROL_EXECUTION_MODEL=gemma3:latest

# ========================================
# SYSTEM CONFIGURATION
# ========================================
SERVER_PORT=3009
```

> **Catatan Keamanan**: Jangan commit file `.env` ke git. Tambahkan ke `.gitignore`.

---

## Phase 1: Live View Streaming

### 6. Data Layer – DataManager

**File: `server/utils/dataManager.js`**

DataManager adalah abstraksi CRUD yang menyimpan semua data ke file JSON. Ini menghilangkan kebutuhan database eksternal seperti MongoDB atau SQLite.

```javascript
const fs = require('fs').promises;
const path = require('path');
const { v4: uuidv4 } = require('uuid');

class DataManager {
  constructor(dataDir = path.join(__dirname, '../data')) {
    this.dataDir = dataDir;
    // Mapping nama entitas ke nama file JSON
    this.entities = {
      locations: 'locations.json',
      checklists: 'checklists.json',
      routes: 'routes.json',
      schedules: 'schedules.json',
      executions: 'executions.json',
      incidents: 'incidents.json'
    };
  }

  getFilePath(entity) {
    if (!this.entities[entity]) throw new Error(`Unknown entity: ${entity}`);
    return path.join(this.dataDir, this.entities[entity]);
  }

  // Baca semua record
  async readAll(entity) {
    try {
      const data = await fs.readFile(this.getFilePath(entity), 'utf-8');
      return JSON.parse(data);
    } catch (error) {
      if (error.code === 'ENOENT') return []; // File belum ada
      throw error;
    }
  }

  // Baca satu record berdasarkan ID
  async readById(entity, id) {
    const records = await this.readAll(entity);
    return records.find(r => r.id === id) || null;
  }

  // Buat record baru (auto-generate ID)
  async create(entity, data) {
    const records = await this.readAll(entity);
    const newRecord = {
      id: data.id || this.generateId(entity),
      ...data,
      createdAt: data.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    records.push(newRecord);
    await this.writeAll(entity, records);
    return newRecord;
  }

  // Update record yang ada
  async update(entity, id, data) {
    const records = await this.readAll(entity);
    const index = records.findIndex(r => r.id === id);
    if (index === -1) return null;
    records[index] = {
      ...records[index],
      ...data,
      id,
      createdAt: records[index].createdAt,
      updatedAt: new Date().toISOString()
    };
    await this.writeAll(entity, records);
    return records[index];
  }

  // Hapus record
  async delete(entity, id) {
    const records = await this.readAll(entity);
    const filtered = records.filter(r => r.id !== id);
    if (filtered.length === records.length) return false;
    await this.writeAll(entity, filtered);
    return true;
  }

  // Query dengan filter function
  async query(entity, filterFn) {
    const records = await this.readAll(entity);
    return records.filter(filterFn);
  }

  async writeAll(entity, records) {
    await fs.writeFile(this.getFilePath(entity), JSON.stringify(records, null, 2), 'utf-8');
  }

  generateId(entity) {
    const prefixes = {
      locations: 'loc', checklists: 'chk', routes: 'route',
      schedules: 'sched', executions: 'exec', incidents: 'icd'
    };
    if (entity === 'routes') return uuidv4();
    return `${prefixes[entity] || 'rec'}-${Date.now().toString().slice(-10)}`;
  }
}

module.exports = DataManager;
```

**Konsep Penting:**
- Semua data tersimpan dalam file JSON di folder `data/`
- Tidak perlu koneksi database — cocok untuk deployment sederhana
- `readAll` mengembalikan array kosong jika file belum ada (graceful handling)
- ID di-generate otomatis dengan prefix sesuai entitas

---

### 7. Camera Config Loader

**File: `server/utils/cameraConfig.js`**

Modul ini memuat konfigurasi kamera. Prioritas utama dari `locations.json` (database UI), fallback ke `.env`.

```javascript
const path = require('path');
const fs = require('fs');

let cachedCameras = null;
let lastLoadTime = null;

// Muat kamera dari locations.json (primary source)
function loadCamerasFromDatabase(forceReload = false) {
  // Cache 5 detik agar tidak baca file terus
  if (cachedCameras && !forceReload && lastLoadTime && (Date.now() - lastLoadTime < 5000)) {
    return cachedCameras;
  }

  try {
    const locationsPath = path.join(__dirname, '../data/locations.json');
    if (!fs.existsSync(locationsPath)) return null;

    const locations = JSON.parse(fs.readFileSync(locationsPath, 'utf8'));
    const cameras = {};

    // Filter hanya lokasi bertipe 'camera' yang aktif
    locations
      .filter(loc => loc.type === 'camera' && loc.enabled && loc.cameraNumber)
      .sort((a, b) => a.cameraNumber - b.cameraNumber)
      .forEach(loc => {
        cameras[loc.cameraNumber] = {
          id: loc.cameraNumber,
          locationId: loc.id,
          name: loc.name,
          rtspUrl: loc.rtspUrl,
          httpUrl: loc.httpUrl,
          channel: loc.channel,
          status: 'offline'
        };
      });

    cachedCameras = cameras;
    lastLoadTime = Date.now();
    return cameras;
  } catch (error) {
    console.error('Error loading cameras from locations.json:', error.message);
    return null;
  }
}

// Fallback: baca dari environment variables (.env)
function loadCamerasFromEnv() {
  const cameras = {};
  for (let i = 1; i <= 4; i++) {
    const name = process.env[`CAMERA_${i}_NAME`];
    const rtsp = process.env[`CAMERA_${i}_RTSP`];
    const http = process.env[`CAMERA_${i}_HTTP`];
    if (name && rtsp && http) {
      cameras[i] = { id: i, name, rtspUrl: rtsp, httpUrl: http, status: 'offline' };
    }
  }
  return cameras;
}

// Fungsi utama: coba database dulu, fallback ke .env
function getCameras(forceReload = false) {
  let cameras = loadCamerasFromDatabase(forceReload);
  if (!cameras || Object.keys(cameras).length === 0) {
    cameras = loadCamerasFromEnv();
  }
  if (Object.keys(cameras).length === 0) {
    throw new Error('No cameras configured in locations.json or .env file');
  }
  return cameras;
}

function reloadCameras() {
  cachedCameras = null;
  lastLoadTime = null;
  return getCameras(true);
}

module.exports = { getCameras, reloadCameras };
```

**Kenapa Dual Source?**
- `locations.json` dikelola lewat UI — user bisa tambah/edit kamera tanpa restart
- `.env` sebagai fallback saat database belum ada (fresh install)

---

### 8. MJPEG Streamer Service

**File: `server/services/mjpegStreamer.js`**

Ini adalah inti dari live view. FFmpeg menkonversi RTSP (protokol kamera) ke MJPEG (format yang bisa ditampilkan browser via `<img src>`).

#### 8.1 JPEG Frame Parser

Sebelum bisa mengirim frame ke browser, kita perlu mengekstrak frame JPEG lengkap dari stream raw FFmpeg:

```javascript
const { spawn } = require('child_process');
const EventEmitter = require('events');
const { getCameras } = require('../utils/cameraConfig');
const os = require('os');
const path = require('path');

// Cari FFmpeg di lokasi umum
const FFMPEG_PATHS = [
  path.join(os.homedir(), '.local', 'bin', 'ffmpeg'),
  '/usr/local/bin/ffmpeg',
  '/opt/homebrew/bin/ffmpeg',
  'ffmpeg' // fallback ke PATH
];

function findFFmpeg() {
  const fs = require('fs');
  for (const p of FFMPEG_PATHS) {
    if (fs.existsSync(p)) return p;
  }
  return 'ffmpeg';
}

const FFMPEG_CMD = findFFmpeg();

/**
 * JPEGFrameParser: Mengekstrak frame JPEG lengkap dari buffer stream
 *
 * Setiap frame JPEG memiliki:
 * - Start marker: 0xFF 0xD8 (SOI - Start Of Image)
 * - End marker:   0xFF 0xD9 (EOI - End Of Image)
 *
 * FFmpeg mengeluarkan data dalam chunks, bukan per frame.
 * Parser ini mengakumulasi data dan mengekstrak frame lengkap.
 */
class JPEGFrameParser {
  constructor() {
    this.buffer = Buffer.alloc(0);
    this.maxBufferSize = 512 * 1024; // 512KB per kamera
    this.frameCount = 0;
    this.lastCleanup = Date.now();
  }

  addData(chunk) {
    // Cleanup periodik untuk mencegah memory leak
    if (Date.now() - this.lastCleanup > 60000) {
      this.buffer = Buffer.alloc(0);
      this.lastCleanup = Date.now();
    }

    this.buffer = Buffer.concat([this.buffer, chunk]);
    const frames = [];
    let searchStart = 0;

    while (true) {
      // Cari JPEG start marker (0xFF 0xD8)
      const startIndex = this.buffer.indexOf(Buffer.from([0xFF, 0xD8]), searchStart);
      if (startIndex === -1) break;

      // Cari JPEG end marker (0xFF 0xD9) setelah start
      const endIndex = this.buffer.indexOf(Buffer.from([0xFF, 0xD9]), startIndex + 2);
      if (endIndex === -1) {
        // Frame belum lengkap, simpan dari start marker
        this.buffer = this.buffer.slice(startIndex);
        break;
      }

      // Ekstrak frame lengkap
      const frameEnd = endIndex + 2;
      frames.push(this.buffer.slice(startIndex, frameEnd));
      this.frameCount++;
      searchStart = frameEnd;
    }

    if (searchStart > 0) this.buffer = this.buffer.slice(searchStart);

    // Batas ukuran buffer
    if (this.buffer.length > this.maxBufferSize) {
      this.buffer = this.buffer.slice(-this.maxBufferSize / 2);
    }

    return frames;
  }
}
```

#### 8.2 MJPEGStreamer Class

```javascript
class MJPEGStreamer extends EventEmitter {
  constructor() {
    super();
    this.streams = new Map();       // Map<cameraId, FFmpegProcess>
    this.frameParsers = new Map();  // Map<cameraId, JPEGFrameParser>
    this.streamClients = new Map(); // Map<cameraId, Response[]>
    this.retryCount = new Map();
    this.cameras = getCameras();
  }

  async startStream(cameraId) {
    const camera = this.cameras[cameraId];
    if (!camera) return false;
    if (this.streams.has(cameraId)) return true; // Sudah berjalan

    const frameParser = new JPEGFrameParser();
    this.frameParsers.set(cameraId, frameParser);
    if (!this.streamClients.has(cameraId)) {
      this.streamClients.set(cameraId, []);
    }

    // Parameter FFmpeg yang dioptimalkan untuk jaringan RTSP
    const ffmpegArgs = [
      '-fflags', '+genpts',        // Generate timestamps
      '-rtsp_transport', 'tcp',    // TCP lebih stabil dari UDP
      '-i', camera.rtspUrl,        // Input: URL kamera
      '-c:v', 'mjpeg',             // Codec output: MJPEG
      '-pix_fmt', 'yuvj420p',      // Pixel format kompatibel
      '-q:v', '8',                 // Kualitas (1=terbaik, 31=terburuk)
      '-r', '8',                   // Frame rate: 8 fps
      '-an',                       // Tidak perlu audio
      '-f', 'mjpeg',               // Format output: MJPEG stream
      '-'                          // Output ke stdout
    ];

    const ffmpeg = spawn(FFMPEG_CMD, ffmpegArgs, {
      stdio: ['ignore', 'pipe', 'pipe']
    });

    // Distribusikan setiap frame ke semua client yang terhubung
    ffmpeg.stdout.on('data', (data) => {
      const frames = frameParser.addData(data);
      frames.forEach((frame) => {
        const clients = this.streamClients.get(cameraId) || [];
        clients.forEach((client, index) => {
          try {
            // Format MJPEG multipart
            client.write(`--frame\r\nContent-Type: image/jpeg\r\nContent-Length: ${frame.length}\r\n\r\n`);
            client.write(frame);
            client.write('\r\n');
          } catch (err) {
            clients.splice(index, 1); // Hapus client yang sudah disconnect
          }
        });
      });
    });

    ffmpeg.on('exit', (code) => {
      this.cleanupCamera(cameraId);
      // Auto-restart jika masih ada client terhubung
      const clients = this.streamClients.get(cameraId) || [];
      if (clients.length > 0) {
        setTimeout(() => this.startStream(cameraId), 3000);
      }
    });

    this.streams.set(cameraId, ffmpeg);
    return true;
  }

  addClient(cameraId, response) {
    if (!this.streamClients.has(cameraId)) {
      this.streamClients.set(cameraId, []);
    }
    this.streamClients.get(cameraId).push(response);
    if (!this.streams.has(cameraId)) {
      this.startStream(cameraId); // Start stream saat client pertama connect
    }
  }

  removeClient(cameraId, response) {
    const clients = this.streamClients.get(cameraId);
    if (clients) {
      const index = clients.indexOf(response);
      if (index > -1) clients.splice(index, 1);
      // Stop stream jika tidak ada client
      if (clients.length === 0 && this.streams.has(cameraId)) {
        this.stopStream(cameraId);
      }
    }
  }

  stopStream(cameraId) {
    if (this.streams.has(cameraId)) {
      this.streams.get(cameraId).kill('SIGTERM');
      this.cleanupCamera(cameraId);
    }
  }

  cleanupCamera(cameraId) {
    this.streams.delete(cameraId);
    this.frameParsers.delete(cameraId);
  }

  getAllCamerasStatus() { return this.cameras; }
  hasStream(cameraId) { return this.streams.has(cameraId); }
  getCameraInfo(cameraId) { return this.cameras[cameraId] || null; }

  stopAllStreams() {
    for (const cameraId of this.streams.keys()) {
      this.stopStream(cameraId);
    }
  }
}

const mjpegStreamer = new MJPEGStreamer();

// Graceful shutdown
process.on('SIGINT', () => { mjpegStreamer.stopAllStreams(); process.exit(0); });
process.on('SIGTERM', () => { mjpegStreamer.stopAllStreams(); process.exit(0); });

module.exports = mjpegStreamer;
```

**Konsep MJPEG Multipart:**
```
HTTP/1.1 200 OK
Content-Type: multipart/x-mixed-replace; boundary=frame

--frame
Content-Type: image/jpeg
Content-Length: 12345

[JPEG binary data...]

--frame
Content-Type: image/jpeg
Content-Length: 11234

[JPEG binary data...]
```
Browser memahami format ini dan mengganti gambar secara terus-menerus → efek video!

---

### 9. Stream Routes

**File: `server/routes/stream.js`**

```javascript
const express = require('express');
const mjpegStreamer = require('../services/mjpegStreamer');
const router = express.Router();

// GET /stream/camera1, /stream/camera2, dst.
router.get('/camera:id', async (req, res) => {
  const cameraId = parseInt(req.params.id);
  if (!cameraId || cameraId < 1 || cameraId > 4) {
    return res.status(400).json({ error: 'Invalid camera ID' });
  }

  // Set header MJPEG multipart
  res.writeHead(200, {
    'Content-Type': 'multipart/x-mixed-replace; boundary=frame',
    'Cache-Control': 'no-cache',
    'Connection': 'close',
    'Pragma': 'no-cache',
    'Access-Control-Allow-Origin': '*'
  });

  mjpegStreamer.addClient(cameraId, res);

  // Bersihkan saat client disconnect
  req.on('close', () => mjpegStreamer.removeClient(cameraId, res));
  req.on('error', () => mjpegStreamer.removeClient(cameraId, res));
});

// GET /stream/status — Info semua kamera
router.get('/status', (req, res) => {
  const camerasStatus = mjpegStreamer.getAllCamerasStatus();
  const activeStreams = [];
  for (let i = 1; i <= 4; i++) {
    if (mjpegStreamer.hasStream(i)) activeStreams.push(i);
  }
  res.json({ timestamp: new Date().toISOString(), cameras: camerasStatus, activeStreams });
});

module.exports = router;
```

---

### 10. Frontend HTML & CSS

**File: `server/public/index.html`** (struktur dasar)

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>TALOS - Video Management System</title>
  <link rel="stylesheet" href="/css/styles.css">
</head>
<body>
  <div class="container">
    <!-- Sidebar Navigation -->
    <nav class="sidebar">
      <div class="logo">
        <h1>TALOS</h1>
        <div class="subtitle">Video Management System</div>
      </div>
      <ul class="nav-menu">
        <li><a href="#" class="nav-link active" data-page="live-view">📹 Live View</a></li>
        <li><a href="#" class="nav-link" data-page="locations">📍 Locations</a></li>
        <li><a href="#" class="nav-link" data-page="checklists">✓ Checklists</a></li>
        <li><a href="#" class="nav-link" data-page="routes">🗺️ Routes</a></li>
        <li><a href="#" class="nav-link" data-page="schedules">📅 Schedules</a></li>
        <li><a href="#" class="nav-link" data-page="reports">📊 Reports</a></li>
        <li><a href="#" class="nav-link" data-page="incidents">⚠️ Incidents</a></li>
      </ul>
    </nav>

    <!-- Konten Utama -->
    <main class="main-content">
      <header class="header">
        <h2 id="page-title">Live View</h2>
      </header>
      <div class="content">

        <!-- Halaman Live View -->
        <div id="live-view-page" class="page">
          <div class="camera-grid">
            <!-- Diisi oleh JavaScript -->
          </div>
        </div>

        <!-- Halaman lain: locations, checklists, routes, dll -->
        <!-- Akan diisi oleh JavaScript masing-masing modul -->

      </div>
    </main>
  </div>

  <!-- Script utama -->
  <script src="/js/liveView.js"></script>
  <!-- Script modul lainnya -->
</body>
</html>
```

**File: `server/public/css/styles.css`** (prinsip utama)

```css
/* Reset dan base */
* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; background: #0a0a0a; color: #e0e0e0; }

/* Layout utama: sidebar + main */
.container { display: flex; height: 100vh; overflow: hidden; }

/* Sidebar */
.sidebar { width: 220px; background: #111; flex-shrink: 0; display: flex; flex-direction: column; }
.logo h1 { color: #00ff9d; font-size: 24px; }
.nav-link { display: block; padding: 12px 20px; color: #aaa; text-decoration: none; }
.nav-link.active, .nav-link:hover { background: #1a1a2e; color: #00ff9d; }

/* Main content */
.main-content { flex: 1; overflow-y: auto; display: flex; flex-direction: column; }

/* Grid kamera 2x2 */
.camera-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  grid-template-rows: repeat(2, 1fr);
  gap: 10px;
  padding: 20px;
  height: calc(100vh - 60px);
}

/* Container tiap kamera */
.camera-container {
  background: #111;
  border-radius: 8px;
  overflow: hidden;
  position: relative;
}

/* Stream gambar kamera - PENTING: object-fit contain agar tidak terpotong */
.camera-stream {
  width: 100%;
  height: 100%;
  object-fit: contain; /* JANGAN cover, akan memotong gambar */
  background: #000;
}

/* Indikator status online/offline */
.status-indicator {
  width: 10px; height: 10px;
  border-radius: 50%;
}
.status-indicator.online { background: #00ff9d; }
.status-indicator.offline { background: #ff4444; }
```

---

### 11. Frontend JavaScript – Live View

**File: `server/public/js/liveView.js`**

```javascript
/**
 * Live View Manager
 * Mengelola tampilan 4 kamera dalam grid 2x2
 */
class LiveViewManager {
  constructor() {
    this.cameras = [1, 2, 3, 4];
    this.retryTimers = {};
    this.retryDelay = 5000; // Retry setiap 5 detik
  }

  init() {
    this.renderCameraGrid();
    this.cameras.forEach(id => this.startCameraStream(id));
  }

  renderCameraGrid() {
    const grid = document.querySelector('.camera-grid');
    grid.innerHTML = this.cameras.map(id => `
      <div class="camera-container" data-camera="${id}">
        <div class="camera-header">
          <h3>Camera ${id}</h3>
          <div class="status-indicator offline" id="status-${id}"></div>
        </div>
        <img
          id="stream-${id}"
          class="camera-stream"
          alt="Camera ${id}"
          onerror="liveView.handleStreamError(${id})"
        >
      </div>
    `).join('');
  }

  startCameraStream(cameraId) {
    const img = document.getElementById(`stream-${cameraId}`);
    if (!img) return;

    // Timestamp agar browser tidak cache
    img.src = `/stream/camera${cameraId}?t=${Date.now()}`;

    img.onload = () => {
      this.setStatus(cameraId, 'online');
      clearTimeout(this.retryTimers[cameraId]);
    };
  }

  handleStreamError(cameraId) {
    this.setStatus(cameraId, 'offline');
    // Coba lagi setelah delay
    this.retryTimers[cameraId] = setTimeout(() => {
      this.startCameraStream(cameraId);
    }, this.retryDelay);
  }

  setStatus(cameraId, status) {
    const indicator = document.getElementById(`status-${cameraId}`);
    if (indicator) {
      indicator.className = `status-indicator ${status}`;
    }
  }
}

const liveView = new LiveViewManager();

// Mulai saat halaman Live View aktif
document.addEventListener('DOMContentLoaded', () => {
  liveView.init();
});
```

---

### 12. Main Server Entry Point

**File: `server/server.js`**

```javascript
const path = require('path');

// Load .env dari root project (satu level di atas server/)
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const fs = require('fs');

// Import semua route
const streamRoutes = require('./routes/stream');
const locationRoutes = require('./routes/locations');
const checklistRoutes = require('./routes/checklists');
const routeRoutes = require('./routes/routes');
const scheduleRoutes = require('./routes/schedules');
const executionRoutes = require('./routes/executions');
const incidentRoutes = require('./routes/incidents');
const snapshotRoutes = require('./routes/snapshots');

const app = express();
const PORT = process.env.SERVER_PORT || 3009;

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Route mounting
app.use('/stream', streamRoutes);
app.use('/api/locations', locationRoutes);
app.use('/api/checklists', checklistRoutes);
app.use('/api/routes', routeRoutes);
app.use('/api/schedules', scheduleRoutes);
app.use('/api/executions', executionRoutes);
app.use('/api/incidents', incidentRoutes);
app.use('/api/snapshots', snapshotRoutes);

// Serve SPA
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'online', service: 'TALOS VMS', version: '1.0.0' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not Found', message: `Route ${req.originalUrl} not found` });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Error:', err.message);
  res.status(500).json({ error: 'Internal Server Error', message: err.message });
});

app.listen(PORT, () => {
  console.log(`TALOS VMS running on http://localhost:${PORT}`);

  // Buat direktori data jika belum ada
  const dirs = [
    path.join(__dirname, 'data'),
    path.join(__dirname, 'data', 'snapshots')
  ];
  dirs.forEach(dir => {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  });
});

module.exports = app;
```

**Uji Phase 1:**
```bash
cd server
npm run dev

# Buka browser
open http://localhost:3009
```
Jika kamera online, akan muncul tampilan 2x2 grid dengan live video.

---

## Phase 2: Patrol Management

### 13. Locations API

**File: `server/routes/locations.js`**

Lokasi mewakili titik patrol (biasanya satu per kamera). Setiap lokasi menyimpan URL RTSP dan HTTP kamera.

```javascript
const express = require('express');
const router = express.Router();
const DataManager = require('../utils/dataManager');
const dataManager = new DataManager();

// GET /api/locations
router.get('/', async (req, res) => {
  const locations = await dataManager.readAll('locations');
  res.json({ success: true, data: locations, total: locations.length });
});

// GET /api/locations/:id
router.get('/:id', async (req, res) => {
  const location = await dataManager.readById('locations', req.params.id);
  if (!location) return res.status(404).json({ success: false, error: 'Location not found' });
  res.json({ success: true, data: location });
});

// POST /api/locations — Buat lokasi baru
router.post('/', async (req, res) => {
  const { name, description, type, cameraNumber, rtspUrl, httpUrl, channel, enabled } = req.body;
  if (!name) return res.status(400).json({ success: false, error: 'Name is required' });

  const location = await dataManager.create('locations', {
    name,
    description: description || '',
    type: type || 'camera',
    cameraNumber: cameraNumber || null,
    rtspUrl: rtspUrl || null,
    httpUrl: httpUrl || null,
    channel: channel || null,
    enabled: enabled !== false
  });

  res.status(201).json({ success: true, data: location });
});

// PUT /api/locations/:id
router.put('/:id', async (req, res) => {
  const updated = await dataManager.update('locations', req.params.id, req.body);
  if (!updated) return res.status(404).json({ success: false, error: 'Location not found' });
  res.json({ success: true, data: updated });
});

// DELETE /api/locations/:id
router.delete('/:id', async (req, res) => {
  const deleted = await dataManager.delete('locations', req.params.id);
  if (!deleted) return res.status(404).json({ success: false, error: 'Location not found' });
  res.json({ success: true, message: 'Location deleted' });
});

module.exports = router;
```

**Struktur data `locations.json`:**
```json
[
  {
    "id": "loc-001",
    "name": "Main Entrance",
    "description": "Main entrance gate camera",
    "type": "camera",
    "cameraNumber": 1,
    "rtspUrl": "rtsp://admin:password@192.168.1.100:554/Streaming/Channels/101",
    "httpUrl": "http://admin:password@192.168.1.100/ISAPI/Streaming/channels/101/picture",
    "channel": "101",
    "enabled": true,
    "createdAt": "2025-01-01T00:00:00.000Z",
    "updatedAt": "2025-01-01T00:00:00.000Z"
  }
]
```

---

### 14. Checklists API

**File: `server/routes/checklists.js`**

Checklist adalah template daftar periksa yang dihasilkan AI atau dibuat manual. Setiap checklist memiliki beberapa items dengan kategori dan prioritas.

```javascript
const express = require('express');
const router = express.Router();
const DataManager = require('../utils/dataManager');
const dataManager = new DataManager();

// GET /api/checklists
router.get('/', async (req, res) => {
  const checklists = await dataManager.readAll('checklists');
  res.json({ success: true, data: checklists, total: checklists.length });
});

// POST /api/checklists — Buat checklist baru
router.post('/', async (req, res) => {
  const { name, description, locationId, items } = req.body;
  if (!name) return res.status(400).json({ success: false, error: 'Name is required' });

  const checklist = await dataManager.create('checklists', {
    name,
    description: description || '',
    locationId: locationId || null,
    items: (items || []).map((item, index) => ({
      id: `item-${Date.now()}-${index}`,
      text: item.text || item.item || '',
      category: item.category || 'general',
      priority: item.priority || 'medium',
      ...item
    }))
  });

  res.status(201).json({ success: true, data: checklist });
});

// PUT /api/checklists/:id — Update termasuk tambah/hapus items
router.put('/:id', async (req, res) => {
  const updated = await dataManager.update('checklists', req.params.id, req.body);
  if (!updated) return res.status(404).json({ success: false, error: 'Checklist not found' });
  res.json({ success: true, data: updated });
});

// DELETE /api/checklists/:id
router.delete('/:id', async (req, res) => {
  const deleted = await dataManager.delete('checklists', req.params.id);
  if (!deleted) return res.status(404).json({ success: false, error: 'Checklist not found' });
  res.json({ success: true, message: 'Checklist deleted' });
});

module.exports = router;
```

**Struktur data `checklists.json`:**
```json
[
  {
    "id": "chk-001",
    "name": "Main Entrance Security Check",
    "locationId": "loc-001",
    "items": [
      {
        "id": "item-001",
        "text": "Verify main entrance door is fully closed with deadbolt engaged",
        "category": "access_control",
        "priority": "high"
      },
      {
        "id": "item-002",
        "text": "Confirm fire extinguisher pressure gauge shows green",
        "category": "fire_safety",
        "priority": "high"
      }
    ]
  }
]
```

---

### 15. Routes API

**File: `server/routes/routes.js`**

Route adalah urutan titik patrol. Setiap titik patrol (patrolPoint) menunjuk ke lokasi tertentu dan bisa memiliki checklist yang akan diverifikasi AI.

```javascript
const express = require('express');
const router = express.Router();
const DataManager = require('../utils/dataManager');
const dataManager = new DataManager();

// GET /api/routes
router.get('/', async (req, res) => {
  const routes = await dataManager.readAll('routes');
  res.json({ success: true, data: routes, total: routes.length });
});

// POST /api/routes — Buat rute baru
router.post('/', async (req, res) => {
  const { name, description, patrolPoints } = req.body;
  if (!name) return res.status(400).json({ success: false, error: 'Name is required' });

  const route = await dataManager.create('routes', {
    name,
    description: description || '',
    // patrolPoints: [{ordinal: 1, locationId: 'loc-001', checklistId: 'chk-001'}, ...]
    patrolPoints: (patrolPoints || []).map((point, index) => ({
      ordinal: point.ordinal || index + 1,
      locationId: point.locationId,
      checklistId: point.checklistId || null,
      notes: point.notes || ''
    }))
  });

  res.status(201).json({ success: true, data: route });
});

// PUT /api/routes/:id
router.put('/:id', async (req, res) => {
  const updated = await dataManager.update('routes', req.params.id, req.body);
  if (!updated) return res.status(404).json({ success: false, error: 'Route not found' });
  res.json({ success: true, data: updated });
});

// DELETE /api/routes/:id
router.delete('/:id', async (req, res) => {
  const deleted = await dataManager.delete('routes', req.params.id);
  if (!deleted) return res.status(404).json({ success: false, error: 'Route not found' });
  res.json({ success: true, message: 'Route deleted' });
});

module.exports = router;
```

**Struktur data `routes.json`:**
```json
[
  {
    "id": "route-uuid-xxxx",
    "name": "Nightly Security Patrol",
    "description": "Full perimeter check",
    "patrolPoints": [
      { "ordinal": 1, "locationId": "loc-001", "checklistId": "chk-001" },
      { "ordinal": 2, "locationId": "loc-002", "checklistId": "chk-002" },
      { "ordinal": 3, "locationId": "loc-003", "checklistId": null },
      { "ordinal": 4, "locationId": "loc-004", "checklistId": "chk-004" }
    ]
  }
]
```

---

### 16. Schedules API

**File: `server/routes/schedules.js`**

Schedule menghubungkan Route dengan jadwal eksekusi. Endpoint `POST /api/schedules/:id/execute` memicu eksekusi patrol secara langsung.

```javascript
const express = require('express');
const router = express.Router();
const DataManager = require('../utils/dataManager');
const ExecutionEngine = require('../services/executionEngine');
const dataManager = new DataManager();

// GET /api/schedules
router.get('/', async (req, res) => {
  const schedules = await dataManager.readAll('schedules');
  // Enrich dengan nama route
  const routes = await dataManager.readAll('routes');
  const enriched = schedules.map(s => ({
    ...s,
    routeName: routes.find(r => r.id === s.routeId)?.name || 'Unknown'
  }));
  res.json({ success: true, data: enriched, total: enriched.length });
});

// POST /api/schedules — Buat jadwal baru
router.post('/', async (req, res) => {
  const { title, routeId, frequency, time, enabled } = req.body;
  if (!title || !routeId) {
    return res.status(400).json({ success: false, error: 'Title and routeId are required' });
  }

  // Generate nomor jadwal unik
  const allSchedules = await dataManager.readAll('schedules');
  const scheduleNumber = `SCH-${String(allSchedules.length + 1).padStart(3, '0')}`;

  const schedule = await dataManager.create('schedules', {
    title,
    scheduleNumber,
    routeId,
    frequency: frequency || 'daily', // daily, weekly, manual
    time: time || '00:00',
    enabled: enabled !== false,
    lastExecuted: null,
    nextExecution: null
  });

  res.status(201).json({ success: true, data: schedule });
});

// POST /api/schedules/:id/execute — TRIGGER EKSEKUSI PATROL
router.post('/:id/execute', async (req, res) => {
  const schedule = await dataManager.readById('schedules', req.params.id);
  if (!schedule) return res.status(404).json({ success: false, error: 'Schedule not found' });

  try {
    console.log(`Executing schedule: ${schedule.title}`);
    const engine = new ExecutionEngine();

    // Jalankan async — kirim respons segera, eksekusi berjalan di background
    engine.execute(schedule.id).then(execution => {
      console.log(`Execution completed: ${execution.id}`);
    }).catch(err => {
      console.error(`Execution failed: ${err.message}`);
    });

    res.json({
      success: true,
      message: 'Patrol execution started',
      scheduleId: schedule.id,
      scheduleTitle: schedule.title
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
```

---

### 17. Snapshot Service

**File: `server/services/snapshotService.js`**

Service ini mengambil satu gambar dari kamera. Metode utama adalah ISAPI via curl (digest auth), dengan fallback ke FFmpeg.

```javascript
const fs = require('fs').promises;
const path = require('path');
const { spawn } = require('child_process');
const { getCameras } = require('../utils/cameraConfig');

class SnapshotService {
  constructor() {
    this.cameras = getCameras();
  }

  /**
   * Capture snapshot dari satu kamera
   * @param {number} cameraId - ID kamera (1-4)
   * @param {string} outputPath - Path file output .jpg
   */
  async captureSnapshot(cameraId, outputPath) {
    const camera = this.cameras[cameraId];
    if (!camera) return { success: false, error: `Camera ${cameraId} not found` };

    // Coba ISAPI HTTP dulu (lebih cepat)
    const httpResult = await this.captureSnapshotHTTP(camera, outputPath);
    if (httpResult.success) return httpResult;

    // Fallback ke FFmpeg via RTSP
    console.log(`HTTP failed for Camera ${cameraId}, trying FFmpeg...`);
    return await this.captureSnapshotFFmpeg(camera, outputPath);
  }

  /**
   * Capture via curl dengan digest authentication
   * Hikvision ISAPI memerlukan Digest Auth, bukan Basic Auth
   */
  async captureSnapshotHTTP(camera, outputPath) {
    return new Promise((resolve) => {
      const curlArgs = [
        '--digest',           // Gunakan Digest Auth (bukan Basic)
        camera.httpUrl,       // URL sudah mengandung kredensial: http://user:pass@ip/path
        '--output', outputPath,
        '--max-time', '2',    // Timeout 2 detik
        '--silent'
      ];

      const curl = spawn('curl', curlArgs, { stdio: ['ignore', 'ignore', 'pipe'] });
      const timeout = setTimeout(() => { curl.kill(); resolve({ success: false, error: 'Timeout' }); }, 3000);

      curl.on('close', async (code) => {
        clearTimeout(timeout);
        if (code === 0) {
          try {
            const stats = await fs.stat(outputPath);
            if (stats.size > 100) { // Minimal 100 bytes untuk gambar valid
              resolve({ success: true, path: outputPath, size: stats.size, method: 'curl' });
            } else {
              resolve({ success: false, error: 'File too small' });
            }
          } catch {
            resolve({ success: false, error: 'File not found' });
          }
        } else {
          resolve({ success: false, error: `curl exit code ${code}` });
        }
      });
    });
  }

  /**
   * Fallback: capture via FFmpeg dari RTSP stream
   */
  async captureSnapshotFFmpeg(camera, outputPath) {
    return new Promise((resolve) => {
      const ffmpegArgs = [
        '-y',
        '-fflags', '+genpts',
        '-rtsp_transport', 'tcp',
        '-timeout', '5000000', // 5 detik dalam mikrodetik
        '-i', camera.rtspUrl,
        '-frames:v', '1',      // Ambil 1 frame saja
        '-q:v', '2',
        '-f', 'image2',
        '-update', '1',
        outputPath
      ];

      const ffmpeg = spawn('ffmpeg', ffmpegArgs, { stdio: ['ignore', 'pipe', 'pipe'] });
      const timeout = setTimeout(() => { ffmpeg.kill('SIGKILL'); resolve({ success: false, error: 'FFmpeg timeout' }); }, 10000);

      ffmpeg.on('close', async (code) => {
        clearTimeout(timeout);
        if (code === 0) {
          const stats = await fs.stat(outputPath).catch(() => null);
          if (stats && stats.size > 1000) {
            resolve({ success: true, path: outputPath, size: stats.size, method: 'ffmpeg' });
          } else {
            resolve({ success: false, error: 'File too small or not found' });
          }
        } else {
          resolve({ success: false, error: `FFmpeg exit code ${code}` });
        }
      });
    });
  }

  /**
   * Capture dari semua kamera secara paralel
   */
  async captureAllCameras(patrolId, snapshotsDir) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const promises = [];

    for (let cameraId = 1; cameraId <= 4; cameraId++) {
      const filename = `patrol-${patrolId}-camera${cameraId}-${timestamp}.jpg`;
      const outputPath = path.join(snapshotsDir, filename);

      promises.push(
        this.captureSnapshot(cameraId, outputPath).then(result => ({
          cameraId,
          cameraName: this.cameras[cameraId]?.name || `Camera ${cameraId}`,
          filename,
          fullPath: outputPath,
          timestamp,
          ...result
        }))
      );
    }

    // Promise.all → semua capture berjalan bersamaan
    return await Promise.all(promises);
  }
}

const snapshotService = new SnapshotService();
module.exports = snapshotService;
```

**Mengapa Digest Auth?**
Kamera Hikvision menggunakan Digest Authentication, bukan Basic Auth. Digest Auth lebih aman karena password tidak dikirim dalam plaintext. Curl mendukung ini dengan flag `--digest`.

---

### 18. AI Service (Two-Stage Analysis)

**File: `server/services/aiService.js`**

AI Service menganalisis gambar dalam dua tahap:

1. **Stage 1**: Analisis keamanan (teks bebas)
2. **Stage 2**: Generate checklist dari hasil analisis (JSON terstruktur)

```javascript
const fs = require('fs');
const sharp = require('sharp');
const path = require('path');
const fetch = globalThis.fetch || require('node-fetch');

class AIService {
  constructor() {
    // Konfigurasi AI API (kompatibel dengan OpenAI format)
    this.API_URL = process.env.AI_URL || 'https://your-ai-api.com/api';
    this.API_KEY = process.env.API_KEY || '';
    this.AI_MODEL = process.env.CHECKLIST_GENERATION_MODEL || 'gemma3:latest';
    this.REQUEST_TIMEOUT = 120000; // 2 menit
    this.JPEG_QUALITY = 80;
  }

  /**
   * Kompres gambar sebelum dikirim ke AI (hemat bandwidth & biaya)
   */
  async compressImage(imagePath) {
    try {
      const originalStats = fs.statSync(imagePath);
      const sizeMB = originalStats.size / (1024 * 1024);

      // Skip kompresi jika sudah kecil
      if (sizeMB <= 2) return { path: imagePath, size: originalStats.size, compressed: false };

      const parsedPath = path.parse(imagePath);
      const compressedPath = path.join(parsedPath.dir, `${parsedPath.name}.compressed${parsedPath.ext}`);

      await sharp(imagePath)
        .resize(1920, 1080, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: this.JPEG_QUALITY, progressive: true })
        .toFile(compressedPath);

      const compressedStats = fs.statSync(compressedPath);
      return { path: compressedPath, size: compressedStats.size, compressed: true };
    } catch (error) {
      const stats = fs.statSync(imagePath);
      return { path: imagePath, size: stats.size, compressed: false };
    }
  }

  /**
   * TWO-STAGE ANALYSIS:
   * Stage 1: Analisis keamanan dalam teks bebas
   * Stage 2: Generate checklist JSON dari hasil analisis
   */
  async analyzeImage(imagePath, cameraName, progressCallback = null) {
    let compressedInfo = null;

    try {
      // Kompres gambar
      compressedInfo = await this.compressImage(imagePath);

      // Convert ke base64 untuk dikirim via API
      const imageBuffer = fs.readFileSync(compressedInfo.path);
      const base64Image = imageBuffer.toString('base64');

      // ---- STAGE 1: Security Analysis ----
      if (progressCallback) progressCallback({ step: 1, status: 'Analyzing security...' });

      const analysisPrompt = `Analyze this security camera image and provide assessment of:
1. Security Concerns (suspicious activities, unauthorized access)
2. Facility Maintenance (equipment condition, infrastructure)
3. Cleaning & Housekeeping (cleanliness, organization)
4. Safety Issues (fire hazards, obstructions, trip hazards)
5. Compliance (safety equipment, signage, emergency lighting)

Provide comprehensive analysis in plain text.`;

      const analysisText = await this.callAI(base64Image, analysisPrompt, 'Stage 1');

      // ---- STAGE 2: Checklist Generation ----
      if (progressCallback) progressCallback({ step: 2, status: 'Generating checklist...' });

      const checklistPrompt = `Based on this security analysis, generate a practical verification checklist:

SECURITY ANALYSIS:
${analysisText}

Generate a JSON array of 3-7 SPECIFIC, OBSERVABLE checklist items.
Each item MUST:
- Reference specific physical elements visible in the image
- Use action verbs: "Verify", "Confirm", "Check", "Inspect"
- Be completable in 30 seconds
- Have clear pass/fail criteria

Respond ONLY with JSON array:
[
  {"id": 1, "item": "Verify main entrance door is closed with deadbolt engaged", "category": "access_control", "priority": "high"},
  {"id": 2, "item": "Confirm fire extinguisher is mounted with pressure gauge in green", "category": "fire_safety", "priority": "high"}
]

Categories: access_control, fire_safety, emergency_exits, safety_hazards, security_equipment, lighting, housekeeping, maintenance
Priorities: high, medium, low`;

      const checklistResponse = await this.callAI(null, checklistPrompt, 'Stage 2');

      // Parse JSON dari response
      let checklist = [];
      try {
        let jsonContent = checklistResponse;
        // Hapus markdown code block jika ada
        const match = jsonContent.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
        if (match) jsonContent = match[1];
        checklist = JSON.parse(jsonContent.trim());
      } catch (e) {
        console.warn('Could not parse checklist JSON:', e.message);
      }

      if (progressCallback) progressCallback({ step: 3, status: 'Complete!', completed: true });

      return {
        success: true,
        camera: cameraName,
        analysis: analysisText.trim(),
        checklist,
        timestamp: new Date().toISOString(),
        modelUsed: this.AI_MODEL
      };

    } catch (error) {
      return { success: false, camera: cameraName, error: error.message };
    } finally {
      // Hapus file compress sementara
      if (compressedInfo?.compressed && compressedInfo.path !== imagePath) {
        fs.unlinkSync(compressedInfo.path);
      }
    }
  }

  /**
   * Helper: Panggil AI API
   * @param {string|null} base64Image - null untuk request teks saja
   * @param {string} promptText - Prompt untuk AI
   * @param {string} stageName - Nama stage untuk logging
   */
  async callAI(base64Image, promptText, stageName) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.REQUEST_TIMEOUT);

    try {
      const messageContent = [{ type: "text", text: promptText }];
      if (base64Image) {
        messageContent.push({
          type: "image_url",
          image_url: { url: `data:image/jpeg;base64,${base64Image}` }
        });
      }

      const response = await fetch(`${this.API_URL}/chat/completions`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Authorization': `Bearer ${this.API_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: this.AI_MODEL,
          messages: [{ role: 'user', content: messageContent }],
          max_tokens: base64Image ? 1000 : 500,
          temperature: 0.1
        })
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`AI API Error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      return data.choices[0].message.content;

    } catch (error) {
      clearTimeout(timeoutId);
      if (error.name === 'AbortError') {
        throw new Error(`${stageName} timed out after ${this.REQUEST_TIMEOUT / 1000}s`);
      }
      throw error;
    }
  }

  /**
   * Analisis snapshot untuk verifikasi checklist saat eksekusi patrol
   * Mengembalikan item checklist yang berhasil diverifikasi AI
   */
  async analyzeExecutionSnapshot(imagePath, cameraName, checklist) {
    let compressedInfo = null;
    try {
      compressedInfo = await this.compressImage(imagePath);
      const imageBuffer = fs.readFileSync(compressedInfo.path);
      const base64Image = imageBuffer.toString('base64');

      // Map item checklist ke ID sequential (1, 2, 3...) untuk AI
      const idMapping = {};
      let checklistContext = '\n\nCHECKLIST ITEMS TO VERIFY:\n';
      checklist.forEach((item, index) => {
        const seqId = index + 1;
        idMapping[seqId] = item.id;
        checklistContext += `[ID: ${seqId}] ${item.text} (Priority: ${item.priority})\n`;
      });

      const prompt = `Analyze this security camera image for patrol verification.

CAMERA: ${cameraName}
${checklistContext}

For each checklist item, determine if there is CLEAR VISUAL EVIDENCE it is satisfied.
- Only verify if you can SEE clear evidence
- Be conservative — when in doubt, do NOT verify

Respond ONLY with valid JSON:
{
  "analysis": "Brief 2-3 sentence security description",
  "verifiedItems": [1, 3],
  "reasoning": {
    "1": "Door clearly visible and closed with lock engaged",
    "3": "Hallway free of obstructions"
  }
}`;

      const aiResponse = await this.callAI(base64Image, prompt, 'Execution Analysis');

      let analysisData;
      try {
        let jsonContent = aiResponse;
        const match = jsonContent.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
        if (match) jsonContent = match[1];
        analysisData = JSON.parse(jsonContent.trim());
      } catch (e) {
        analysisData = { analysis: aiResponse.substring(0, 500), verifiedItems: [], reasoning: {} };
      }

      // Map sequential IDs kembali ke actual checklist IDs
      const verifiedActualIds = (analysisData.verifiedItems || [])
        .map(seqId => idMapping[seqId])
        .filter(Boolean);

      return {
        success: true,
        camera: cameraName,
        analysis: analysisData.analysis,
        verifiedItems: verifiedActualIds,
        reasoning: analysisData.reasoning || {},
        checklistTotal: checklist.length,
        verifiedCount: verifiedActualIds.length
      };

    } catch (error) {
      return { success: false, camera: cameraName, error: error.message, verifiedItems: [] };
    } finally {
      if (compressedInfo?.compressed) fs.unlinkSync(compressedInfo.path);
    }
  }
}

const aiService = new AIService();
module.exports = aiService;
```

**Mengapa Two-Stage?**
- Stage 1 menggunakan model multimodal (gambar + teks) → analisis komprehensif
- Stage 2 hanya teks → prompt lebih terstruktur, output JSON lebih konsisten
- Memisahkan "analisis bebas" dan "output terstruktur" meningkatkan kualitas checklist

---

### 19. Execution Engine

**File: `server/services/executionEngine.js`**

Engine ini mengorkestrasi seluruh alur eksekusi patrol: load schedule → iterate titik patrol → capture snapshot → analisis AI → verifikasi checklist → create incidents.

```javascript
const DataManager = require('../utils/dataManager');
const snapshotService = require('./snapshotService');
const aiService = require('./aiService');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

class ExecutionEngine {
  constructor() {
    this.dataManager = new DataManager();
  }

  /**
   * Eksekusi satu siklus patrol
   * @param {string} scheduleId - ID jadwal yang akan dieksekusi
   */
  async execute(scheduleId) {
    const startTime = Date.now();

    // Load schedule dan route
    const schedule = await this.dataManager.readById('schedules', scheduleId);
    if (!schedule) throw new Error(`Schedule ${scheduleId} not found`);

    const route = await this.dataManager.readById('routes', schedule.routeId);
    if (!route) throw new Error(`Route ${schedule.routeId} not found`);

    console.log(`Starting patrol: ${schedule.title} | Route: ${route.name}`);

    // Buat record eksekusi
    const executionId = `exec-${uuidv4()}`;
    const execution = {
      id: executionId,
      scheduleId,
      routeId: route.id,
      startTime: new Date().toISOString(),
      endTime: null,
      status: 'in_progress',
      pointResults: [],
      summary: {
        totalPoints: route.patrolPoints.length,
        completedPoints: 0,
        passedChecks: 0,
        failedChecks: 0,
        incidentsCreated: 0
      }
    };

    // Iterasi setiap titik patrol secara berurutan
    for (let i = 0; i < route.patrolPoints.length; i++) {
      const point = route.patrolPoints[i];
      console.log(`\nPoint ${point.ordinal}/${route.patrolPoints.length}`);

      const pointResult = await this.executePatrolPoint(point, executionId, i + 1);
      execution.pointResults.push(pointResult);

      // Update summary
      if (pointResult.status === 'completed') execution.summary.completedPoints++;
      if (pointResult.checklistVerification) {
        execution.summary.passedChecks += pointResult.checklistVerification.passedChecks || 0;
        execution.summary.failedChecks += pointResult.checklistVerification.failedChecks || 0;
        execution.summary.incidentsCreated += pointResult.incidentsCreated || 0;
      }

      // Jeda antar titik patrol
      if (i < route.patrolPoints.length - 1) await this.delay(500);
    }

    // Finalisasi
    execution.endTime = new Date().toISOString();
    execution.status = execution.summary.completedPoints === execution.summary.totalPoints
      ? 'completed' : 'partial';
    execution.summary.duration = `${((Date.now() - startTime) / 1000).toFixed(1)}s`;

    await this.dataManager.create('executions', execution);
    console.log(`Patrol complete: ${execution.summary.completedPoints}/${execution.summary.totalPoints} points`);

    return execution;
  }

  /**
   * Eksekusi satu titik patrol
   */
  async executePatrolPoint(point, executionId, pointNumber) {
    // Load lokasi
    const location = await this.dataManager.readById('locations', point.locationId);
    if (!location) {
      return { ordinal: point.ordinal, status: 'failed', error: 'Location not found' };
    }

    // Ekstrak camera ID dari location ID (loc-001 → 1)
    const cameraId = parseInt(location.id.split('-')[1]);

    // Capture snapshot
    const snapshotFilename = `exec-${executionId}-point${pointNumber}-${Date.now()}.jpg`;
    const snapshotPath = path.join(__dirname, '../data/snapshots', snapshotFilename);
    const snapshotResult = await snapshotService.captureSnapshot(cameraId, snapshotPath);

    if (!snapshotResult.success) {
      return {
        ordinal: point.ordinal,
        locationName: location.name,
        status: 'failed',
        error: `Snapshot failed: ${snapshotResult.error}`
      };
    }

    const pointResult = {
      ordinal: point.ordinal,
      locationId: point.locationId,
      locationName: location.name,
      snapshotUrl: `/api/snapshots/${snapshotFilename}`,
      checklistVerification: null,
      aiAnalysis: null,
      status: 'completed',
      incidentsCreated: 0,
      timestamp: new Date().toISOString()
    };

    // Jika ada checklist, jalankan AI analysis
    if (point.checklistId) {
      const checklist = await this.dataManager.readById('checklists', point.checklistId);

      if (checklist) {
        try {
          const aiResult = await aiService.analyzeExecutionSnapshot(
            snapshotPath,
            location.name,
            checklist.items
          );

          if (aiResult.success) {
            pointResult.aiAnalysis = aiResult.analysis;

            // Verifikasi checklist: item yang terverifikasi vs tidak
            const verificationResult = this.buildVerification(checklist, aiResult);
            pointResult.checklistVerification = verificationResult;

            // Buat Draft incidents untuk item yang gagal
            if (verificationResult.failedChecks > 0) {
              const failedItems = verificationResult.items.filter(i => i.status === 'fail');
              const incidents = await this.createDraftIncidents(
                failedItems, location, executionId, snapshotFilename
              );
              pointResult.incidentsCreated = incidents.length;
            }
          }
        } catch (aiError) {
          console.error(`AI analysis error: ${aiError.message}`);
          pointResult.aiAnalysis = `Error: ${aiError.message}`;
        }
      }
    }

    return pointResult;
  }

  /**
   * Bangun hasil verifikasi checklist dari respons AI
   */
  buildVerification(checklist, aiResult) {
    const items = checklist.items.map(item => {
      const verified = (aiResult.verifiedItems || []).includes(item.id);
      return {
        checklistItemId: item.id,
        checklistItem: item.text || item.item,
        category: item.category,
        priority: item.priority,
        status: verified ? 'pass' : 'fail',
        aiReasoning: aiResult.reasoning?.[item.id] || (verified ? 'Verified by AI' : 'Not verified')
      };
    });

    const passedChecks = items.filter(i => i.status === 'pass').length;
    const failedChecks = items.filter(i => i.status === 'fail').length;

    return {
      checklistId: checklist.id,
      checklistName: checklist.name,
      items,
      passedChecks,
      failedChecks,
      overallStatus: failedChecks === 0 ? 'pass' : 'fail'
    };
  }

  /**
   * Buat Draft incidents untuk setiap item yang gagal verifikasi
   */
  async createDraftIncidents(failedItems, location, executionId, snapshotFilename) {
    const incidents = [];
    for (const item of failedItems) {
      const incident = await this.dataManager.create('incidents', {
        title: item.checklistItem,
        description: item.aiReasoning || 'Failed verification',
        status: 'Draft',        // AI-generated incidents start as Draft
        priority: item.priority || 'Medium',
        category: item.category || 'general',
        locationId: location.id,
        locationName: location.name,
        executionId,
        snapshotUrl: `/api/snapshots/${snapshotFilename}`,
        reporter: 'SYSTEM',
        notes: []
      });
      incidents.push(incident);
    }
    return incidents;
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

module.exports = ExecutionEngine;
```

**Alur Eksekusi:**
```
Schedule → Route → [Point 1, Point 2, ..., Point N]
               ↓ per point:
          Load Location → Capture Snapshot
               ↓
          Load Checklist → AI Analyze (verify items)
               ↓
          Build Verification → Create Draft Incidents (failed items)
               ↓
          Save Execution Record
```

---

### 20. Executions API (Reports)

**File: `server/routes/executions.js`**

Modul ini read-only — menampilkan histori eksekusi patrol.

```javascript
const express = require('express');
const router = express.Router();
const DataManager = require('../utils/dataManager');
const dataManager = new DataManager();

// GET /api/executions — Daftar semua eksekusi dengan filter
router.get('/', async (req, res) => {
  let executions = await dataManager.readAll('executions');

  // Optional filtering
  const { status, routeId, dateFrom, dateTo } = req.query;
  if (status) executions = executions.filter(e => e.status === status);
  if (routeId) executions = executions.filter(e => e.routeId === routeId);
  if (dateFrom) executions = executions.filter(e => new Date(e.startTime) >= new Date(dateFrom));
  if (dateTo) executions = executions.filter(e => new Date(e.startTime) <= new Date(dateTo));

  // Enrich dengan nama route dan schedule
  const routes = await dataManager.readAll('routes');
  const schedules = await dataManager.readAll('schedules');

  const enriched = executions.map(exec => ({
    ...exec,
    routeName: routes.find(r => r.id === exec.routeId)?.name || 'Unknown',
    scheduleName: schedules.find(s => s.id === exec.scheduleId)?.title || 'Manual'
  }));

  // Sort terbaru dulu
  enriched.sort((a, b) => new Date(b.startTime) - new Date(a.startTime));

  res.json({ success: true, data: enriched, total: enriched.length });
});

// GET /api/executions/:id — Detail satu eksekusi
router.get('/:id', async (req, res) => {
  const execution = await dataManager.readById('executions', req.params.id);
  if (!execution) return res.status(404).json({ success: false, error: 'Execution not found' });

  const route = await dataManager.readById('routes', execution.routeId);
  const allIncidents = await dataManager.readAll('incidents');
  const incidents = allIncidents.filter(inc => inc.executionId === execution.id);

  res.json({
    success: true,
    data: {
      ...execution,
      routeName: route?.name || 'Unknown',
      incidents
    }
  });
});

module.exports = router;
```

---

### 21. Incidents API

**File: `server/routes/incidents.js`**

Incidents adalah notifikasi masalah yang ditemukan AI. Status lifecycle: `Draft` → `Open` → `Resolved`.

```javascript
const express = require('express');
const router = express.Router();
const DataManager = require('../utils/dataManager');
const dataManager = new DataManager();

// GET /api/incidents — Daftar insiden dengan filter status
router.get('/', async (req, res) => {
  let incidents = await dataManager.readAll('incidents');
  const { status, priority, locationId } = req.query;

  if (status) incidents = incidents.filter(i => i.status === status);
  if (priority) incidents = incidents.filter(i => i.priority === priority);
  if (locationId) incidents = incidents.filter(i => i.locationId === locationId);

  // Sort terbaru dulu
  incidents.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json({ success: true, data: incidents, total: incidents.length });
});

// PUT /api/incidents/:id — Update status insiden (Draft → Open → Resolved)
router.put('/:id', async (req, res) => {
  const incident = await dataManager.readById('incidents', req.params.id);
  if (!incident) return res.status(404).json({ success: false, error: 'Incident not found' });

  const validStatuses = ['Draft', 'Open', 'In Progress', 'Resolved', 'Closed'];
  if (req.body.status && !validStatuses.includes(req.body.status)) {
    return res.status(400).json({ success: false, error: `Invalid status. Use: ${validStatuses.join(', ')}` });
  }

  const updated = await dataManager.update('incidents', req.params.id, req.body);
  res.json({ success: true, data: updated });
});

// POST /api/incidents/:id/notes — Tambah catatan ke insiden
router.post('/:id/notes', async (req, res) => {
  const incident = await dataManager.readById('incidents', req.params.id);
  if (!incident) return res.status(404).json({ success: false, error: 'Incident not found' });

  const note = {
    id: `note-${Date.now()}`,
    text: req.body.text,
    author: req.body.author || 'Unknown',
    timestamp: new Date().toISOString()
  };

  const notes = [...(incident.notes || []), note];
  const updated = await dataManager.update('incidents', req.params.id, { notes });

  res.json({ success: true, data: updated });
});

module.exports = router;
```

---

## 8. Menjalankan Sistem

### Quick Start

```bash
# Dari root project
cd server

# Development (auto-restart on changes)
npm run dev

# Production
npm start
```

### Verifikasi

```bash
# Health check
curl http://localhost:3009/api/health

# Status kamera
curl http://localhost:3009/stream/status

# Daftar lokasi
curl http://localhost:3009/api/locations
```

### Buka UI
```
http://localhost:3009
```

---

## 9. Alur Kerja Lengkap

Berikut langkah-langkah untuk menjalankan patrol AI dari awal:

### Step 1: Setup Lokasi (via UI → Locations)
1. Buka `http://localhost:3009` → klik menu **Locations**
2. Klik **Add Location**
3. Isi: Nama, tipe `camera`, Camera Number (1-4), RTSP URL, HTTP URL
4. Ulangi untuk setiap kamera

### Step 2: Buat Checklist (via UI → Checklists)
1. Klik menu **Checklists** → **Add Checklist**
2. Pilih lokasi yang akan dicek
3. Tambahkan items secara manual ATAU gunakan AI generation:
   - Ambil snapshot dari kamera
   - Klik **Generate with AI** → AI akan menganalisis gambar dan membuat checklist

### Step 3: Buat Route (via UI → Routes)
1. Klik menu **Routes** → **New Route**
2. Tambahkan titik patrol secara berurutan
3. Untuk setiap titik: pilih Lokasi dan Checklist yang akan diverifikasi
4. Simpan route

### Step 4: Buat Schedule (via UI → Schedules)
1. Klik menu **Schedules** → **New Schedule**
2. Pilih Route, tentukan judul dan frekuensi
3. Simpan schedule

### Step 5: Eksekusi Patrol
1. Di halaman **Schedules**, klik tombol **Execute** pada schedule yang diinginkan
2. Sistem akan:
   - Mengambil snapshot dari setiap kamera di titik patrol
   - Mengirim gambar ke AI untuk dianalisis
   - Membandingkan hasil analisis dengan checklist
   - Membuat Draft incidents untuk item yang tidak terverifikasi
3. Lihat hasil di menu **Reports**

### Step 6: Kelola Incidents
1. Buka menu **Incidents**
2. Review Draft incidents yang dibuat AI
3. Update status: `Draft` → `Open` → `Resolved`
4. Tambahkan catatan untuk setiap insiden

---

## 10. Troubleshooting

### Kamera Tidak Muncul di Live View

```bash
# Test koneksi RTSP langsung
ffmpeg -rtsp_transport tcp -i "rtsp://admin:password@192.168.1.100:554/Streaming/Channels/101" -frames:v 1 test.jpg

# Jika gagal, cek:
# 1. IP kamera dapat diping: ping 192.168.1.100
# 2. Port 554 terbuka: telnet 192.168.1.100 554
# 3. Kredensial benar: coba login ke web UI kamera
```

### Snapshot Gagal (Error 401)

Error 401 berarti autentikasi gagal. Pastikan:
```bash
# Test manual dengan curl
curl --digest -u admin:password \
  "http://192.168.1.100/ISAPI/Streaming/channels/101/picture" \
  -o test.jpg

# Jika berhasil, cek kembali .env file
cat .env | grep CAMERA_1_HTTP
```

### AI Analysis Tidak Berjalan

```bash
# Test koneksi ke AI API
curl -X POST "https://your-ai-api.com/api/chat/completions" \
  -H "Authorization: Bearer your-api-key" \
  -H "Content-Type: application/json" \
  -d '{"model":"gemma3:latest","messages":[{"role":"user","content":"Hello"}]}'

# Jika timeout, cek:
# 1. AI server dapat diakses dari jaringan server
# 2. API key valid
# 3. Model yang dikonfigurasi tersedia di server AI
```

### Server Port Sudah Digunakan

```bash
# Cek proses yang menggunakan port 3009
lsof -i :3009

# Ganti port di .env
SERVER_PORT=3010
```

### Data Tidak Tersimpan

```bash
# Cek permission direktori data
ls -la server/data/
chmod 755 server/data/
chmod 755 server/data/snapshots/
```

### FFmpeg Tidak Ditemukan

```bash
# Cek instalasi
which ffmpeg
ffmpeg -version

# macOS dengan Homebrew
brew install ffmpeg

# Ubuntu
sudo apt-get install -y ffmpeg

# Atau set path manual di mjpegStreamer.js
const FFMPEG_CMD = '/usr/local/bin/ffmpeg';
```

---

## Ringkasan Arsitektur

```
┌─────────────────────────────────────────────────────────┐
│                    TALOS VMS Architecture                │
├─────────────────────────────────────────────────────────┤
│  FRONTEND (Vanilla JS SPA)                               │
│  ├── Live View  (4-camera grid via MJPEG)               │
│  ├── Locations  (CRUD kamera/lokasi)                    │
│  ├── Checklists (Template + AI generation)              │
│  ├── Routes     (Urutan titik patrol)                   │
│  ├── Schedules  (Jadwal + trigger eksekusi)             │
│  ├── Reports    (Histori eksekusi + detail)             │
│  └── Incidents  (Manajemen masalah dari AI)             │
├─────────────────────────────────────────────────────────┤
│  BACKEND (Express.js)                                    │
│  ├── /stream/*     → MJPEGStreamer → FFmpeg → RTSP      │
│  ├── /api/locations, checklists, routes, schedules       │
│  ├── /api/executions → ExecutionEngine                  │
│  │       ├── SnapshotService (curl/FFmpeg)               │
│  │       └── AIService (two-stage vision analysis)       │
│  ├── /api/incidents (lifecycle management)              │
│  └── /api/snapshots (serve .jpg files)                  │
├─────────────────────────────────────────────────────────┤
│  DATA LAYER                                              │
│  ├── DataManager (JSON file CRUD)                       │
│  └── server/data/*.json + snapshots/                    │
└─────────────────────────────────────────────────────────┘
```

---

*Tutorial ini dibuat berdasarkan implementasi aktual TALOS VMS. Semua kode yang ditampilkan adalah versi yang telah disederhanakan untuk kejelasan — file aktual mungkin mengandung penanganan error dan optimasi tambahan.*
