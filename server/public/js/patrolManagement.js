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
    currentPatrolId: null,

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
        // First, ensure snapshot modal is hidden
        this.closeSnapshotModal();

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

        // Check if patrol has analysis results - if so, show enhanced view
        if (patrol.analysisResults && patrol.analysisResults.length > 0) {
            this.showEnhancedEditView(patrol);
        } else if (patrol.status === 'captured' && patrol.snapshots && patrol.snapshots.length > 0) {
            // For captured patrols (with snapshots but no analysis), show snapshots with continue to analysis button
            this.continuePatrolAnalysis(patrolId);
        } else {
            // Show basic edit form for draft patrols without snapshots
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
        }
    },

    showEnhancedEditView(patrol) {
        const modal = document.getElementById('snapshot-modal');
        if (!modal) {
            console.error('❌ Enhanced view: Modal not found');
            return;
        }

        // Store current patrol ID
        this.currentEditId = patrol.id;

        // Build the complete modal content using the same structure as snapshot capture
        const modalContentDiv = modal.querySelector('.modal-content.snapshot-content');
        if (!modalContentDiv) {
            console.error('❌ Enhanced view: Modal content div not found');
            return;
        }

        // Build patrol info section with editable name
        const patrolInfoHTML = `
            <div class="snapshot-info" style="background: white; padding: 20px 30px; border-bottom: 1px solid #e9ecef;">
                <div style="margin-bottom: 15px;">
                    <label style="display: block; font-weight: 600; color: #2c3e50; margin-bottom: 8px; font-size: 14px;">
                        Patrol Name
                    </label>
                    <div style="display: flex; gap: 10px; align-items: center;">
                        <input type="text" id="edit-patrol-name-input"
                               value="${this.escapeHtml(patrol.name)}"
                               style="flex: 1; padding: 10px 14px; border: 2px solid #e9ecef; border-radius: 6px; font-size: 14px; font-family: inherit;"
                               maxlength="100">
                        <button type="button" onclick="PatrolManagement.updatePatrolName()"
                                class="patrol-btn" style="background: #3498db; color: white; padding: 10px 20px; min-width: auto;">
                            💾 Update Name
                        </button>
                    </div>
                </div>
                <p style="margin: 0; color: #6c757d; font-size: 13px; line-height: 1.6;">
                    <strong style="color: #2c3e50;">Description:</strong> ${this.escapeHtml(patrol.description || 'No description')}<br>
                    <strong style="color: #2c3e50;">Created:</strong> ${this.formatDate(patrol.created)}<br>
                    <strong style="color: #2c3e50;">Status:</strong> <span class="status-badge ${patrol.status}">${this.getStatusDisplayName(patrol.status)}</span>
                </p>
            </div>
        `;

        // Build camera grid using proper snapshot-cameras structure
        let cameraGridHTML = '<div class="snapshot-cameras">';

        for (let i = 1; i <= 4; i++) {
            const snapshot = patrol.snapshots?.find(s => s.cameraId === i);
            const analysisResult = patrol.analysisResults?.find(r => r.cameraId === i);
            const cameraChecklist = patrol.checklist?.filter(c => c.cameraId === i) || [];

            cameraGridHTML += `
                <div class="snapshot-camera-slot" id="camera-slot-${i}">
                    <div class="camera-header">
                        <h5>Camera ${i} - ${this.CAMERA_NAMES[i-1]}</h5>
                    </div>
                    <div class="camera-capture-view">
            `;

            // Show snapshot
            if (snapshot && snapshot.success) {
                cameraGridHTML += `
                    <img src="${snapshot.url}"
                         class="captured-image"
                         alt="Camera ${i}"
                         style="display: block; margin-bottom: 12px;">
                `;
            }

            // Show AI Analysis
            if (analysisResult && analysisResult.success) {
                cameraGridHTML += `
                    <div style="margin-bottom: 12px; padding: 0 4px;">
                        <h6 style="margin: 0 0 8px 0; color: #495057; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">
                            AI Analysis
                        </h6>
                        <div style="max-height: 120px; overflow-y: auto; padding: 10px; background: #f8f9fa; border: 1px solid #e5e7eb; border-radius: 6px; font-size: 11px; line-height: 1.5; color: #374151;">
                            ${this.escapeHtml(analysisResult.analysis).replace(/\n/g, '<br>')}
                        </div>
                    </div>
                `;
            }

            // Show checklist items (no scroll, with edit/delete/reorder features)
            cameraGridHTML += `
                <div class="checklist-section" style="margin-top: 16px; padding: 0 4px; border-top: 1px solid #e5e7eb; padding-top: 12px;">
                    <h6 style="margin: 0 0 10px 0; color: #495057; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">
                        Checklist (${cameraChecklist.length})
                    </h6>
                    <div class="checklist-items" data-camera="${i}">
            `;

            cameraChecklist.forEach((item, index) => {
                const itemId = `${i}-${item.id || index + 1}`;

                // Check if this item was verified during execution
                const verificationData = patrol.executionData?.checklistVerification?.find(v => v.id === item.id);
                const isChecked = verificationData?.verified ? 'checked' : '';
                const aiVerifiedBadge = verificationData?.aiVerified ? '<span style="font-size: 10px; color: #10b981; margin-left: 4px;">✓ AI</span>' : '';

                cameraGridHTML += `
                    <div class="checklist-item" draggable="true" data-item-id="${itemId}" data-checklist-id="${item.id}" data-category="${this.escapeHtml(item.category || 'general')}" style="
                        display: flex;
                        align-items: flex-start;
                        gap: 6px;
                        padding: 8px;
                        border-radius: 4px;
                        transition: background 0.2s;
                        margin-bottom: 6px;
                        position: relative;
                    ">
                        <button class="item-action-btn move" style="
                            background: none;
                            border: none;
                            cursor: grab;
                            padding: 0;
                            font-size: 12px;
                            line-height: 1;
                            color: #d1d5db;
                            flex-shrink: 0;
                        " title="Drag to reorder">⋮⋮</button>
                        <input type="checkbox" class="checklist-checkbox" id="check-${itemId}" ${isChecked} style="
                            width: 16px;
                            height: 16px;
                            margin-top: 2px;
                            cursor: pointer;
                            flex-shrink: 0;
                        ">
                        <label for="check-${itemId}" class="checklist-label" style="
                            flex: 1;
                            font-size: 12px;
                            color: #111827;
                            cursor: pointer;
                            line-height: 1.4;
                            min-width: 0;
                            word-wrap: break-word;
                        ">${this.escapeHtml(item.item)}${aiVerifiedBadge}</label>
                        <input type="text" class="edit-input" value="${this.escapeHtml(item.item)}" style="
                            flex: 1;
                            padding: 4px 6px;
                            border: 2px solid #3b82f6;
                            border-radius: 4px;
                            font-size: 12px;
                            outline: none;
                            display: none;
                        ">
                        <span class="item-priority priority-${item.priority}" style="
                            font-size: 10px;
                            font-weight: 600;
                            text-transform: uppercase;
                            padding: 2px 6px;
                            border-radius: 4px;
                            flex-shrink: 0;
                        ">${item.priority}</span>
                        <div class="item-actions" style="
                            display: flex;
                            gap: 2px;
                            opacity: 0;
                            transition: opacity 0.2s;
                        ">
                            <button class="item-action-btn edit" style="
                                background: none;
                                border: none;
                                cursor: pointer;
                                padding: 2px 4px;
                                border-radius: 3px;
                                font-size: 12px;
                                color: #6b7280;
                            " title="Edit item">✏️</button>
                            <button class="item-action-btn delete" style="
                                background: none;
                                border: none;
                                cursor: pointer;
                                padding: 2px 4px;
                                border-radius: 3px;
                                font-size: 12px;
                                color: #6b7280;
                            " title="Delete item">🗑️</button>
                        </div>
                        <div class="edit-actions" style="display: none; gap: 4px;">
                            <button class="save-btn" style="
                                padding: 4px 8px;
                                border: none;
                                border-radius: 4px;
                                font-size: 11px;
                                cursor: pointer;
                                font-weight: 600;
                                background: #10b981;
                                color: white;
                            ">Save</button>
                            <button class="cancel-btn" style="
                                padding: 4px 8px;
                                border: none;
                                border-radius: 4px;
                                font-size: 11px;
                                cursor: pointer;
                                font-weight: 600;
                                background: #e5e7eb;
                                color: #374151;
                            ">Cancel</button>
                        </div>
                    </div>
                `;
            });

            cameraGridHTML += `
                    </div>
                    <button class="add-item-btn" data-camera="${i}" style="
                        width: 100%;
                        padding: 8px;
                        margin-top: 8px;
                        border: 2px dashed #d1d5db;
                        background: none;
                        border-radius: 4px;
                        color: #6b7280;
                        font-size: 12px;
                        cursor: pointer;
                        transition: all 0.2s;
                    ">+ Add New Item</button>
                </div>
            `;

            cameraGridHTML += `</div></div>`;
        }

        cameraGridHTML += '</div>';

        // Assemble complete modal content
        modalContentDiv.innerHTML = `
            <div class="modal-header">
                <h4 id="snapshot-modal-title">📋 Edit Patrol</h4>
                <button id="snapshot-modal-close" class="modal-close">&times;</button>
            </div>
            ${patrolInfoHTML}
            ${cameraGridHTML}
            <div class="snapshot-actions" id="snapshot-buttons">
                <div class="form-actions">
                    <button type="button" onclick="PatrolManagement.saveChecklistChanges()" class="patrol-btn" style="background: #10b981; color: white;">
                        💾 Save Changes
                    </button>
                    <button type="button" onclick="PatrolManagement.closeSnapshotModal()" class="patrol-btn secondary">
                        Close
                    </button>
                </div>
            </div>
        `;

        // Re-attach close button event listener
        const closeBtn = modalContentDiv.querySelector('#snapshot-modal-close');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => this.closeSnapshotModal());
        }

        // Initialize checklist functionality
        this.initializeChecklistInteractions();

        // Show modal
        modal.classList.remove('hidden');
    },

    async saveChecklistChanges() {
        if (!this.currentEditId) {
            this.showError('No patrol selected');
            return;
        }

        try {
            // Collect all checklist items from all cameras
            const consolidatedChecklist = [];
            let checklistIdCounter = 1;

            // Iterate through each camera's checklist
            for (let cameraId = 1; cameraId <= 4; cameraId++) {
                const container = document.querySelector(`.checklist-items[data-camera="${cameraId}"]`);
                if (!container) continue;

                const items = container.querySelectorAll('.checklist-item');
                items.forEach(item => {
                    const label = item.querySelector('.checklist-label');
                    const prioritySpan = item.querySelector('.item-priority');

                    if (label && label.textContent.trim()) {
                        // Extract priority from class name
                        let priority = 'medium';
                        if (prioritySpan) {
                            const priorityClasses = prioritySpan.className.split(' ');
                            const priorityClass = priorityClasses.find(c => c.startsWith('priority-'));
                            if (priorityClass) {
                                priority = priorityClass.replace('priority-', '');
                            }
                        }

                        // Get category from data attribute or infer from content
                        let category = item.dataset.category || 'general';

                        // If no category in data attribute (new items), infer from content
                        if (category === 'general') {
                            const itemText = label.textContent.trim().toLowerCase();
                            if (itemText.includes('door') || itemText.includes('lock') || itemText.includes('entrance')) {
                                category = 'access_control';
                            } else if (itemText.includes('fire') || itemText.includes('extinguisher')) {
                                category = 'fire_safety';
                            } else if (itemText.includes('exit') || itemText.includes('emergency')) {
                                category = 'emergency_exits';
                            } else if (itemText.includes('hazard') || itemText.includes('safety')) {
                                category = 'safety_hazards';
                            } else if (itemText.includes('light')) {
                                category = 'lighting';
                            } else if (itemText.includes('clean') || itemText.includes('clutter')) {
                                category = 'housekeeping';
                            } else if (itemText.includes('maintenance') || itemText.includes('repair')) {
                                category = 'maintenance';
                            }
                        }

                        consolidatedChecklist.push({
                            id: checklistIdCounter++,
                            item: label.textContent.trim(),
                            category: category,
                            priority: priority,
                            cameraId: cameraId,
                            cameraName: this.CAMERA_NAMES[cameraId - 1]
                        });
                    }
                });
            }

            console.log(`💾 Saving ${consolidatedChecklist.length} checklist items for patrol ${this.currentEditId}`);

            // Get current patrol to preserve other fields
            const patrol = this.patrols.find(p => p.id === this.currentEditId);
            if (!patrol) {
                throw new Error('Patrol not found');
            }

            // Send updated checklist to backend
            const response = await fetch(`/api/patrols/${this.currentEditId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    name: patrol.name,
                    description: patrol.description,
                    checklist: consolidatedChecklist
                })
            });

            const data = await response.json();

            if (data.success) {
                console.log('✅ Checklist changes saved successfully');
                this.showSuccess('Checklist changes saved successfully');

                // Update local patrol data
                patrol.checklist = consolidatedChecklist;

                // Refresh table
                await this.loadPatrols();
            } else {
                throw new Error(data.error || 'Failed to save checklist changes');
            }
        } catch (error) {
            console.error('❌ Error saving checklist changes:', error);
            this.showError('Failed to save checklist changes: ' + error.message);
        }
    },

    initializeChecklistInteractions() {
        // Hover effects for checklist items
        document.querySelectorAll('.checklist-item').forEach(item => {
            item.addEventListener('mouseenter', function() {
                this.style.background = '#f9fafb';
                const actions = this.querySelector('.item-actions');
                if (actions) actions.style.opacity = '1';
                const moveBtn = this.querySelector('.move');
                if (moveBtn) moveBtn.style.color = '#9ca3af';
            });

            item.addEventListener('mouseleave', function() {
                if (!this.classList.contains('editing')) {
                    this.style.background = 'transparent';
                    const actions = this.querySelector('.item-actions');
                    if (actions) actions.style.opacity = '0';
                    const moveBtn = this.querySelector('.move');
                    if (moveBtn) moveBtn.style.color = '#d1d5db';
                }
            });
        });

        // Checkbox functionality
        document.addEventListener('change', (e) => {
            if (e.target.classList.contains('checklist-checkbox')) {
                const item = e.target.closest('.checklist-item');
                const label = item.querySelector('.checklist-label');
                if (e.target.checked) {
                    item.classList.add('completed');
                    if (label) {
                        label.style.textDecoration = 'line-through';
                        label.style.color = '#9ca3af';
                    }
                } else {
                    item.classList.remove('completed');
                    if (label) {
                        label.style.textDecoration = 'none';
                        label.style.color = '#111827';
                    }
                }
            }
        });

        // Edit button click
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('edit')) {
                const item = e.target.closest('.checklist-item');
                const label = item.querySelector('.checklist-label');
                const input = item.querySelector('.edit-input');
                const priority = item.querySelector('.item-priority');
                const actions = item.querySelector('.item-actions');
                const editActions = item.querySelector('.edit-actions');

                if (label && input) {
                    input.value = label.textContent.trim();
                    label.style.display = 'none';
                    input.style.display = 'block';
                    if (priority) priority.style.display = 'none';
                    if (actions) actions.style.display = 'none';
                    if (editActions) editActions.style.display = 'flex';
                    item.classList.add('editing');
                    input.focus();
                    input.select();
                }
            }
        });

        // Save edit
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('save-btn')) {
                const item = e.target.closest('.checklist-item');
                const label = item.querySelector('.checklist-label');
                const input = item.querySelector('.edit-input');
                const priority = item.querySelector('.item-priority');
                const actions = item.querySelector('.item-actions');
                const editActions = item.querySelector('.edit-actions');

                if (input.value.trim() && label) {
                    label.textContent = input.value.trim();
                    label.style.display = 'block';
                    input.style.display = 'none';
                    if (priority) priority.style.display = 'block';
                    if (actions) actions.style.display = 'flex';
                    if (editActions) editActions.style.display = 'none';
                    item.classList.remove('editing');
                    item.style.background = 'transparent';

                    // TODO: Save to backend
                    console.log('✏️ Checklist item updated:', input.value);
                }
            }
        });

        // Cancel edit
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('cancel-btn')) {
                const item = e.target.closest('.checklist-item');
                const label = item.querySelector('.checklist-label');
                const input = item.querySelector('.edit-input');
                const priority = item.querySelector('.item-priority');
                const actions = item.querySelector('.item-actions');
                const editActions = item.querySelector('.edit-actions');

                if (label && input) {
                    label.style.display = 'block';
                    input.style.display = 'none';
                    if (priority) priority.style.display = 'block';
                    if (actions) actions.style.display = 'flex';
                    if (editActions) editActions.style.display = 'none';
                    item.classList.remove('editing');
                    item.style.background = 'transparent';
                }
            }
        });

        // Delete button
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('delete')) {
                const item = e.target.closest('.checklist-item');
                const label = item.querySelector('.checklist-label');
                const text = label ? label.textContent.trim() : 'this item';

                if (confirm(`Delete this checklist item?\n\n"${text}"`)) {
                    item.style.transition = 'all 0.3s ease';
                    item.style.opacity = '0';
                    item.style.transform = 'translateX(-10px)';

                    setTimeout(() => {
                        item.remove();
                        console.log('🗑️ Checklist item deleted');
                        // TODO: Update backend
                    }, 300);
                }
            }
        });

        // Add item button
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('add-item-btn')) {
                const cameraId = e.target.dataset.camera;
                const container = e.target.previousElementSibling;
                const itemCount = container.children.length + 1;
                const newId = `${cameraId}-new-${Date.now()}`;

                const newItem = document.createElement('div');
                newItem.className = 'checklist-item editing';
                newItem.draggable = true;
                newItem.dataset.itemId = newId;
                newItem.style.cssText = `
                    display: flex;
                    align-items: flex-start;
                    gap: 6px;
                    padding: 8px;
                    border-radius: 4px;
                    transition: background 0.2s;
                    margin-bottom: 6px;
                    background: #f9fafb;
                `;

                newItem.innerHTML = `
                    <button class="item-action-btn move" style="background: none; border: none; cursor: grab; padding: 0; font-size: 12px; color: #d1d5db; flex-shrink: 0;">⋮⋮</button>
                    <input type="checkbox" class="checklist-checkbox" style="width: 16px; height: 16px; margin-top: 2px; cursor: pointer; flex-shrink: 0;">
                    <label class="checklist-label" style="flex: 1; font-size: 12px; color: #111827; display: none;"></label>
                    <input type="text" class="edit-input" placeholder="Enter checklist item..." style="flex: 1; padding: 4px 6px; border: 2px solid #3b82f6; border-radius: 4px; font-size: 12px; display: block;">
                    <span class="item-priority priority-medium" style="font-size: 10px; font-weight: 600; text-transform: uppercase; padding: 2px 6px; border-radius: 4px; display: none;">MED</span>
                    <div class="item-actions" style="display: none; gap: 2px; opacity: 0;"></div>
                    <div class="edit-actions" style="display: flex; gap: 4px;">
                        <button class="save-btn" style="padding: 4px 8px; border: none; border-radius: 4px; font-size: 11px; cursor: pointer; font-weight: 600; background: #10b981; color: white;">Save</button>
                        <button class="cancel-btn" style="padding: 4px 8px; border: none; border-radius: 4px; font-size: 11px; cursor: pointer; font-weight: 600; background: #e5e7eb; color: #374151;">Cancel</button>
                    </div>
                `;

                container.appendChild(newItem);
                const input = newItem.querySelector('.edit-input');
                if (input) {
                    input.focus();
                }

                console.log('➕ New checklist item added');
            }
        });

        // Drag and drop functionality
        this.initializeDragAndDrop();
    },

    initializeDragAndDrop() {
        let draggedItem = null;

        const setupDragHandlers = (item) => {
            item.addEventListener('dragstart', function(e) {
                draggedItem = this;
                this.classList.add('dragging');
                this.style.opacity = '0.5';
                e.dataTransfer.effectAllowed = 'move';
            });

            item.addEventListener('dragend', function() {
                this.classList.remove('dragging');
                this.style.opacity = '1';
                draggedItem = null;
            });

            item.addEventListener('dragover', function(e) {
                e.preventDefault();
                if (!draggedItem || draggedItem === this) return;

                const container = this.parentElement;
                const afterElement = getDragAfterElement(container, e.clientY);

                if (afterElement == null) {
                    container.appendChild(draggedItem);
                } else {
                    container.insertBefore(draggedItem, afterElement);
                }
            });
        };

        const getDragAfterElement = (container, y) => {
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
        };

        // Initialize all checklist items
        document.querySelectorAll('.checklist-item').forEach(item => {
            setupDragHandlers(item);
        });
    },

    async updatePatrolName() {
        const nameInput = document.getElementById('edit-patrol-name-input');
        if (!nameInput || !this.currentEditId) {
            this.showError('Unable to update patrol name');
            return;
        }

        const newName = nameInput.value.trim();
        if (!newName) {
            this.showError('Patrol name cannot be empty');
            nameInput.focus();
            return;
        }

        try {
            console.log(`📝 Updating patrol name to: "${newName}"`);

            const response = await fetch(`/api/patrols/${this.currentEditId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ name: newName })
            });

            const data = await response.json();

            if (data.success) {
                console.log('✅ Patrol name updated successfully');
                this.showSuccess('Patrol name updated successfully');

                // Update the patrol in local array
                const patrol = this.patrols.find(p => p.id === this.currentEditId);
                if (patrol) {
                    patrol.name = newName;
                }

                // Refresh the table
                await this.loadPatrols();
            } else {
                throw new Error(data.error || 'Failed to update patrol name');
            }
        } catch (error) {
            console.error('❌ Error updating patrol name:', error);
            this.showError('Failed to update patrol name: ' + error.message);
        }
    },

    async executePatrol(patrolId) {
        const patrol = this.patrols.find(p => p.id === patrolId);
        if (!patrol) return;

        // Validate patrol status
        if (patrol.status !== 'ready') {
            this.showError('Patrol must have status "ready" to execute. Current status: ' + patrol.status);
            return;
        }

        // Validate checklist exists
        if (!patrol.checklist || patrol.checklist.length === 0) {
            this.showError('Patrol must have checklist items before execution');
            return;
        }

        console.log('▶️ Starting patrol execution:', patrolId);

        // Show execution modal
        this.showExecutionModal(patrol);
    },

    showExecutionModal(patrol) {
        const modal = document.getElementById('snapshot-modal');
        if (!modal) {
            console.error('❌ Execution modal not found');
            return;
        }

        // Store current patrol for execution
        this.currentPatrolId = patrol.id;

        const modalContentDiv = modal.querySelector('.modal-content.snapshot-content');
        if (!modalContentDiv) {
            console.error('❌ Modal content div not found');
            return;
        }

        // Build patrol info section (read-only)
        const patrolInfoHTML = `
            <div class="snapshot-info" style="background: white; padding: 20px 30px; border-bottom: 1px solid #e9ecef;">
                <div style="margin-bottom: 10px;">
                    <label style="display: block; font-weight: 600; color: #2c3e50; margin-bottom: 5px; font-size: 14px;">
                        Patrol Name
                    </label>
                    <div style="font-size: 16px; color: #2c3e50; font-weight: 500;">
                        ${this.escapeHtml(patrol.name)}
                    </div>
                </div>
                <p style="margin: 0; color: #6c757d; font-size: 13px; line-height: 1.6;">
                    <strong style="color: #2c3e50;">Description:</strong> ${this.escapeHtml(patrol.description || 'No description')}<br>
                    <strong style="color: #2c3e50;">Status:</strong> <span class="status-badge executing">🔄 Executing...</span>
                </p>
            </div>
        `;

        // Build progress bar
        const progressHTML = `
            <div style="padding: 20px 30px; background: #f8f9fa; border-bottom: 1px solid #e9ecef;">
                <div style="margin-bottom: 8px;">
                    <div id="execution-progress-text" style="font-size: 14px; color: #495057; font-weight: 500;">
                        Phase: Initializing...
                    </div>
                </div>
                <div style="width: 100%; background: #e9ecef; border-radius: 8px; height: 24px; overflow: hidden;">
                    <div id="execution-progress-bar" style="width: 0%; background: linear-gradient(90deg, #3498db, #2980b9); height: 100%; transition: width 0.3s ease; display: flex; align-items: center; justify-content: center; color: white; font-size: 12px; font-weight: 600;">
                        0%
                    </div>
                </div>
            </div>
        `;

        // Build 2x2 camera grid for execution
        let cameraGridHTML = '<div class="snapshot-cameras">';

        for (let i = 1; i <= 4; i++) {
            const cameraChecklist = patrol.checklist?.filter(c => c.cameraId === i) || [];

            cameraGridHTML += `
                <div class="snapshot-camera-slot" id="execution-camera-slot-${i}">
                    <div class="camera-header">
                        <h5>📷 Camera ${i} - ${this.CAMERA_NAMES[i-1]}</h5>
                    </div>
                    <div class="camera-capture-view">
                        <div id="execution-camera-image-container-${i}" style="min-height: 150px; background: #f8f9fa; border: 2px dashed #dee2e6; border-radius: 8px; display: flex; align-items: center; justify-content: center; margin-bottom: 12px;">
                            <div id="execution-camera-placeholder-${i}" style="text-align: center; color: #6c757d; padding: 20px;">
                                ⏳ Waiting...
                            </div>
                            <img id="execution-camera-image-${i}" class="captured-image hidden" alt="Camera ${i}" style="display: none;">
                        </div>
                        <div id="execution-analysis-${i}" class="execution-analysis-box hidden" style="margin-bottom: 12px; padding: 10px; background: #f8f9fa; border: 1px solid #e5e7eb; border-radius: 6px; max-height: 120px; overflow-y: auto; font-size: 11px; line-height: 1.5; color: #374151;">
                        </div>
                        <div class="checklist-section" style="margin-top: 12px; padding: 0 4px; border-top: 1px solid #e5e7eb; padding-top: 12px;">
                            <h6 style="margin: 0 0 10px 0; color: #495057; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">
                                Checklist (${cameraChecklist.length})
                            </h6>
                            <div class="execution-checklist-items" id="execution-checklist-${i}">
                                ${cameraChecklist.map((item, index) => `
                                    <div class="execution-checklist-item" data-item-id="${item.id}" data-camera-id="${i}" style="
                                        display: flex;
                                        align-items: flex-start;
                                        gap: 8px;
                                        padding: 8px;
                                        border-radius: 4px;
                                        margin-bottom: 6px;
                                        background: #f9fafb;
                                    ">
                                        <input type="checkbox" class="execution-checkbox" id="exec-check-${i}-${item.id}" data-item-id="${item.id}" style="
                                            width: 18px;
                                            height: 18px;
                                            margin-top: 2px;
                                            cursor: pointer;
                                            flex-shrink: 0;
                                        ">
                                        <label for="exec-check-${i}-${item.id}" style="
                                            flex: 1;
                                            font-size: 12px;
                                            color: #111827;
                                            cursor: pointer;
                                            line-height: 1.4;
                                        ">${this.escapeHtml(item.item)}</label>
                                        <span class="item-priority priority-${item.priority}" style="
                                            font-size: 10px;
                                            font-weight: 600;
                                            text-transform: uppercase;
                                            padding: 2px 6px;
                                            border-radius: 4px;
                                            flex-shrink: 0;
                                        ">${item.priority}</span>
                                        <span class="ai-verified-badge hidden" style="
                                            font-size: 10px;
                                            font-weight: 600;
                                            color: #10b981;
                                            flex-shrink: 0;
                                        ">✓ AI-VERIFIED</span>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }

        cameraGridHTML += '</div>';

        // Build footer with summary and action buttons
        const footerHTML = `
            <div class="snapshot-actions" id="execution-buttons" style="background: white; padding: 20px 30px; border-top: 1px solid #e9ecef;">
                <div id="execution-summary" style="margin-bottom: 15px; padding: 12px; background: #f8f9fa; border-radius: 6px; font-size: 13px; color: #495057;">
                    Summary: Initializing execution...
                </div>
                <div class="form-actions" id="execution-action-buttons" style="display: none;">
                    <button type="button" onclick="PatrolManagement.completePatrolExecution()" class="patrol-btn" style="background: #10b981; color: white;">
                        💾 Complete Patrol
                    </button>
                    <button type="button" onclick="PatrolManagement.reCaptureExecution()" class="patrol-btn" style="background: #f59e0b; color: white;">
                        ↻ Re-Capture
                    </button>
                    <button type="button" onclick="PatrolManagement.closeSnapshotModal()" class="patrol-btn secondary">
                        ✕ Cancel
                    </button>
                </div>
            </div>
        `;

        // Assemble complete modal
        modalContentDiv.innerHTML = `
            <div class="modal-header">
                <h4 id="snapshot-modal-title">📋 Execute Patrol: "${this.escapeHtml(patrol.name)}"</h4>
                <button id="snapshot-modal-close" class="modal-close">&times;</button>
            </div>
            ${patrolInfoHTML}
            ${progressHTML}
            ${cameraGridHTML}
            ${footerHTML}
        `;

        // Re-attach close button event listener
        const closeBtn = modalContentDiv.querySelector('#snapshot-modal-close');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => this.closeSnapshotModal());
        }

        // Show modal
        modal.classList.remove('hidden');

        // Start execution workflow
        this.startPatrolExecution(patrol);
    },

    async startPatrolExecution(patrol) {
        try {
            console.log('🚀 Starting patrol execution workflow for:', patrol.name);

            // Phase 1: Capture snapshots (0-33%)
            this.updateExecutionProgress('Phase 1/3: Capturing CCTV Feeds...', 0);
            const captureResult = await this.captureExecutionSnapshots(patrol.id);

            if (!captureResult.success) {
                throw new Error('Snapshot capture failed');
            }

            // Phase 2: Analyze with checklist context (33-66%)
            this.updateExecutionProgress('Phase 2/3: Analyzing Feeds with AI...', 33);
            const analysisResult = await this.analyzeExecutionSnapshots(patrol.id, captureResult.snapshots);

            if (!analysisResult.success) {
                throw new Error('AI analysis failed');
            }

            // Phase 3: Ready for verification (66-100%)
            this.updateExecutionProgress('Phase 3/3: Ready for Verification', 100);

            // Update summary
            const totalItems = patrol.checklist.length;
            const verifiedItems = analysisResult.totalVerified || 0;
            const pendingItems = totalItems - verifiedItems;

            const summaryEl = document.getElementById('execution-summary');
            if (summaryEl) {
                summaryEl.innerHTML = `
                    <strong>Summary:</strong> ${verifiedItems} of ${totalItems} items AI-verified, ${pendingItems} pending manual check
                `;
            }

            // Show action buttons
            const actionButtons = document.getElementById('execution-action-buttons');
            if (actionButtons) {
                actionButtons.style.display = 'flex';
            }

            console.log('✅ Patrol execution workflow completed successfully');

        } catch (error) {
            console.error('❌ Patrol execution workflow failed:', error);
            this.showError('Execution failed: ' + error.message);

            // Update summary to show error
            const summaryEl = document.getElementById('execution-summary');
            if (summaryEl) {
                summaryEl.innerHTML = `<strong style="color: #dc2626;">Error:</strong> ${error.message}`;
            }
        }
    },

    async captureExecutionSnapshots(patrolId) {
        try {
            console.log('📸 Capturing execution snapshots for patrol:', patrolId);

            // Update all cameras to "Capturing..." state
            for (let i = 1; i <= 4; i++) {
                const placeholder = document.getElementById(`execution-camera-placeholder-${i}`);
                if (placeholder) {
                    placeholder.textContent = '📸 Capturing...';
                }
            }

            // Call backend to capture snapshots
            const response = await fetch(`/api/patrols/${patrolId}/capture-execution-snapshots`, {
                method: 'POST'
            });

            const data = await response.json();

            if (data.success) {
                console.log(`✅ Execution snapshots captured: ${data.summary.successful}/${data.summary.total}`);

                // Display captured snapshots
                data.snapshots.forEach(snapshot => {
                    const imageEl = document.getElementById(`execution-camera-image-${snapshot.cameraId}`);
                    const placeholderEl = document.getElementById(`execution-camera-placeholder-${snapshot.cameraId}`);
                    const containerEl = document.getElementById(`execution-camera-image-container-${snapshot.cameraId}`);

                    if (snapshot.success && snapshot.url) {
                        if (imageEl) {
                            imageEl.src = snapshot.url;
                            imageEl.style.display = 'block';
                            imageEl.classList.remove('hidden');
                        }
                        if (placeholderEl) {
                            placeholderEl.style.display = 'none';
                        }
                        if (containerEl) {
                            containerEl.style.border = '1px solid #10b981';
                            containerEl.style.background = 'white';
                        }
                    } else {
                        if (placeholderEl) {
                            placeholderEl.textContent = '❌ Capture Failed';
                            placeholderEl.style.color = '#dc2626';
                        }
                    }
                });

                return { success: true, snapshots: data.snapshots };
            } else {
                throw new Error(data.error || 'Failed to capture snapshots');
            }

        } catch (error) {
            console.error('❌ Error capturing execution snapshots:', error);
            return { success: false, error: error.message };
        }
    },

    async analyzeExecutionSnapshots(patrolId, snapshots) {
        try {
            console.log('🤖 Analyzing execution snapshots with checklist context for patrol:', patrolId);

            let totalVerified = 0;

            // Call backend to analyze snapshots with checklist
            const response = await fetch(`/api/patrols/${patrolId}/execution-analysis`, {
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
                                console.log('🎉 Execution analysis completed:', data.summary);
                                return { success: true, totalVerified };
                            } else if (data.cameraId) {
                                // Camera result received
                                console.log(`📸 Camera ${data.cameraId} analysis result received`);
                                this.displayExecutionCameraResult(data);

                                // Count verified items
                                if (data.verifiedItems && Array.isArray(data.verifiedItems)) {
                                    totalVerified += data.verifiedItems.length;
                                }
                            }
                        } catch (parseError) {
                            console.warn('Failed to parse SSE data:', jsonData, parseError);
                        }
                    }
                }
            }

            return { success: true, totalVerified };

        } catch (error) {
            console.error('❌ Error analyzing execution snapshots:', error);
            return { success: false, error: error.message };
        }
    },

    displayExecutionCameraResult(result) {
        const cameraId = result.cameraId;

        // Display analysis text
        const analysisEl = document.getElementById(`execution-analysis-${cameraId}`);
        if (analysisEl && result.analysis) {
            analysisEl.textContent = result.analysis;
            analysisEl.classList.remove('hidden');
        }

        // Mark verified checklist items
        if (result.verifiedItems && Array.isArray(result.verifiedItems)) {
            result.verifiedItems.forEach(itemId => {
                const checkboxEl = document.querySelector(`#execution-checklist-${cameraId} .execution-checkbox[data-item-id="${itemId}"]`);
                const itemEl = checkboxEl?.closest('.execution-checklist-item');
                const badgeEl = itemEl?.querySelector('.ai-verified-badge');

                if (checkboxEl) {
                    checkboxEl.checked = true;
                }

                if (badgeEl) {
                    badgeEl.classList.remove('hidden');
                }

                if (itemEl) {
                    itemEl.style.background = '#d1fae5';
                    itemEl.style.border = '1px solid #10b981';
                }
            });

            console.log(`✅ Camera ${cameraId}: ${result.verifiedItems.length} items AI-verified`);
        }
    },

    updateExecutionProgress(message, percentage) {
        const progressText = document.getElementById('execution-progress-text');
        const progressBar = document.getElementById('execution-progress-bar');

        if (progressText) {
            progressText.textContent = message;
        }

        if (progressBar) {
            progressBar.style.width = `${percentage}%`;
            progressBar.textContent = `${percentage}%`;
        }
    },

    async completePatrolExecution() {
        try {
            console.log('💾 Completing patrol execution...');

            // Collect all checklist verification states
            const checklistVerification = [];
            const checkboxes = document.querySelectorAll('.execution-checkbox');

            checkboxes.forEach(checkbox => {
                const itemId = parseInt(checkbox.dataset.itemId);
                const itemEl = checkbox.closest('.execution-checklist-item');
                const isAiVerified = itemEl?.querySelector('.ai-verified-badge')?.classList.contains('hidden') === false;

                checklistVerification.push({
                    id: itemId,
                    verified: checkbox.checked,
                    aiVerified: isAiVerified,
                    manualOverride: isAiVerified && !checkbox.checked // User unchecked AI-verified item
                });
            });

            console.log('📋 Checklist verification data:', checklistVerification);

            // Send to backend
            const response = await fetch(`/api/patrols/${this.currentPatrolId}/complete-execution`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    checklistVerification
                })
            });

            const data = await response.json();

            if (data.success) {
                console.log('✅ Patrol execution completed successfully');
                this.showSuccess('Patrol execution completed successfully!');

                // Close modal
                this.closeSnapshotModal();

                // Refresh table
                await this.loadPatrols();
            } else {
                throw new Error(data.error || 'Failed to complete patrol execution');
            }

        } catch (error) {
            console.error('❌ Error completing patrol execution:', error);
            this.showError('Failed to complete patrol execution: ' + error.message);
        }
    },

    async reCaptureExecution() {
        try {
            console.log('↻ Re-capturing execution snapshots...');

            // Reset UI
            for (let i = 1; i <= 4; i++) {
                const imageEl = document.getElementById(`execution-camera-image-${i}`);
                const placeholderEl = document.getElementById(`execution-camera-placeholder-${i}`);
                const analysisEl = document.getElementById(`execution-analysis-${i}`);
                const containerEl = document.getElementById(`execution-camera-image-container-${i}`);

                if (imageEl) {
                    imageEl.style.display = 'none';
                    imageEl.classList.add('hidden');
                }
                if (placeholderEl) {
                    placeholderEl.style.display = 'block';
                    placeholderEl.textContent = '⏳ Waiting...';
                    placeholderEl.style.color = '#6c757d';
                }
                if (analysisEl) {
                    analysisEl.classList.add('hidden');
                    analysisEl.textContent = '';
                }
                if (containerEl) {
                    containerEl.style.border = '2px dashed #dee2e6';
                    containerEl.style.background = '#f8f9fa';
                }

                // Uncheck all checkboxes and hide badges
                const checkboxes = document.querySelectorAll(`#execution-checklist-${i} .execution-checkbox`);
                checkboxes.forEach(checkbox => {
                    checkbox.checked = false;
                    const itemEl = checkbox.closest('.execution-checklist-item');
                    const badgeEl = itemEl?.querySelector('.ai-verified-badge');
                    if (badgeEl) badgeEl.classList.add('hidden');
                    if (itemEl) {
                        itemEl.style.background = '#f9fafb';
                        itemEl.style.border = 'none';
                    }
                });
            }

            // Hide action buttons
            const actionButtons = document.getElementById('execution-action-buttons');
            if (actionButtons) {
                actionButtons.style.display = 'none';
            }

            // Reset progress
            this.updateExecutionProgress('Phase 1/3: Capturing CCTV Feeds...', 0);

            // Restart workflow
            const patrol = this.patrols.find(p => p.id === this.currentPatrolId);
            if (patrol) {
                await this.startPatrolExecution(patrol);
            }

        } catch (error) {
            console.error('❌ Error re-capturing execution:', error);
            this.showError('Failed to re-capture: ' + error.message);
        }
    },

    async savePatrolTemplate(patrolId) {
        try {
            console.log('💾 Saving patrol template:', patrolId);

            const response = await fetch(`/api/patrols/${patrolId}/save-template`, {
                method: 'POST'
            });

            const data = await response.json();

            if (data.success) {
                console.log('✅ Patrol template saved successfully');
                this.showSuccess('Patrol template saved! You can now edit and execute this patrol.');

                // Refresh table
                await this.loadPatrols();

                // Close modal
                this.closeSnapshotModal();
            } else {
                throw new Error(data.error || 'Failed to save patrol template');
            }
        } catch (error) {
            console.error('❌ Error saving patrol template:', error);
            this.showError('Failed to save patrol template: ' + error.message);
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

    rebuildSnapshotCaptureModal() {
        const modal = document.getElementById('snapshot-modal');
        if (!modal) {
            console.error('Snapshot modal not found');
            return;
        }

        const modalContentDiv = modal.querySelector('.modal-content.snapshot-content');
        if (!modalContentDiv) {
            console.error('Modal content div not found');
            return;
        }

        // Rebuild the original snapshot capture modal structure
        modalContentDiv.innerHTML = `
            <div class="modal-header">
                <h4 id="snapshot-modal-title">Capturing Security Snapshots</h4>
                <button id="snapshot-modal-close" class="modal-close">&times;</button>
            </div>

            <div class="snapshot-info">
                <p>Capturing snapshots from all cameras for patrol: <strong id="snapshot-patrol-name">Patrol Name</strong></p>
            </div>

            <!-- Progress Bar -->
            <div class="snapshot-progress">
                <div class="progress-bar-container">
                    <div class="progress-bar" id="snapshot-progress-bar"></div>
                </div>
                <div class="progress-text" id="snapshot-progress-text">Preparing capture...</div>
            </div>

            <!-- Camera Grid -->
            <div class="snapshot-cameras">
                <!-- Camera 1 -->
                <div class="snapshot-camera-slot" id="camera-slot-1">
                    <div class="camera-header">
                        <h5 id="camera-name-1">Camera 1 - Main Entrance</h5>
                        <div id="camera-status-1" class="camera-status waiting">Waiting...</div>
                    </div>
                    <div class="camera-capture-view">
                        <img id="camera-image-1" class="captured-image hidden" alt="Camera 1 Capture">
                        <div id="camera-placeholder-1" class="capture-placeholder">Preparing...</div>
                    </div>
                </div>

                <!-- Camera 2 -->
                <div class="snapshot-camera-slot" id="camera-slot-2">
                    <div class="camera-header">
                        <h5 id="camera-name-2">Camera 2 - Parking Lot</h5>
                        <div id="camera-status-2" class="camera-status waiting">Waiting...</div>
                    </div>
                    <div class="camera-capture-view">
                        <img id="camera-image-2" class="captured-image hidden" alt="Camera 2 Capture">
                        <div id="camera-placeholder-2" class="capture-placeholder">Preparing...</div>
                    </div>
                </div>

                <!-- Camera 3 -->
                <div class="snapshot-camera-slot" id="camera-slot-3">
                    <div class="camera-header">
                        <h5 id="camera-name-3">Camera 3 - Back Exit</h5>
                        <div id="camera-status-3" class="camera-status waiting">Waiting...</div>
                    </div>
                    <div class="camera-capture-view">
                        <img id="camera-image-3" class="captured-image hidden" alt="Camera 3 Capture">
                        <div id="camera-placeholder-3" class="capture-placeholder">Preparing...</div>
                    </div>
                </div>

                <!-- Camera 4 -->
                <div class="snapshot-camera-slot" id="camera-slot-4">
                    <div class="camera-header">
                        <h5 id="camera-name-4">Camera 4 - Office Area</h5>
                        <div id="camera-status-4" class="camera-status waiting">Waiting...</div>
                    </div>
                    <div class="camera-capture-view">
                        <img id="camera-image-4" class="captured-image hidden" alt="Camera 4 Capture">
                        <div id="camera-placeholder-4" class="capture-placeholder">Preparing...</div>
                    </div>
                </div>
            </div>

            <!-- Action Buttons -->
            <div class="snapshot-actions hidden" id="snapshot-buttons">
                <div class="form-actions">
                    <button type="button" id="retry-snapshot-capture" class="patrol-btn secondary">
                        🔄 Retry Capture
                    </button>
                    <button type="button" id="continue-to-analysis" class="patrol-btn primary">
                        ➡️ Continue to Analysis
                    </button>
                </div>
            </div>
        `;

        // Re-attach close button event listener
        const closeBtn = modalContentDiv.querySelector('#snapshot-modal-close');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => this.closeSnapshotModal());
        }

        // Re-attach retry button event listener
        const retryBtn = document.getElementById('retry-snapshot-capture');
        if (retryBtn) {
            retryBtn.addEventListener('click', () => {
                if (this.captureProgress && this.captureProgress.patrolId) {
                    this.retrySnapshotCapture(this.captureProgress.patrolId);
                }
            });
        }

        // Re-attach continue button event listener
        const continueBtn = document.getElementById('continue-to-analysis');
        if (continueBtn) {
            continueBtn.addEventListener('click', () => {
                const patrolId = continueBtn.dataset.patrolId;
                if (patrolId) {
                    this.continueToAnalysis(patrolId);
                }
            });
        }
    },

    showSnapshotCaptureModal() {
        const modal = document.getElementById('snapshot-modal');
        if (modal) {
            // Rebuild modal structure to ensure all elements exist
            this.rebuildSnapshotCaptureModal();

            // Show modal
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
        this.currentEditId = null;  // Clear edit state
        this.currentPatrolId = null;  // Clear patrol state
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

        // Store patrol ID for later use
        this.currentPatrolId = patrolId;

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

                                // Show completion buttons with Save Template option
                                if (buttonContainer) {
                                    buttonContainer.classList.remove('hidden');
                                    buttonContainer.innerHTML = `
                                        <div class="form-actions">
                                            <button type="button" onclick="PatrolManagement.savePatrolTemplate('${this.currentPatrolId}')" class="patrol-btn success">
                                                💾 Save Patrol Template
                                            </button>
                                            <button type="button" onclick="PatrolManagement.closeSnapshotModal()" class="patrol-btn secondary">
                                                Close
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
            'captured': 'Captured',
            'ready': 'Ready',
            'partial': 'Partial Capture',
            'failed': 'Capture Failed',
            'analyzing': 'AI Analyzing...',
            'analyzed': 'AI Analyzed',
            'executed': 'Executed'
        };
        return statusMap[status] || status;
    },

    async continuePatrolAnalysis(patrolId) {
        console.log('🤖 Continuing analysis for patrol:', patrolId);

        // Get patrol data
        const patrol = this.patrols.find(p => p.id === patrolId);
        if (!patrol) {
            this.showError('Patrol not found');
            return;
        }

        // Store patrol ID
        this.currentPatrolId = patrolId;
        this.captureProgress = {
            patrolId: patrolId,
            patrolName: patrol.name,
            snapshots: patrol.snapshots || [],
            completed: true
        };

        // Show snapshot modal with captured images and start analysis
        this.showSnapshotCaptureModal();

        // Display the captured snapshots
        this.displayCapturedSnapshots(patrol.snapshots, patrolId);

        // Auto-start analysis
        await this.continueToAnalysis();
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