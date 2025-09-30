/**
 * TALOS VMS - Patrol Management
 *
 * Features:
 * - Patrol CRUD operations (create, edit, delete, execute)
 * - Snapshot capture workflow with real-time progress
 * - AI analysis integration with progress tracking
 * - Modal-based UI with proper state management
 * - Error handling and user feedback
 *
 * @version 2.3
 * @author TALOS VMS Team
 */

const PatrolManagement = {
    // Core data
    patrols: [],

    // UI state management
    currentEditId: null,

    // Capture workflow state
    isCapturingSnapshots: false,
    captureProgress: null,

    // Analysis workflow state
    isAnalyzingSnapshots: false,
    analysisProgress: null,

    // Constants
    CAMERA_NAMES: ['Main Entrance', 'Parking Lot', 'Back Exit', 'Office Area'],
    MAX_NAME_LENGTH: 100,
    MAX_DESCRIPTION_LENGTH: 500,
    NOTIFICATION_TIMEOUT: 5000,
    PROGRESS_POLL_INTERVAL: 500,
    MAX_POLL_COUNT: 300, // 5 minutes

    init() {
        console.log('🔍 Initializing Patrol Management...');
        this.setupEventListeners();
        this.loadPatrols();
    },

    setupEventListeners() {
        // Create patrol button
        const createBtn = document.getElementById('create-patrol-btn');
        if (createBtn) {
            createBtn.addEventListener('click', () => this.showCreateModal());
        }

        // Modal close button
        const modalClose = document.getElementById('modal-close');
        if (modalClose) {
            modalClose.addEventListener('click', () => this.closeModal());
        }

        // Cancel button
        const cancelBtn = document.getElementById('cancel-patrol');
        if (cancelBtn) {
            cancelBtn.addEventListener('click', () => this.closeModal());
        }

        // Form submission
        const patrolForm = document.getElementById('patrol-form');
        if (patrolForm) {
            patrolForm.addEventListener('submit', (e) => this.handleFormSubmit(e));
        }

        // Click outside modal to close
        const modal = document.getElementById('patrol-modal');
        if (modal) {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    this.closeModal();
                }
            });
        }

        // Escape key to close modal
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.closeModal();
                this.closeSnapshotModal();
            }
        });

        // Snapshot modal event listeners
        const snapshotModalClose = document.getElementById('snapshot-modal-close');
        if (snapshotModalClose) {
            snapshotModalClose.addEventListener('click', () => this.closeSnapshotModal());
        }

        const snapshotModal = document.getElementById('snapshot-modal');
        if (snapshotModal) {
            snapshotModal.addEventListener('click', (e) => {
                if (e.target === snapshotModal && this.captureProgress && this.captureProgress.completed) {
                    this.closeSnapshotModal();
                }
            });
        }

        // Snapshot action buttons
        const continueBtn = document.getElementById('continue-to-analysis');
        if (continueBtn) {
            continueBtn.addEventListener('click', () => this.continueToAnalysis());
        }

        const retryBtn = document.getElementById('retry-snapshot-capture');
        if (retryBtn) {
            retryBtn.addEventListener('click', () => this.retrySnapshotCapture());
        }
    },

    async loadPatrols() {
        try {
            console.log('📡 Loading patrols...');
            const response = await fetch('/api/patrols');

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const data = await response.json();

            if (data.success) {
                this.patrols = data.patrols || [];
                this.renderPatrolsTable();
                console.log(`✅ Loaded ${this.patrols.length} patrols`);
            } else {
                throw new Error(data.error || 'Failed to load patrols');
            }
        } catch (error) {
            console.error('❌ Error loading patrols:', error);
            this.showError(`Failed to load patrols: ${error.message}`);
            // Set empty state for graceful degradation
            this.patrols = [];
            this.renderPatrolsTable();
        }
    },

    renderPatrolsTable() {
        const tableBody = document.querySelector('#patrols-table tbody');
        if (!tableBody) return;

        // Clear existing rows
        tableBody.innerHTML = '';

        if (this.patrols.length === 0) {
            tableBody.innerHTML = `
                <tr class="no-patrols">
                    <td colspan="6">No patrols created yet. Click "Create New Patrol" to get started.</td>
                </tr>
            `;
            return;
        }

        // Render patrol rows
        this.patrols.forEach(patrol => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td class="patrol-name">${this.escapeHtml(patrol.name)}</td>
                <td class="patrol-description">${this.escapeHtml(patrol.description || '')}</td>
                <td class="patrol-created">${this.formatDate(patrol.created)}</td>
                <td class="patrol-status">
                    <span class="status-badge ${patrol.status}">${this.getStatusDisplayName(patrol.status)}</span>
                </td>
                <td class="patrol-executed">
                    ${patrol.lastExecuted ? this.formatDate(patrol.lastExecuted) : 'Never'}
                </td>
                <td class="patrol-actions">
                    <button class="action-btn edit" onclick="PatrolManagement.editPatrol('${patrol.id}')"
                            title="Edit Patrol" aria-label="Edit patrol ${this.escapeHtml(patrol.name)}">
                        <span aria-hidden="true">✏️</span>
                        <span class="sr-only">Edit</span>
                    </button>
                    <button class="action-btn execute" onclick="PatrolManagement.executePatrol('${patrol.id}')"
                            title="Execute Patrol" aria-label="Execute patrol ${this.escapeHtml(patrol.name)}" ${patrol.status === 'executed' ? 'disabled aria-disabled="true"' : ''}>
                        <span aria-hidden="true">▶️</span>
                        <span class="sr-only">Execute</span>
                    </button>
                    <button class="action-btn delete" onclick="PatrolManagement.deletePatrol('${patrol.id}')"
                            title="Delete Patrol" aria-label="Delete patrol ${this.escapeHtml(patrol.name)}">
                        <span aria-hidden="true">🗑️</span>
                        <span class="sr-only">Delete</span>
                    </button>
                </td>
            `;
            tableBody.appendChild(row);
        });
    },

    showCreateModal() {
        const modal = document.getElementById('patrol-modal');
        const modalTitle = document.getElementById('modal-title');
        const submitBtnText = document.getElementById('submit-btn-text');
        const form = document.getElementById('patrol-form');

        if (modal && modalTitle && submitBtnText && form) {
            // Reset form
            form.reset();
            this.currentEditId = null;

            // Set modal for creation
            modalTitle.textContent = 'Create New Patrol';
            submitBtnText.textContent = 'Create Patrol';

            // Show modal
            modal.classList.remove('hidden');

            // Focus on name field
            const nameField = document.getElementById('patrol-name');
            if (nameField) {
                setTimeout(() => nameField.focus(), 100);
            }
        }
    },

    editPatrol(patrolId) {
        const patrol = this.patrols.find(p => p.id === patrolId);
        if (!patrol) return;

        const modal = document.getElementById('patrol-modal');
        const modalTitle = document.getElementById('modal-title');
        const submitBtnText = document.getElementById('submit-btn-text');
        const nameField = document.getElementById('patrol-name');
        const descField = document.getElementById('patrol-description');

        if (modal && modalTitle && submitBtnText && nameField && descField) {
            // Set form values
            nameField.value = patrol.name;
            descField.value = patrol.description || '';
            this.currentEditId = patrolId;

            // Set modal for editing
            modalTitle.textContent = 'Edit Patrol';
            submitBtnText.textContent = 'Update Patrol';

            // Show modal
            modal.classList.remove('hidden');

            // Focus on name field
            setTimeout(() => nameField.focus(), 100);
        }
    },

    async executePatrol(patrolId) {
        const patrol = this.patrols.find(p => p.id === patrolId);
        if (!patrol) return;

        if (!confirm(`Execute patrol "${patrol.name}"?\n\nThis will mark the patrol as executed (Phase 2.1 - Mock execution only).`)) {
            return;
        }

        try {
            console.log('▶️ Executing patrol:', patrolId);
            const response = await fetch(`/api/patrols/${patrolId}/execute`, {
                method: 'POST'
            });

            const data = await response.json();

            if (data.success) {
                console.log('✅ Patrol executed successfully');
                this.showSuccess(data.message);
                await this.loadPatrols(); // Refresh table
            } else {
                throw new Error(data.error || 'Failed to execute patrol');
            }
        } catch (error) {
            console.error('❌ Error executing patrol:', error);
            this.showError('Failed to execute patrol: ' + error.message);
        }
    },

    async deletePatrol(patrolId) {
        const patrol = this.patrols.find(p => p.id === patrolId);
        if (!patrol) return;

        if (!confirm(`Delete patrol "${patrol.name}"?\n\nThis action cannot be undone.`)) {
            return;
        }

        try {
            console.log('🗑️ Deleting patrol:', patrolId);
            const response = await fetch(`/api/patrols/${patrolId}`, {
                method: 'DELETE'
            });

            const data = await response.json();

            if (data.success) {
                console.log('✅ Patrol deleted successfully');
                this.showSuccess('Patrol deleted successfully');
                await this.loadPatrols(); // Refresh table
            } else {
                throw new Error(data.error || 'Failed to delete patrol');
            }
        } catch (error) {
            console.error('❌ Error deleting patrol:', error);
            this.showError('Failed to delete patrol: ' + error.message);
        }
    },

    async handleFormSubmit(e) {
        e.preventDefault();

        const formData = new FormData(e.target);
        const patrolData = {
            name: formData.get('name')?.trim() || '',
            description: formData.get('description')?.trim() || ''
        };

        // Validation
        if (!patrolData.name) {
            this.showError('Patrol name is required');
            return;
        }

        if (patrolData.name.length > this.MAX_NAME_LENGTH) {
            this.showError(`Patrol name must be ${this.MAX_NAME_LENGTH} characters or less`);
            return;
        }

        if (patrolData.description.length > this.MAX_DESCRIPTION_LENGTH) {
            this.showError(`Description must be ${this.MAX_DESCRIPTION_LENGTH} characters or less`);
            return;
        }

        try {
            let response;
            if (this.currentEditId) {
                // Update existing patrol
                console.log('✏️ Updating patrol:', this.currentEditId);
                response = await fetch(`/api/patrols/${this.currentEditId}`, {
                    method: 'PUT',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(patrolData)
                });
            } else {
                // Create new patrol
                console.log('➕ Creating patrol:', patrolData.name);
                response = await fetch('/api/patrols', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(patrolData)
                });
            }

            const data = await response.json();

            if (data.success) {
                const action = this.currentEditId ? 'updated' : 'created';
                console.log(`✅ Patrol ${action} successfully`);

                if (!this.currentEditId) {
                    // New patrol created - start snapshot capture
                    this.closeModal();
                    await this.startSnapshotCapture(data.patrol);
                } else {
                    // Existing patrol updated
                    this.showSuccess(data.message);
                    this.closeModal();
                    await this.loadPatrols(); // Refresh table
                }
            } else {
                throw new Error(data.error || `Failed to ${this.currentEditId ? 'update' : 'create'} patrol`);
            }
        } catch (error) {
            console.error('❌ Error saving patrol:', error);
            this.showError('Failed to save patrol: ' + error.message);
        }
    },

    closeModal() {
        const modal = document.getElementById('patrol-modal');
        if (modal) {
            modal.classList.add('hidden');
            this.currentEditId = null;

            // Return focus to create button for accessibility
            const createBtn = document.getElementById('create-patrol-btn');
            if (createBtn) {
                createBtn.focus();
            }
        }
    },

    // Snapshot Capture Methods
    async startSnapshotCapture(patrol) {
        try {
            console.log('📸 Starting snapshot capture for patrol:', patrol.name);
            this.isCapturingSnapshots = true;
            this.captureProgress = {
                patrolId: patrol.id,
                patrolName: patrol.name,
                currentCamera: 1,
                snapshots: [],
                completed: false
            };

            this.showSnapshotCaptureModal();

            // Start the capture process
            await this.captureSnapshotsFromAllCameras(patrol.id);

        } catch (error) {
            console.error('❌ Error starting snapshot capture:', error);
            this.showError('Failed to start snapshot capture: ' + error.message);
            this.closeSnapshotModal();
        }
    },

    async captureSnapshotsFromAllCameras(patrolId) {
        try {
            // Update modal to show capture in progress
            this.updateSnapshotProgress('Capturing snapshots from all cameras...', 1);

            const response = await fetch(`/api/patrols/${patrolId}/capture-snapshots`, {
                method: 'POST'
            });

            const data = await response.json();

            if (data.success) {
                console.log(`✅ Snapshot capture completed: ${data.summary.successful}/${data.summary.total}`);

                // Update progress with captured snapshots
                this.captureProgress.snapshots = data.snapshots;
                this.captureProgress.completed = true;

                // Display captured snapshots
                this.displayCapturedSnapshots(data.snapshots, patrolId);

                // Show success message and completion UI (don't pass currentCamera to avoid overriding status)
                this.updateSnapshotProgress(
                    `Capture complete! ${data.summary.successful}/${data.summary.total} cameras captured successfully.`,
                    0
                );

                // Refresh patrols table
                await this.loadPatrols();

            } else {
                throw new Error(data.error || 'Failed to capture snapshots');
            }

        } catch (error) {
            console.error('❌ Error capturing snapshots:', error);
            this.updateSnapshotProgress('❌ Capture failed: ' + error.message, 0);
            setTimeout(() => this.closeSnapshotModal(), 3000);
        }
    },

    showSnapshotCaptureModal() {
        const modal = document.getElementById('snapshot-modal');
        if (modal) {
            modal.classList.remove('hidden');

            // Initialize modal content
            const modalTitle = document.getElementById('snapshot-modal-title');
            const patrolName = document.getElementById('snapshot-patrol-name');

            if (modalTitle) modalTitle.textContent = 'Capturing Security Snapshots';
            if (patrolName) patrolName.textContent = this.captureProgress.patrolName;

            // Store patrol ID in continue button for later use
            const continueBtn = document.getElementById('continue-to-analysis');
            if (continueBtn && this.captureProgress) {
                continueBtn.dataset.patrolId = this.captureProgress.patrolId;
            }

            // Initialize camera slots
            this.initializeCameraSlots();
        }
    },

    initializeCameraSlots() {
        for (let i = 1; i <= 4; i++) {
            const slot = document.getElementById(`camera-slot-${i}`);
            const name = document.getElementById(`camera-name-${i}`);
            const status = document.getElementById(`camera-status-${i}`);
            const image = document.getElementById(`camera-image-${i}`);
            const placeholder = document.getElementById(`camera-placeholder-${i}`);

            // Reset display property to ensure all camera slots are visible
            if (slot) slot.style.display = '';

            if (name) name.textContent = `Camera ${i} - ${this.CAMERA_NAMES[i-1]}`;
            if (status) {
                status.textContent = 'Waiting...';
                status.className = 'camera-status waiting';
            }
            if (image) image.classList.add('hidden');
            if (placeholder) {
                placeholder.classList.remove('hidden');
                placeholder.textContent = 'Preparing...';
                // Reset any custom styling from analysis results
                placeholder.style.position = '';
                placeholder.style.transform = '';
                placeholder.style.top = '';
                placeholder.style.left = '';
                placeholder.style.textAlign = '';
                placeholder.style.padding = '';
                placeholder.style.background = '';
                placeholder.style.border = '';
                placeholder.style.borderRadius = '';
                placeholder.style.maxHeight = '';
                placeholder.style.overflowY = '';
                placeholder.style.marginTop = '';
                placeholder.style.display = '';
            }
        }
    },

    initializeCameraSlotsForAnalysis() {
        // Initialize camera slots specifically for AI analysis with waiting states
        for (let i = 1; i <= 4; i++) {
            const slot = document.getElementById(`camera-slot-${i}`);
            const name = document.getElementById(`camera-name-${i}`);
            const status = document.getElementById(`camera-status-${i}`);
            const image = document.getElementById(`camera-image-${i}`);
            const placeholder = document.getElementById(`camera-placeholder-${i}`);

            // Ensure all camera slots are visible
            if (slot) slot.style.display = '';

            if (name) name.textContent = `Camera ${i} - ${this.CAMERA_NAMES[i-1]}`;
            if (status) {
                status.textContent = 'Waiting for analysis...';
                status.className = 'camera-status waiting';
            }

            // Keep captured images visible during analysis
            if (image && image.src) {
                image.classList.remove('hidden');
            }

            if (placeholder) {
                placeholder.innerHTML = '<div class="analysis-waiting">⏳ Waiting for analysis...</div>';
                placeholder.style.position = 'static';
                placeholder.style.transform = 'none';
                placeholder.style.textAlign = 'center';
                placeholder.style.padding = '20px';
                placeholder.style.background = '#f8f9fa';
                placeholder.style.border = '1px solid #e9ecef';
                placeholder.style.borderRadius = '8px';
                placeholder.style.marginTop = '10px';
                placeholder.classList.remove('hidden');
            }
        }
    },

    updateSnapshotProgress(message, currentCamera) {
        const progressText = document.getElementById('snapshot-progress-text');
        const progressBar = document.getElementById('snapshot-progress-bar');

        if (progressText) progressText.textContent = message;

        if (progressBar && currentCamera > 0) {
            const progress = (currentCamera / 4) * 100;
            progressBar.style.width = `${progress}%`;
        }

        // Update camera slots to show capturing status
        if (currentCamera >= 1 && currentCamera <= 4) {
            for (let i = 1; i <= 4; i++) {
                const status = document.getElementById(`camera-status-${i}`);
                const placeholder = document.getElementById(`camera-placeholder-${i}`);

                if (status && placeholder) {
                    if (i === currentCamera) {
                        status.textContent = 'Capturing...';
                        status.className = 'camera-status capturing';
                        placeholder.textContent = '📸 Capturing...';
                    } else if (i < currentCamera) {
                        status.textContent = 'Captured';
                        status.className = 'camera-status completed';
                    }
                }
            }
        }
    },

    displayCapturedSnapshots(snapshots, patrolId) {
        console.log('🔍 displayCapturedSnapshots called with:', snapshots, 'patrolId:', patrolId);
        snapshots.forEach((snapshot, index) => {
            const cameraId = snapshot.cameraId;
            console.log(`🔍 Processing camera ${cameraId}:`, snapshot);
            const status = document.getElementById(`camera-status-${cameraId}`);
            const image = document.getElementById(`camera-image-${cameraId}`);
            const placeholder = document.getElementById(`camera-placeholder-${cameraId}`);

            console.log(`🔍 Camera ${cameraId} elements:`, { status, image, placeholder });

            if (snapshot.success && snapshot.url) {
                // Show captured image
                if (image) {
                    image.src = snapshot.url;
                    image.alt = `${snapshot.cameraName} Snapshot`;
                    image.classList.remove('hidden');
                    console.log(`✅ Camera ${cameraId} image updated`);
                }
                if (placeholder) placeholder.classList.add('hidden');
                if (status) {
                    status.textContent = 'CAPTURED';
                    status.className = 'camera-status success';
                    console.log(`✅ Camera ${cameraId} status updated to CAPTURED`);
                } else {
                    console.error(`❌ Camera ${cameraId} status element not found!`);
                }
            } else {
                // Show error state
                if (placeholder) {
                    placeholder.textContent = '❌ Capture Failed';
                    placeholder.classList.remove('hidden');
                }
                if (status) {
                    status.textContent = 'Failed ❌';
                    status.className = 'camera-status error';
                }
            }
        });

        // Show completion buttons with AI analysis option
        const buttonContainer = document.getElementById('snapshot-buttons');
        if (buttonContainer) {
            buttonContainer.classList.remove('hidden');

            // Set buttons for AI analysis workflow
            buttonContainer.innerHTML = `
                <div class="form-actions">
                    <button type="button" onclick="PatrolManagement.closeSnapshotModal()" class="patrol-btn secondary">
                        ✓ Done
                    </button>
                    <button type="button" onclick="PatrolManagement.continueToAnalysis()" class="patrol-btn primary" id="continue-to-analysis" data-patrol-id="${patrolId}">
                        🤖 Continue Analysis
                    </button>
                </div>
            `;
        }
    },

    closeSnapshotModal() {
        const modal = document.getElementById('snapshot-modal');
        if (modal) {
            modal.classList.add('hidden');

            // Return focus to patrol table for accessibility
            const patrolTable = document.getElementById('patrols-table');
            if (patrolTable) {
                patrolTable.focus();
            }
        }

        // Reset capture state
        this.isCapturingSnapshots = false;
        this.captureProgress = null;
        this.isAnalyzingSnapshots = false;
        this.analysisProgress = null;
    },

    async continueToAnalysis() {
        // Phase 2.3: Start sequential AI analysis
        const continueBtn = document.getElementById('continue-to-analysis');
        const patrolId = continueBtn ? continueBtn.dataset.patrolId : null;

        if (!patrolId) {
            this.showError('No patrol selected for analysis');
            return;
        }

        try {
            // Get patrol name from current patrols list
            const patrol = this.patrols.find(p => p.id === patrolId);
            const patrolName = patrol ? patrol.name : 'Unknown Patrol';

            console.log('🤖 Starting Phase 2.3 AI analysis for patrol:', patrolName);

            // Update modal to show AI analysis in progress (don't close modal)
            const modalTitle = document.getElementById('snapshot-modal-title');
            const progressText = document.getElementById('snapshot-progress-text');

            if (modalTitle) modalTitle.textContent = '🤖 AI Analysis in Progress';
            if (progressText) progressText.textContent = 'Generating security checklist from captured images... This may take a few minutes.';

            // Hide action buttons during analysis
            const buttonContainer = document.getElementById('snapshot-buttons');
            if (buttonContainer) buttonContainer.classList.add('hidden');

            // Start AI analysis
            await this.startAIAnalysis(patrolId);

        } catch (error) {
            console.error('❌ Error starting AI analysis:', error);
            this.showError('Failed to start AI analysis: ' + error.message);
        }
    },

    async startAIAnalysis(patrolId) {
        try {
            console.log('🔍 Starting AI analysis for patrol:', patrolId);
            this.isAnalyzingSnapshots = true;

            // Find the patrol to get its name
            const patrol = this.patrols.find(p => p.id === patrolId);
            if (!patrol) {
                throw new Error('Patrol not found');
            }

            this.analysisProgress = {
                patrolId: patrolId,
                patrolName: patrol.name,
                currentSnapshot: 0,
                totalSnapshots: 0,
                currentCamera: 0,
                currentStep: 1,
                totalSteps: 3,
                status: 'Starting analysis...',
                elapsedTime: 0,
                currentCameraElapsed: 0,
                completed: false,
                results: [],
                cameraStates: {
                    1: { status: 'waiting', step: 0, stepName: 'Waiting...', elapsed: 0 },
                    2: { status: 'waiting', step: 0, stepName: 'Waiting...', elapsed: 0 },
                    3: { status: 'waiting', step: 0, stepName: 'Waiting...', elapsed: 0 },
                    4: { status: 'waiting', step: 0, stepName: 'Waiting...', elapsed: 0 }
                }
            };

            // Initialize camera slots for analysis and show progress modal
            this.initializeCameraSlotsForAnalysis();
            this.showProgressModal();

            // Start the analysis process (non-blocking)
            const analysisPromise = fetch(`/api/patrols/${patrolId}/analyze-snapshots`, {
                method: 'POST'
            });

            // Start polling for progress updates with exponential backoff
            let pollCount = 0;
            const maxPollCount = 300; // 5 minutes max
            const progressInterval = setInterval(async () => {
                pollCount++;
                try {
                    const progressResponse = await fetch(`/api/patrols/${patrolId}/analysis-progress`);
                    if (!progressResponse.ok) {
                        throw new Error(`HTTP ${progressResponse.status}`);
                    }
                    const progressData = await progressResponse.json();

                    if (progressData.success && progressData.progress) {
                        this.updateProgressDisplay(progressData.progress);
                    }

                    if (progressData.progress?.completed || pollCount >= maxPollCount) {
                        clearInterval(progressInterval);
                        if (pollCount >= maxPollCount) {
                            console.warn('Progress polling timeout reached');
                        }
                    }
                } catch (progressError) {
                    console.warn('Progress polling error:', progressError);
                    if (pollCount >= 5) { // Stop after 5 consecutive errors
                        clearInterval(progressInterval);
                    }
                }
            }, this.PROGRESS_POLL_INTERVAL);

            // Wait for analysis to complete
            const response = await analysisPromise;
            const data = await response.json();

            // Clear polling
            clearInterval(progressInterval);

            if (data.success) {
                console.log(`✅ AI analysis completed: ${data.summary.successful}/${data.summary.total} analyses successful`);

                this.analysisProgress.results = data.analysisResults;
                this.analysisProgress.completed = true;

                // Display analysis results
                this.displayAnalysisResults(data.analysisResults);

                // Refresh patrols table
                await this.loadPatrols();

            } else {
                throw new Error(data.error || 'Failed to analyze snapshots');
            }

        } catch (error) {
            console.error('❌ Error during AI analysis:', error);
            this.showError('AI analysis failed: ' + error.message);
            this.isAnalyzingSnapshots = false;
            this.analysisProgress = null;
        }
    },

    showProgressModal() {
        // Update modal to show real-time progress
        const modalTitle = document.getElementById('snapshot-modal-title');
        const progressText = document.getElementById('snapshot-progress-text');
        const progressBar = document.getElementById('snapshot-progress-bar');

        if (modalTitle) modalTitle.textContent = '🤖 AI Analysis in Progress';
        if (progressText) {
            progressText.innerHTML = `
                <div class="analysis-status">Step ${this.analysisProgress.currentStep}/${this.analysisProgress.totalSteps}: ${this.analysisProgress.status}</div>
                <div class="analysis-timer">Elapsed: ${this.analysisProgress.elapsedTime}s</div>
            `;
        }
        if (progressBar) {
            const percentage = Math.floor((this.analysisProgress.currentStep / this.analysisProgress.totalSteps) * 100);
            progressBar.style.width = `${percentage}%`;
        }

        // Hide action buttons during analysis
        const buttonContainer = document.getElementById('snapshot-buttons');
        if (buttonContainer) buttonContainer.classList.add('hidden');
    },

    updateProgressDisplay(progress) {
        // Update progress in the modal with proper state management
        if (this.analysisProgress) {
            this.analysisProgress = { ...this.analysisProgress, ...progress };

            // Update camera states based on current progress
            this.updateCameraStates(progress);
        }

        const progressText = document.getElementById('snapshot-progress-text');
        const progressBar = document.getElementById('snapshot-progress-bar');

        if (progressText) {
            progressText.innerHTML = `
                <div class="analysis-status">Processing Camera ${progress.currentCamera || 'N/A'}: Step ${progress.currentStep}/${progress.totalSteps}</div>
                <div class="analysis-timer">Total Elapsed: ${progress.elapsedTime}s | Current Camera: ${progress.currentCameraElapsed || 0}s</div>
                <div class="analysis-details">Camera ${progress.currentSnapshot}/${progress.totalSnapshots} - ${progress.status}</div>
            `;
        }

        if (progressBar) {
            const overallProgress = Math.floor((progress.currentSnapshot / progress.totalSnapshots) * 100);
            progressBar.style.width = `${overallProgress}%`;
        }

        // Update individual camera visual feedback
        this.updateCameraVisualFeedback(progress);

        console.log(`📊 Progress update: Camera ${progress.currentCamera}, Step ${progress.currentStep}/${progress.totalSteps}, ${progress.elapsedTime}s elapsed`);
    },

    updateCameraStates(progress) {
        if (!this.analysisProgress.cameraStates) return;

        // Update current camera state
        if (progress.currentCamera && progress.currentCamera >= 1 && progress.currentCamera <= 4) {
            const currentCamera = progress.currentCamera;
            const stepName = this.getStepDisplayName(progress.currentStep, progress.status);

            this.analysisProgress.cameraStates[currentCamera] = {
                status: 'processing',
                step: progress.currentStep,
                stepName: stepName,
                elapsed: progress.currentCameraElapsed || 0
            };

            // Mark previous cameras as completed if we've moved to a new camera
            for (let i = 1; i < currentCamera; i++) {
                if (this.analysisProgress.cameraStates[i].status !== 'completed') {
                    this.analysisProgress.cameraStates[i] = {
                        status: 'completed',
                        step: 3,
                        stepName: 'Analysis complete ✓',
                        elapsed: this.analysisProgress.cameraStates[i].elapsed
                    };
                }
            }
        }

        // Mark analysis as completed for all cameras when finished
        if (progress.completed) {
            console.log('🎉 Analysis marked as completed - updating all camera states to completed');
            for (let i = 1; i <= 4; i++) {
                // Mark ALL cameras as completed (not just processing ones)
                if (this.analysisProgress.cameraStates[i] && this.analysisProgress.cameraStates[i].status !== 'failed') {
                    console.log(`  📹 Camera ${i}: ${this.analysisProgress.cameraStates[i].status} → completed`);
                    this.analysisProgress.cameraStates[i] = {
                        status: 'completed',
                        step: 3,
                        stepName: 'Analysis complete ✓',
                        elapsed: this.analysisProgress.cameraStates[i].elapsed
                    };
                }
            }
        }
    },

    updateCameraVisualFeedback(progress) {
        for (let cameraId = 1; cameraId <= 4; cameraId++) {
            const cameraState = this.analysisProgress.cameraStates[cameraId];
            const placeholder = document.getElementById(`camera-placeholder-${cameraId}`);
            const status = document.getElementById(`camera-status-${cameraId}`);

            if (!cameraState || !placeholder || !status) continue;

            // Update visual state based on camera status
            switch (cameraState.status) {
                case 'waiting':
                    status.textContent = 'Waiting for analysis...';
                    status.className = 'camera-status waiting';
                    placeholder.innerHTML = '<div class="analysis-waiting">⏳ Waiting for analysis...</div>';
                    placeholder.classList.remove('hidden');
                    break;

                case 'processing':
                    status.textContent = `Processing (${cameraState.step}/3)`;
                    status.className = 'camera-status processing';
                    placeholder.innerHTML = `
                        <div class="analysis-processing">
                            <div class="processing-spinner">🔄</div>
                            <div class="processing-step">${cameraState.stepName}</div>
                            <div class="processing-progress">Step ${cameraState.step}/3</div>
                            <div class="processing-timer">${cameraState.elapsed}s</div>
                        </div>
                    `;
                    placeholder.classList.remove('hidden');
                    break;

                case 'completed':
                    // Only update to generic "completed" state if we don't have analysis results yet
                    // The showChecklistResults method will later update with full analysis text
                    status.textContent = 'Analyzed ✓';
                    status.className = 'camera-status success';
                    placeholder.innerHTML = '<div class="analysis-completed">✅ Analysis complete!</div>';
                    placeholder.classList.remove('hidden');
                    break;

                case 'failed':
                    status.textContent = 'Failed ✗';
                    status.className = 'camera-status error';
                    placeholder.innerHTML = '<div class="analysis-failed">❌ Analysis failed</div>';
                    placeholder.classList.remove('hidden');
                    break;
            }
        }
    },

    getStepDisplayName(step, status) {
        if (status) {
            return status;
        }

        const stepNames = {
            1: 'Preparing image...',
            2: 'Waiting for LLM...',
            3: 'Processing response...'
        };
        return stepNames[step] || 'Processing...';
    },

    // Removed deprecated showAIAnalysisProgress method - replaced by showProgressModal

    displayAnalysisResults(analysisResults) {
        console.log('🔍 Displaying AI analysis results:', analysisResults);

        // Filter successful results for display
        const successfulResults = analysisResults.filter(r => r.success && r.analysis);
        const failedResults = analysisResults.filter(r => !r.success);

        console.log(`📊 Analysis complete: ${successfulResults.length} successful, ${failedResults.length} failed`);

        if (successfulResults.length === 0 && failedResults.length > 0) {
            this.showError('All camera analyses failed. Check network connectivity and try again.');
            this.isAnalyzingSnapshots = false;
            this.analysisProgress = null;
            return;
        }

        // Transform the modal to show all results (successful and failed)
        // Note: We do NOT call updateFinalCameraStates() here because the polling
        // has already been updating camera states in real-time via updateProgressDisplay()
        this.showChecklistResults(analysisResults);

        this.isAnalyzingSnapshots = false;
        this.analysisProgress = null;
    },

    updateFinalCameraStates(analysisResults) {
        // Update camera states based on final analysis results
        // This ensures ALL cameras have their final state set before displaying results
        analysisResults.forEach(result => {
            if (this.analysisProgress && this.analysisProgress.cameraStates) {
                const status = result.success ? 'completed' : 'failed';
                const stepName = result.success ? 'Analysis complete ✓' : `Failed: ${result.error}`;

                // Force update camera state to final status
                this.analysisProgress.cameraStates[result.cameraId] = {
                    status: status,
                    step: result.success ? 3 : 0,
                    stepName: stepName,
                    elapsed: this.analysisProgress.cameraStates[result.cameraId]?.elapsed || 0
                };

                console.log(`🔄 Updated final state for camera ${result.cameraId}: ${status}`);
            }
        });

        // Update visual feedback for final states
        // This will update all camera visual elements with their completed/failed states
        if (this.analysisProgress) {
            console.log('🔄 Updating camera visual feedback with final states');
            this.updateCameraVisualFeedback({ completed: true });
        }
    },

    showChecklistResults(analysisResults) {
        // Update modal title and progress text
        const modalTitle = document.getElementById('snapshot-modal-title');
        const progressText = document.getElementById('snapshot-progress-text');
        const progressBar = document.getElementById('snapshot-progress-bar');

        const successfulResults = analysisResults.filter(r => r.success && r.analysis);
        const failedResults = analysisResults.filter(r => !r.success);

        if (modalTitle) modalTitle.textContent = '🤖 AI Analysis Complete';
        if (progressText) {
            const successCount = successfulResults.length;
            const totalCount = analysisResults.length;
            progressText.textContent = `Analysis complete: ${successCount}/${totalCount} cameras analyzed successfully`;
        }
        if (progressBar) progressBar.style.width = '100%';

        // IMPORTANT: Only update cameras that have completed analysis results
        // Do NOT override cameras that are still processing
        for (let cameraId = 1; cameraId <= 4; cameraId++) {
            const slot = document.getElementById(`camera-slot-${cameraId}`);
            const status = document.getElementById(`camera-status-${cameraId}`);
            const image = document.getElementById(`camera-image-${cameraId}`);
            const placeholder = document.getElementById(`camera-placeholder-${cameraId}`);

            // Find analysis result for this camera
            const cameraResult = analysisResults.find(r => r.cameraId === cameraId);

            if (cameraResult) {
                // Always show camera slot if there's a result
                if (slot) slot.style.display = '';

                // Check current camera state to avoid overriding processing states
                const currentState = this.analysisProgress?.cameraStates?.[cameraId];

                console.log(`🔍 Camera ${cameraId} current state:`, currentState);

                // Only update if the camera has reached completed/failed state
                // Do NOT override if camera is still in 'waiting' or 'processing' state
                if (!currentState || currentState.status === 'completed' || currentState.status === 'failed') {
                    console.log(`✅ Updating camera ${cameraId} with final results (state: ${currentState?.status || 'none'})`);
                    if (cameraResult.success && cameraResult.analysis) {
                        // Successful analysis - update with final results
                        if (status) {
                            status.textContent = 'ANALYZED ✓';
                            status.className = 'camera-status success';
                        }

                        // Show the snapshot image
                        if (image) {
                            image.classList.remove('hidden');
                            console.log(`✅ Made image visible for camera ${cameraId}:`, image.src);
                        }

                        // Show analysis text in placeholder
                        if (placeholder) {
                            const analysisHTML = this.renderAnalysisHTML(cameraResult);
                            console.log(`🔍 Setting analysis HTML for camera ${cameraId}:`, analysisHTML);
                            placeholder.innerHTML = analysisHTML;
                            this.styleAnalysisPlaceholder(placeholder);
                            console.log(`✅ Analysis placeholder styled for camera ${cameraId}`);
                        }
                    } else {
                        // Failed analysis - update with error state
                        if (status) {
                            status.textContent = 'FAILED ✗';
                            status.className = 'camera-status error';
                        }

                        // Show the snapshot image if available
                        if (image && image.src) {
                            image.classList.remove('hidden');
                        }

                        // Show error message in placeholder
                        if (placeholder) {
                            const errorHTML = this.renderErrorHTML(cameraResult);
                            placeholder.innerHTML = errorHTML;
                            this.styleAnalysisPlaceholder(placeholder, true);
                            console.log(`⚠️ Error placeholder styled for camera ${cameraId}`);
                        }
                    }
                } else {
                    // Camera is still processing - do not override current visual state
                    console.log(`⏭️ Skipping camera ${cameraId} update - still in ${currentState.status} state`);
                }
            } else {
                // No result for this camera - hide it
                if (slot) slot.style.display = 'none';
            }
        }

        // Update action buttons
        const buttonContainer = document.getElementById('snapshot-buttons');
        if (buttonContainer) {
            buttonContainer.classList.remove('hidden');
            buttonContainer.innerHTML = `
                <div class="form-actions">
                    <button type="button" onclick="PatrolManagement.closeSnapshotModal()" class="patrol-btn secondary">
                        ✓ Done
                    </button>
                    <button type="button" onclick="PatrolManagement.continueToExecution()" class="patrol-btn primary">
                        ▶️ Execute Patrol
                    </button>
                </div>
            `;
        }

        // Keep modal open to show results
        console.log('✅ Checklist results displayed in modal');
    },

    renderAnalysisHTML(analysisResult) {
        if (!analysisResult.analysis) {
            return '<p style="color: #dc3545;">No analysis available</p>';
        }

        let html = `<div class="analysis-container">
            <h6 style="margin: 0 0 10px 0; color: #333; font-weight: bold;">
                ${analysisResult.camera} Analysis:
            </h6>
            <p style="margin: 0 0 10px 0; color: #333; line-height: 1.6; white-space: pre-wrap;">${analysisResult.analysis}</p>
            <p style="margin: 10px 0 0 0; font-size: 0.8em; color: #6c757d;">
                Generated: ${new Date(analysisResult.timestamp).toLocaleTimeString()}
            </p>
        </div>`;

        return html;
    },

    renderErrorHTML(errorResult) {
        let html = `<div class="error-container">
            <h6 style="margin: 0 0 10px 0; color: #dc3545; font-weight: bold;">
                ${errorResult.camera || `Camera ${errorResult.cameraId}`} - Analysis Failed
            </h6>
            <p style="margin: 0 0 10px 0; color: #dc3545; line-height: 1.6;">
                ${errorResult.error || 'Unknown error occurred'}
            </p>
            <p style="margin: 10px 0 0 0; font-size: 0.8em; color: #6c757d;">
                Failed at: ${new Date(errorResult.timestamp).toLocaleTimeString()}
            </p>
        </div>`;

        return html;
    },

    styleAnalysisPlaceholder(placeholder, isError = false) {
        if (!placeholder) return;

        placeholder.style.position = 'static';
        placeholder.style.transform = 'none';
        placeholder.style.top = 'auto';
        placeholder.style.left = 'auto';
        placeholder.style.textAlign = 'left';
        placeholder.style.padding = '15px';
        placeholder.style.background = isError ? '#f8d7da' : '#f8f9fa';
        placeholder.style.border = isError ? '1px solid #f5c6cb' : '1px solid #e9ecef';
        placeholder.style.borderRadius = '8px';
        placeholder.style.maxHeight = '300px';
        placeholder.style.overflowY = 'auto';
        placeholder.style.marginTop = '10px';
        placeholder.style.display = 'block';
        placeholder.classList.remove('hidden');
    },

    // Removed unused renderChecklistHTML method - analysis results use renderAnalysisHTML

    continueToExecution() {
        // For Phase 2.3, just close modal and show success
        this.closeSnapshotModal();
        this.showSuccess('🎉 AI checklist generation completed! Patrol ready for execution.');
        // In future phases, this will trigger actual patrol execution
    },

    retrySnapshotCapture() {
        if (this.captureProgress && this.captureProgress.patrolId) {
            // Reset UI and retry
            this.initializeCameraSlots();
            this.captureSnapshotsFromAllCameras(this.captureProgress.patrolId);
        }
    },

    // Utility methods
    getStatusDisplayName(status) {
        const statusMap = {
            'draft': 'Draft',
            'capturing': 'Capturing...',
            'ready': 'Ready',
            'partial': 'Partial Capture',
            'failed': 'Capture Failed',
            'analyzing': 'AI Analyzing...',
            'analyzed': 'AI Analyzed',
            'executed': 'Executed'
        };
        return statusMap[status] || status;
    },

    escapeHtml(text) {
        if (!text) return '';
        const entityMap = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;',
            '/': '&#x2F;'
        };
        return String(text).replace(/[&<>"'\/]/g, (s) => entityMap[s]);
    },

    formatDate(dateString) {
        if (!dateString) return '';
        try {
            const date = new Date(dateString);
            return date.toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        } catch (error) {
            return 'Invalid Date';
        }
    },

    showSuccess(message) {
        this.showNotification(message, 'success');
    },

    showError(message) {
        this.showNotification(message, 'error');
    },

    showNotification(message, type = 'info') {
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.innerHTML = `
            <span class="notification-message">${this.escapeHtml(message)}</span>
            <button class="notification-close">&times;</button>
        `;

        // Add to page
        document.body.appendChild(notification);

        // Handle close button with proper cleanup
        const closeBtn = notification.querySelector('.notification-close');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                if (notification._autoRemoveTimer) {
                    clearTimeout(notification._autoRemoveTimer);
                }
                notification.style.opacity = '0';
                notification.style.transform = 'translateX(100%)';
                setTimeout(() => notification.remove(), 300);
            });
        }

        // Auto remove with smooth animation
        const autoRemoveTimer = setTimeout(() => {
            if (notification.parentNode) {
                notification.style.opacity = '0';
                notification.style.transform = 'translateX(100%)';
                setTimeout(() => notification.remove(), 300);
            }
        }, this.NOTIFICATION_TIMEOUT);

        // Store timer for potential cleanup
        notification._autoRemoveTimer = autoRemoveTimer;

        console.log(`${type.toUpperCase()}: ${message}`);
    }
};

// Make it available globally
window.PatrolManagement = PatrolManagement;