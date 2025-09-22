// Initialize the system
let currentView = 'live';
let currentGrid = 9;
let selectedCameras = [];
let timelineChart = null;

// Camera data
const cameras = [
    { id: 1, name: 'Main Entrance', status: 'online', recording: true, motionDetected: false },
    { id: 2, name: 'Parking Lot A', status: 'online', recording: true, motionDetected: true },
    { id: 3, name: 'Office Lobby', status: 'online', recording: true, motionDetected: false },
    { id: 4, name: 'Back Exit', status: 'online', recording: false, motionDetected: false },
    { id: 5, name: 'Stairwell 1', status: 'online', recording: true, motionDetected: false },
    { id: 6, name: 'Elevator Bank', status: 'online', recording: true, motionDetected: false },
    { id: 7, name: 'Conference Room', status: 'online', recording: false, motionDetected: false },
    { id: 8, name: 'Parking Lot B', status: 'online', recording: true, motionDetected: true },
    { id: 9, name: 'Storage Area', status: 'online', recording: true, motionDetected: false },
    { id: 10, name: 'Reception', status: 'online', recording: true, motionDetected: false },
    { id: 11, name: 'Cafeteria', status: 'online', recording: false, motionDetected: false },
    { id: 12, name: 'Server Room', status: 'offline', recording: false, motionDetected: false },
    { id: 13, name: 'Loading Dock', status: 'online', recording: true, motionDetected: false },
    { id: 14, name: 'Perimeter North', status: 'online', recording: true, motionDetected: false },
    { id: 15, name: 'Perimeter South', status: 'online', recording: true, motionDetected: false },
    { id: 16, name: 'Perimeter East', status: 'online', recording: true, motionDetected: false },
    { id: 17, name: 'Perimeter West', status: 'online', recording: true, motionDetected: false },
    { id: 18, name: 'Roof Access', status: 'online', recording: true, motionDetected: false },
    { id: 19, name: 'Warehouse 1', status: 'online', recording: true, motionDetected: false },
    { id: 20, name: 'Warehouse 2', status: 'online', recording: true, motionDetected: false },
    { id: 21, name: 'Office Floor 2', status: 'online', recording: true, motionDetected: false },
    { id: 22, name: 'Office Floor 3', status: 'online', recording: true, motionDetected: false },
    { id: 23, name: 'Executive Suite', status: 'online', recording: true, motionDetected: false },
    { id: 24, name: 'IT Department', status: 'online', recording: true, motionDetected: false },
    { id: 25, name: 'Break Room', status: 'online', recording: false, motionDetected: false },
    { id: 26, name: 'Security Office', status: 'online', recording: true, motionDetected: false },
    { id: 27, name: 'Mail Room', status: 'online', recording: true, motionDetected: false },
    { id: 28, name: 'Emergency Exit 1', status: 'online', recording: true, motionDetected: false },
    { id: 29, name: 'Emergency Exit 2', status: 'online', recording: true, motionDetected: false },
    { id: 30, name: 'Generator Room', status: 'online', recording: true, motionDetected: false },
    { id: 31, name: 'Fire Escape', status: 'online', recording: true, motionDetected: false },
    { id: 32, name: 'Utility Room', status: 'online', recording: true, motionDetected: false }
];

// Initialize the application
function init() {
    updateTime();
    setInterval(updateTime, 1000);
    renderVideoGrid();
    initializeTimeline();
    simulateAIDetection();
    switchView('live');
}

// Update current time
function updateTime() {
    const now = new Date();
    document.getElementById('current-time').textContent = now.toLocaleTimeString();
}

// Switch between views
function switchView(view) {
    const views = ['dashboard', 'live', 'playback', 'events', 'settings'];
    const navItems = document.querySelectorAll('.nav-item');
    
    views.forEach(v => {
        const element = document.getElementById(v + '-view');
        if (element) {
            element.classList.toggle('hidden', v !== view);
        }
    });

    navItems.forEach(item => {
        item.classList.remove('active');
    });

    event.target.closest('.nav-item').classList.add('active');
    currentView = view;
    
    const titles = {
        dashboard: 'Dashboard',
        live: 'Live View',
        playback: 'Playback',
        events: 'Event Logs',
        settings: 'System Settings'
    };
    
    document.getElementById('current-view-title').textContent = titles[view];
}

// Change grid layout
function changeGridLayout(layout) {
    currentGrid = parseInt(layout);
    const videoGrid = document.getElementById('video-grid');
    videoGrid.className = `grid gap-2 h-full grid-${layout}`;
    renderVideoGrid();
}

// Render video grid
function renderVideoGrid() {
    const videoGrid = document.getElementById('video-grid');
    videoGrid.innerHTML = '';
    
    const camerasToShow = cameras.slice(0, currentGrid);
    
    camerasToShow.forEach(camera => {
        const videoFeed = createVideoFeed(camera);
        videoGrid.appendChild(videoFeed);
    });
}

// Create video feed element
function createVideoFeed(camera) {
    const feed = document.createElement('div');
    feed.className = `video-feed ${camera.status === 'offline' ? 'offline' : ''} ${camera.recording ? 'recording' : ''} ${camera.motionDetected ? 'motion-detected' : ''}`;
    feed.onclick = () => selectCamera(camera.id);
    
    feed.innerHTML = `
        <div class="video-overlay"></div>
        <div class="absolute top-2 left-2 bg-black bg-opacity-50 px-2 py-1 rounded text-xs">
            <span class="status-indicator ${camera.status === 'online' ? 'status-online' : 'status-offline'}"></span>
            Camera ${camera.id.toString().padStart(2, '0')} - ${camera.name}
        </div>
        <div class="absolute top-2 right-2 bg-black bg-opacity-50 px-2 py-1 rounded text-xs">
            ${new Date().toLocaleTimeString()}
        </div>
        ${camera.recording ? '<div class="absolute top-8 right-2 bg-red-600 bg-opacity-80 px-1 py-0.5 rounded text-xs"><i class="fas fa-circle mr-1"></i>REC</div>' : ''}
        ${camera.motionDetected ? '<div class="absolute top-12 right-2 bg-orange-600 bg-opacity-80 px-1 py-0.5 rounded text-xs"><i class="fas fa-running mr-1"></i>MOTION</div>' : ''}
        <div class="video-controls">
            <div class="flex items-center justify-between">
                <div class="flex items-center space-x-2">
                    <button class="bg-black bg-opacity-50 p-1 rounded hover:bg-opacity-70" onclick="event.stopPropagation(); zoomCamera(${camera.id})">
                        <i class="fas fa-search-plus text-xs"></i>
                    </button>
                    <button class="bg-black bg-opacity-50 p-1 rounded hover:bg-opacity-70" onclick="event.stopPropagation(); snapshotCamera(${camera.id})">
                        <i class="fas fa-camera text-xs"></i>
                    </button>
                    <button class="bg-black bg-opacity-50 p-1 rounded hover:bg-opacity-70" onclick="event.stopPropagation(); fullscreenCamera(${camera.id})">
                        <i class="fas fa-expand text-xs"></i>
                    </button>
                </div>
                <div class="text-xs text-gray-300">
                    ${camera.status === 'online' ? '1080p' : 'Offline'}
                </div>
            </div>
        </div>
    `;
    
    // Add AI detection boxes occasionally
    if (Math.random() > 0.7) {
        setTimeout(() => {
            addAIDetectionBox(feed, Math.random() > 0.5 ? 'object' : 'face');
        }, Math.random() * 3000);
    }
    
    return feed;
}

// Add AI detection box
function addAIDetectionBox(feed, type) {
    const box = document.createElement('div');
    box.className = `ai-detection ${type === 'face' ? 'face-detection' : ''}`;
    box.style.left = Math.random() * 60 + 20 + '%';
    box.style.top = Math.random() * 60 + 20 + '%';
    box.style.width = Math.random() * 20 + 10 + '%';
    box.style.height = Math.random() * 20 + 10 + '%';
    
    feed.appendChild(box);
    
    setTimeout(() => {
        feed.removeChild(box);
    }, 3000);
}

// Select camera
function selectCamera(cameraId) {
    selectedCameras = [cameraId];
    document.querySelectorAll('.video-feed').forEach(feed => {
        feed.classList.remove('selected');
    });
    event.target.closest('.video-feed').classList.add('selected');
}

// Camera control functions
function zoomCamera(cameraId) {
    console.log('Zooming camera', cameraId);
}

function snapshotCamera(cameraId) {
    console.log('Taking snapshot of camera', cameraId);
    addNotification('Snapshot taken', `Camera ${cameraId.toString().padStart(2, '0')}`, 'info');
}

function fullscreenCamera(cameraId) {
    console.log('Fullscreen camera', cameraId);
}

// Initialize timeline chart
function initializeTimeline() {
    const ctx = document.getElementById('timeline-chart').getContext('2d');
    
    // Generate sample timeline data
    const labels = [];
    const data = [];
    for (let i = 0; i < 24; i++) {
        labels.push(i.toString().padStart(2, '0') + ':00');
        data.push(Math.random() * 100);
    }
    
    timelineChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Activity',
                data: data,
                borderColor: '#00bcd4',
                backgroundColor: 'rgba(0, 188, 212, 0.1)',
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    grid: {
                        color: '#333333'
                    },
                    ticks: {
                        color: '#cccccc'
                    }
                },
                x: {
                    grid: {
                        color: '#333333'
                    },
                    ticks: {
                        color: '#cccccc'
                    }
                }
            },
            plugins: {
                legend: {
                    display: false
                }
            }
        }
    });
}

// Add notification
function addNotification(type, message, level = 'info') {
    const container = document.getElementById('notifications-container');
    const notification = document.createElement('div');
    notification.className = 'notification p-3 rounded';
    
    const colors = {
        info: 'text-cyan-400',
        warning: 'text-orange-400',
        error: 'text-red-400',
        success: 'text-green-400'
    };
    
    notification.innerHTML = `
        <div class="flex items-center justify-between mb-1">
            <span class="text-sm font-medium ${colors[level]}">${type}</span>
            <span class="text-xs text-gray-400">Just now</span>
        </div>
        <p class="text-sm text-gray-300">${message}</p>
    `;
    
    container.insertBefore(notification, container.firstChild);
    
    // Remove old notifications
    while (container.children.length > 10) {
        container.removeChild(container.lastChild);
    }
}

// Simulate AI detection
function simulateAIDetection() {
    setInterval(() => {
        const events = [
            { type: 'Motion Alert', message: 'Camera 08 - Parking Lot', level: 'warning' },
            { type: 'Face Recognized', message: 'Camera 01 - Main Entrance', level: 'success' },
            { type: 'Object Detected', message: 'Camera 05 - Stairwell 1', level: 'info' },
            { type: 'System Alert', message: 'Storage usage at 85%', level: 'warning' }
        ];
        
        const event = events[Math.floor(Math.random() * events.length)];
        addNotification(event.type, event.message, event.level);
    }, 5000);
}

// Initialize the application when page loads
document.addEventListener('DOMContentLoaded', init);