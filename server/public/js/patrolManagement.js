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
    analysisPollingInterval: null,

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
        this.initChecklistManagement();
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
        // Initialize all camera slots to "Waiting..." state
        for (let i = 1; i <= 4; i++) {
            this.updateSingleCameraUI(i, 0, 'Waiting for analysis...');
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

        // Clean up polling interval if active
        if (this.analysisPollingInterval) {
            clearInterval(this.analysisPollingInterval);
            this.analysisPollingInterval = null;
        }

        // Reset state
        this.isCapturingSnapshots = false;
        this.captureProgress = null;
        this.isAnalyzingSnapshots = false;
    },

    async continueToAnalysis() {
        const continueBtn = document.getElementById('continue-to-analysis');
        const patrolId = continueBtn ? continueBtn.dataset.patrolId : null;

        if (!patrolId) {
            this.showError('No patrol selected for analysis');
            return;
        }

        try {
            // Update modal title
            const modalTitle = document.getElementById('snapshot-modal-title');
            if (modalTitle) modalTitle.textContent = '🤖 AI Analysis in Progress';

            // Hide buttons
            const buttonContainer = document.getElementById('snapshot-buttons');
            if (buttonContainer) buttonContainer.classList.add('hidden');

            // Reset all cameras to waiting
            for (let i = 1; i <= 4; i++) {
                const status = document.getElementById(`camera-status-${i}`);
                const placeholder = document.getElementById(`camera-placeholder-${i}`);

                if (status) {
                    status.textContent = 'WAITING...';
                    status.className = 'camera-status waiting';
                }

                if (placeholder) {
                    placeholder.innerHTML = '<div style="text-align: center; padding: 20px; color: #6c757d;">⏳ Waiting...</div>';
                    placeholder.classList.remove('hidden');
                }
            }

            // Start SSE connection
            const response = await fetch(`/api/patrols/${patrolId}/analyze-snapshots`, {
                method: 'POST',
                headers: {
                    'Accept': 'text/event-stream'
                }
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            // Read SSE stream
            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';

            while (true) {
                const { done, value } = await reader.read();

                if (done) {
                    console.log('✅ SSE stream ended');
                    break;
                }

                // Decode chunk
                buffer += decoder.decode(value, { stream: true });

                // Split by \n\n to get complete messages
                const lines = buffer.split('\n\n');
                buffer = lines.pop();

                for (const line of lines) {
                    if (line.startsWith('data: ')) {
                        const jsonData = line.substring(6);

                        try {
                            const data = JSON.parse(jsonData);

                            if (data.completed) {
                                // Analysis complete
                                console.log('🎉 Analysis completed:', data.summary);
                                if (modalTitle) modalTitle.textContent = '🤖 AI Analysis Complete';

                                // Show completion buttons
                                if (buttonContainer) {
                                    buttonContainer.classList.remove('hidden');
                                    buttonContainer.innerHTML = `
                                        <div class="form-actions">
                                            <button type="button" onclick="PatrolManagement.closeSnapshotModal()" class="patrol-btn primary">
                                                ✓ Done
                                            </button>
                                        </div>
                                    `;
                                }

                                // Refresh table
                                await this.loadPatrols();
                            } else {
                                // Camera result received
                                console.log(`📸 Camera ${data.cameraId} result received`);
                                this.displayCameraResult(data);
                            }
                        } catch (parseError) {
                            console.warn('Failed to parse SSE data:', jsonData, parseError);
                        }
                    }
                }
            }

        } catch (error) {
            console.error('❌ Error during AI analysis:', error);
            this.showError('AI analysis failed: ' + error.message);
        }
    },

    displayCameraResult(result) {
        const cameraId = result.cameraId;
        const status = document.getElementById(`camera-status-${cameraId}`);
        const image = document.getElementById(`camera-image-${cameraId}`);
        const placeholder = document.getElementById(`camera-placeholder-${cameraId}`);

        if (result.success && result.analysis) {
            // Success
            if (status) {
                status.textContent = 'COMPLETE ✓';
                status.className = 'camera-status success';
            }

            if (image) {
                image.classList.remove('hidden');
                image.style.display = 'block';
                image.style.width = '100%';
                image.style.height = 'auto';
                image.style.objectFit = 'contain';
                image.style.marginBottom = '12px';
            }

            if (placeholder) {
                // Remove any absolute positioning from placeholder
                placeholder.style.position = 'static';
                placeholder.style.transform = 'none';
                placeholder.style.top = 'auto';
                placeholder.style.left = 'auto';

                // Build checklist HTML if checklist exists
                let checklistHTML = '';
                if (result.checklist && Array.isArray(result.checklist) && result.checklist.length > 0) {
                    checklistHTML = `
                        <div class="checklist-container" data-camera-id="${cameraId}">
                            <div class="checklist-header">
                                <h6 class="checklist-title">
                                    <span>✓</span> Security Checklist
                                    <span class="checklist-badge">${result.checklist.length}</span>
                                </h6>
                                <div class="checklist-actions">
                                    <button class="checklist-action-btn" onclick="PatrolManagement.addChecklistItem(${cameraId})">
                                        <span>+</span> Add Item
                                    </button>
                                </div>
                            </div>
                            <div class="checklist-items" id="checklist-items-${cameraId}">
                                ${result.checklist.map((item, index) => `
                                    <div class="checklist-item" data-item-id="${item.id || index}" draggable="true">
                                        <div class="checklist-item-content">
                                            <input type="checkbox" class="checklist-checkbox" id="checklist-${cameraId}-${item.id || index}">
                                            <div class="checklist-text">
                                                <p class="checklist-item-title">${this.escapeHtml(item.item)}</p>
                                                <div class="checklist-item-meta">
                                                    <span class="checklist-category">${this.escapeHtml(item.category || 'general')}</span>
                                                    <span class="checklist-priority ${item.priority || 'medium'}">${item.priority || 'medium'}</span>
                                                </div>
                                            </div>
                                            <div class="checklist-item-actions">
                                                <button class="checklist-item-btn edit" onclick="PatrolManagement.editChecklistItem(${cameraId}, ${item.id || index})" title="Edit">
                                                    ✏️
                                                </button>
                                                <button class="checklist-item-btn delete" onclick="PatrolManagement.deleteChecklistItem(${cameraId}, ${item.id || index})" title="Delete">
                                                    🗑️
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    `;
                }

                placeholder.innerHTML = `
                    <div style="border-top: 1px solid #e5e7eb; padding-top: 12px; margin-top: 12px;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                            <h6 style="margin: 0; color: #6b7280; font-size: 14px; font-weight: 600;">AI Analysis Results</h6>
                            <span style="color: #9ca3af; font-size: 12px;">▼</span>
                        </div>
                        <div style="
                            max-height: 200px;
                            overflow-y: auto;
                            padding: 16px;
                            background: #f8f9fa;
                            border: 1px solid #e5e7eb;
                            border-radius: 8px;
                            line-height: 1.6;
                            color: #111827;
                            font-size: 13px;
                        ">
                            <div style="white-space: pre-wrap;">${result.analysis}</div>
                        </div>
                        ${checklistHTML}
                    </div>
                `;
                placeholder.classList.remove('hidden');
                placeholder.style.display = 'block';
            }
        } else {
            // Failed
            if (status) {
                status.textContent = 'FAILED ✗';
                status.className = 'camera-status error';
            }

            if (image && image.src) {
                image.classList.remove('hidden');
                image.style.display = 'block';
                image.style.marginBottom = '12px';
            }

            if (placeholder) {
                placeholder.innerHTML = `
                    <div style="padding: 16px; background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; margin-top: 12px;">
                        <p style="margin: 0; color: #dc2626; font-size: 14px;">${result.error || 'Analysis failed'}</p>
                    </div>
                `;
                placeholder.classList.remove('hidden');
            }
        }
    },

    async startAIAnalysis(patrolId) {
        try {
            console.log('🔍 Starting AI analysis for patrol:', patrolId);
            this.isAnalyzingSnapshots = true;

            // Clear all cameras - start fresh
            this.resetCamerasForAnalysis();

            // Call backend API to get analysis results
            console.log('📡 Sending request to:', `/api/patrols/${patrolId}/analyze-snapshots`);
            const response = await fetch(`/api/patrols/${patrolId}/analyze-snapshots`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            console.log('📡 Response status:', response.status, response.statusText);
            console.log('📡 Response headers:', [...response.headers.entries()]);

            if (!response.ok) {
                const errorText = await response.text();
                console.error('❌ Response error:', errorText);
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const rawText = await response.text();
            console.log('📡 Raw response text:', rawText);

            const data = JSON.parse(rawText);
            console.log('🔍 FULL RESPONSE:', data);

            if (data.success) {
                console.log('✅ Analysis completed:', data.summary);
                console.log('📦 Results:', data.results);

                // Display results one by one
                if (Array.isArray(data.results)) {
                    await this.displayResultsSequentially(data.results);
                } else {
                    console.error('❌ Results is not an array!', data.results);
                    throw new Error('Invalid results format');
                }

                // Update modal title
                const modalTitle = document.getElementById('snapshot-modal-title');
                if (modalTitle) modalTitle.textContent = '🤖 AI Analysis Complete';

                // Show completion buttons
                this.showCompletionButtons();

                // Refresh patrols table
                await this.loadPatrols();

                this.isAnalyzingSnapshots = false;

            } else {
                throw new Error(data.error || 'Analysis failed');
            }

        } catch (error) {
            console.error('❌ Error during AI analysis:', error);
            this.showError('AI analysis failed: ' + error.message);
            this.isAnalyzingSnapshots = false;
        }
    },

    resetCamerasForAnalysis() {
        // Reset all cameras to waiting state
        for (let i = 1; i <= 4; i++) {
            const status = document.getElementById(`camera-status-${i}`);
            const placeholder = document.getElementById(`camera-placeholder-${i}`);

            if (status) {
                status.textContent = 'WAITING...';
                status.className = 'camera-status waiting';
            }

            if (placeholder) {
                placeholder.innerHTML = '<div style="text-align: center; padding: 20px; color: #6c757d;">⏳ Waiting...</div>';
                placeholder.classList.remove('hidden');
            }
        }
    },

    async displayResultsSequentially(results) {
        // Display each camera result one by one with delay
        for (const result of results) {
            const cameraId = result.cameraId;

            // Show "Analyzing..." state
            this.showAnalyzingState(cameraId);
            await this.delay(800);

            // Show final result
            this.showFinalResult(result);
            await this.delay(600);
        }
    },

    showAnalyzingState(cameraId) {
        const status = document.getElementById(`camera-status-${cameraId}`);
        const placeholder = document.getElementById(`camera-placeholder-${cameraId}`);

        if (status) {
            status.textContent = 'ANALYZING...';
            status.className = 'camera-status processing';
        }

        if (placeholder) {
            placeholder.innerHTML = '<div style="text-align: center; padding: 20px; color: #007bff;">🔄 Analyzing...</div>';
        }
    },

    showFinalResult(result) {
        const cameraId = result.cameraId;
        const status = document.getElementById(`camera-status-${cameraId}`);
        const image = document.getElementById(`camera-image-${cameraId}`);
        const placeholder = document.getElementById(`camera-placeholder-${cameraId}`);

        if (result.success && result.analysis) {
            // Success
            if (status) {
                status.textContent = 'COMPLETE ✓';
                status.className = 'camera-status success';
            }

            if (image) {
                image.classList.remove('hidden');
            }

            if (placeholder) {
                placeholder.innerHTML = `
                    <div style="padding: 15px; background: #f8f9fa; border: 1px solid #e9ecef; border-radius: 8px; margin-top: 10px;">
                        <h6 style="margin: 0 0 10px 0; color: #333; font-weight: bold;">Analysis:</h6>
                        <p style="margin: 0; color: #333; line-height: 1.6; white-space: pre-wrap;">${result.analysis}</p>
                    </div>
                `;
            }

            console.log(`✅ Camera ${cameraId}: Complete`);
        } else {
            // Failed
            if (status) {
                status.textContent = 'FAILED ✗';
                status.className = 'camera-status error';
            }

            if (placeholder) {
                placeholder.innerHTML = `
                    <div style="padding: 15px; background: #f8d7da; border: 1px solid #f5c6cb; border-radius: 8px; margin-top: 10px;">
                        <p style="margin: 0; color: #dc3545;">${result.error || 'Analysis failed'}</p>
                    </div>
                `;
            }

            console.log(`❌ Camera ${cameraId}: Failed`);
        }
    },

    showCompletionButtons() {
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
    },

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    },

    updateSingleCameraUI(cameraId, step, statusText) {
        // Direct UI update - no state checks, no guards
        const slot = document.getElementById(`camera-slot-${cameraId}`);
        const name = document.getElementById(`camera-name-${cameraId}`);
        const status = document.getElementById(`camera-status-${cameraId}`);
        const image = document.getElementById(`camera-image-${cameraId}`);
        const placeholder = document.getElementById(`camera-placeholder-${cameraId}`);

        // Ensure camera slot is visible
        if (slot) slot.style.display = '';

        // Update camera name
        if (name) name.textContent = `Camera ${cameraId} - ${this.CAMERA_NAMES[cameraId-1]}`;

        // Keep captured images visible during analysis
        if (image && image.src) {
            image.classList.remove('hidden');
        }

        // Update status and placeholder based on step
        if (step === 0) {
            // Waiting state
            if (status) {
                status.textContent = 'WAITING...';
                status.className = 'camera-status waiting';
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
        } else if (step >= 1 && step <= 3) {
            // Processing state (steps 1-3)
            if (status) {
                status.textContent = `PROCESSING (${step}/3)`;
                status.className = 'camera-status processing';
            }
            if (placeholder) {
                placeholder.innerHTML = `
                    <div class="analysis-processing">
                        <div class="processing-spinner">🔄</div>
                        <div class="processing-step">${statusText}</div>
                        <div class="processing-progress">Step ${step}/3</div>
                    </div>
                `;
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
        } else if (step === 4) {
            // Completed state
            if (status) {
                status.textContent = 'ANALYZED ✓';
                status.className = 'camera-status success';
            }
            if (placeholder) {
                placeholder.innerHTML = '<div class="analysis-completed">✅ Analysis complete!</div>';
                placeholder.style.position = 'static';
                placeholder.style.transform = 'none';
                placeholder.style.textAlign = 'center';
                placeholder.style.padding = '20px';
                placeholder.style.background = '#d4edda';
                placeholder.style.border = '1px solid #c3e6cb';
                placeholder.style.borderRadius = '8px';
                placeholder.style.marginTop = '10px';
                placeholder.classList.remove('hidden');
            }
        }

        console.log(`📹 Camera ${cameraId} UI updated: step=${step}, status="${statusText}"`);
    },

    updateProgressDisplay(progress) {
        // Simple, direct progress updates - just update the UI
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

        // Update current camera UI directly
        if (progress.currentCamera >= 1 && progress.currentCamera <= 4 && progress.currentStep >= 1) {
            this.updateSingleCameraUI(progress.currentCamera, progress.currentStep, progress.status);
        }

        console.log(`📊 Progress update: Camera ${progress.currentCamera}, Step ${progress.currentStep}/${progress.totalSteps}, ${progress.elapsedTime}s elapsed`);
    },


    async displayAnalysisResults(analysisResults) {
        console.log('🔍 Displaying AI analysis results:', analysisResults);

        // Filter successful results for display
        const successfulResults = analysisResults.filter(r => r.success && r.analysis);
        const failedResults = analysisResults.filter(r => !r.success);

        console.log(`📊 Analysis complete: ${successfulResults.length} successful, ${failedResults.length} failed`);

        if (successfulResults.length === 0 && failedResults.length > 0) {
            this.showError('All camera analyses failed. Check network connectivity and try again.');
            this.isAnalyzingSnapshots = false;
            return;
        }

        // Update modal title and progress
        const modalTitle = document.getElementById('snapshot-modal-title');
        const progressText = document.getElementById('snapshot-progress-text');
        const progressBar = document.getElementById('snapshot-progress-bar');

        if (modalTitle) modalTitle.textContent = '🤖 AI Analysis Complete';
        if (progressText) {
            progressText.textContent = `Analysis complete: ${successfulResults.length}/${analysisResults.length} cameras analyzed successfully`;
        }
        if (progressBar) progressBar.style.width = '100%';

        // Display each camera result sequentially: "Analyzing..." → "Complete ✓"
        for (let i = 0; i < analysisResults.length; i++) {
            const result = analysisResults[i];
            const cameraId = result.cameraId;
            const slot = document.getElementById(`camera-slot-${cameraId}`);
            const name = document.getElementById(`camera-name-${cameraId}`);
            const status = document.getElementById(`camera-status-${cameraId}`);
            const image = document.getElementById(`camera-image-${cameraId}`);
            const placeholder = document.getElementById(`camera-placeholder-${cameraId}`);

            // Ensure camera slot is visible
            if (slot) slot.style.display = '';
            if (name) name.textContent = `Camera ${cameraId} - ${this.CAMERA_NAMES[cameraId-1]}`;

            // Step 1: Show "Analyzing..." state
            if (status) {
                status.textContent = 'ANALYZING...';
                status.className = 'camera-status processing';
            }
            if (placeholder) {
                placeholder.innerHTML = '<div class="analysis-processing">🔄 Analyzing...</div>';
                placeholder.style.textAlign = 'center';
                placeholder.style.padding = '20px';
                placeholder.classList.remove('hidden');
            }

            console.log(`🔄 Camera ${cameraId}: Analyzing...`);

            // Wait 1 second to show analyzing state
            await new Promise(resolve => setTimeout(resolve, 1000));

            // Step 2: Show completion state with results
            if (result.success && result.analysis) {
                // Successful analysis
                if (status) {
                    status.textContent = 'COMPLETE ✓';
                    status.className = 'camera-status success';
                }

                // Show the snapshot image
                if (image) {
                    image.classList.remove('hidden');
                }

                // Show analysis text in placeholder
                if (placeholder) {
                    const analysisHTML = this.renderAnalysisHTML(result);
                    placeholder.innerHTML = analysisHTML;
                    this.styleAnalysisPlaceholder(placeholder);
                }

                console.log(`✅ Camera ${cameraId}: Complete`);
            } else {
                // Failed analysis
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
                    const errorHTML = this.renderErrorHTML(result);
                    placeholder.innerHTML = errorHTML;
                    this.styleAnalysisPlaceholder(placeholder, true);
                }

                console.log(`❌ Camera ${cameraId}: Failed`);
            }

            // Small delay before moving to next camera
            if (i < analysisResults.length - 1) {
                await new Promise(resolve => setTimeout(resolve, 500));
            }
        }

        // Show completion buttons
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

        this.isAnalyzingSnapshots = false;
        console.log('✅ All analysis results displayed sequentially');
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
    },

    // ========================================
    // PHASE 2.4: CHECKLIST MANAGEMENT METHODS
    // ========================================

    /**
     * Initialize checklist management event listeners
     */
    initChecklistManagement() {
        // Checkbox change handlers
        document.addEventListener('change', (e) => {
            if (e.target.classList.contains('checklist-checkbox')) {
                const item = e.target.closest('.checklist-item');
                if (item) {
                    if (e.target.checked) {
                        item.classList.add('checked');
                    } else {
                        item.classList.remove('checked');
                    }
                }
            }
        });

        // Drag and drop handlers
        document.addEventListener('dragstart', (e) => {
            if (e.target.classList.contains('checklist-item')) {
                e.target.classList.add('dragging');
                e.dataTransfer.effectAllowed = 'move';
            }
        });

        document.addEventListener('dragend', (e) => {
            if (e.target.classList.contains('checklist-item')) {
                e.target.classList.remove('dragging');
            }
        });

        document.addEventListener('dragover', (e) => {
            e.preventDefault();
            const container = e.target.closest('.checklist-items');
            if (container) {
                const draggingItem = document.querySelector('.checklist-item.dragging');
                const afterElement = this.getDragAfterElement(container, e.clientY);
                if (afterElement == null) {
                    container.appendChild(draggingItem);
                } else {
                    container.insertBefore(draggingItem, afterElement);
                }
            }
        });
    },

    /**
     * Get element to insert dragged item after
     */
    getDragAfterElement(container, y) {
        const draggableElements = [...container.querySelectorAll('.checklist-item:not(.dragging)')];

        return draggableElements.reduce((closest, child) => {
            const box = child.getBoundingClientRect();
            const offset = y - box.top - box.height / 2;

            if (offset < 0 && offset > closest.offset) {
                return { offset: offset, element: child };
            } else {
                return closest;
            }
        }, { offset: Number.NEGATIVE_INFINITY }).element;
    },

    /**
     * Add new checklist item
     */
    addChecklistItem(cameraId) {
        const itemText = prompt('Enter new checklist item:');
        if (!itemText || !itemText.trim()) return;

        const container = document.getElementById(`checklist-items-${cameraId}`);
        if (!container) return;

        const existingItems = container.querySelectorAll('.checklist-item');
        const newId = existingItems.length;

        const newItemHTML = `
            <div class="checklist-item" data-item-id="${newId}" draggable="true">
                <div class="checklist-item-content">
                    <input type="checkbox" class="checklist-checkbox" id="checklist-${cameraId}-${newId}">
                    <div class="checklist-text">
                        <p class="checklist-item-title">${this.escapeHtml(itemText)}</p>
                        <div class="checklist-item-meta">
                            <span class="checklist-category">custom</span>
                            <span class="checklist-priority medium">medium</span>
                        </div>
                    </div>
                    <div class="checklist-item-actions">
                        <button class="checklist-item-btn edit" onclick="PatrolManagement.editChecklistItem(${cameraId}, ${newId})" title="Edit">
                            ✏️
                        </button>
                        <button class="checklist-item-btn delete" onclick="PatrolManagement.deleteChecklistItem(${cameraId}, ${newId})" title="Delete">
                            🗑️
                        </button>
                    </div>
                </div>
            </div>
        `;

        container.insertAdjacentHTML('beforeend', newItemHTML);

        // Update badge count
        const checklistContainer = container.closest('.checklist-container');
        const badge = checklistContainer.querySelector('.checklist-badge');
        if (badge) {
            badge.textContent = container.querySelectorAll('.checklist-item').length;
        }
    },

    /**
     * Edit checklist item
     */
    editChecklistItem(cameraId, itemId) {
        const container = document.getElementById(`checklist-items-${cameraId}`);
        if (!container) return;

        const item = container.querySelector(`[data-item-id="${itemId}"]`);
        if (!item) return;

        const titleElement = item.querySelector('.checklist-item-title');
        const currentText = titleElement.textContent;

        const newText = prompt('Edit checklist item:', currentText);
        if (newText && newText.trim() && newText !== currentText) {
            titleElement.textContent = newText.trim();
        }
    },

    /**
     * Delete checklist item
     */
    deleteChecklistItem(cameraId, itemId) {
        if (!confirm('Delete this checklist item?')) return;

        const container = document.getElementById(`checklist-items-${cameraId}`);
        if (!container) return;

        const item = container.querySelector(`[data-item-id="${itemId}"]`);
        if (!item) return;

        item.remove();

        // Update badge count
        const checklistContainer = container.closest('.checklist-container');
        const badge = checklistContainer.querySelector('.checklist-badge');
        if (badge) {
            badge.textContent = container.querySelectorAll('.checklist-item').length;
        }
    }
};

// Make it available globally
window.PatrolManagement = PatrolManagement;