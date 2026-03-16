/**
 * Schedule Management Module
 * Handles schedule CRUD operations and patrol execution
 */

const scheduleManagement = {
  currentSchedules: [],
  currentFilter: { status: 'all' },
  isInitialized: false,
  currentPage: 1,
  pageSize: 10,
  sortedData: [],
  _executionState: null,
  _activeEventSource: null,

  /**
   * Initialize the module
   */
  init() {
    console.log('📅 Initializing Schedule Management...');

    // Only attach listeners once
    if (!this.isInitialized) {
      this.attachEventListeners();
      this.isInitialized = true;
      console.log('✅ Event listeners attached');
    }

    // Always reload data when visiting page
    this.loadSchedules();
  },

  /**
   * Attach event listeners
   */
  attachEventListeners() {
    // Add schedule button
    const addBtn = document.getElementById('addScheduleBtn');
    if (addBtn) {
      addBtn.addEventListener('click', () => this.showAddScheduleModal());
    }

    // Schedule form submit
    const scheduleForm = document.getElementById('scheduleForm');
    if (scheduleForm) {
      scheduleForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.saveSchedule();
      });
    }

    // Filter buttons
    const filterBtns = document.querySelectorAll('.schedule-filter-btn');
    filterBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        filterBtns.forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        this.currentFilter.status = e.target.dataset.status;
        this.loadSchedules();
      });
    });

    // Search input
    const searchInput = document.getElementById('scheduleSearch');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.filterSchedules(e.target.value);
      });
    }
  },

  /**
   * Load schedules from API
   */
  async loadSchedules() {
    try {
      const params = new URLSearchParams();
      if (this.currentFilter.status && this.currentFilter.status !== 'all') {
        params.append('status', this.currentFilter.status);
      }

      const url = `/api/schedules?${params.toString()}`;
      console.log('🔍 Loading schedules from:', url);

      const response = await api.get(url);
      console.log('✅ Schedules loaded:', response);

      if (response.success) {
        this.currentSchedules = response.data;
        this.renderSchedules(this.currentSchedules);
        this.updateStats();
      } else {
        console.error('❌ API returned success=false:', response);
        showNotification(response.error || 'Failed to load schedules', 'error');
      }
    } catch (error) {
      console.error('❌ Error loading schedules:', error);
      console.error('Error type:', error.constructor.name);
      console.error('Error message:', error.message);
      console.error('Full error:', error);
      showNotification(`Failed to load schedules: ${error.message}`, 'error');
    }
  },

  /**
   * Render schedules table
   */
  renderSchedules(schedules) {
    const tbody = document.getElementById('schedulesTableBody');
    if (!tbody) return;

    this.sortedData = [...schedules].sort((a, b) => b.id.localeCompare(a.id));
    this.currentPage = 1;

    if (this.sortedData.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; padding: 2rem; color: #666;">
            <i class="fas fa-calendar-times" style="font-size: 2rem; margin-bottom: 1rem;"></i>
            <p>No schedules found</p>
          </td>
        </tr>
      `;
      document.getElementById('schedulesPagination').innerHTML = '';
      return;
    }

    this.renderPageRows(tbody);
    this.renderPagination(this.sortedData.length, 'schedulesPagination', 'scheduleManagement');

    // Load route names
    this.enrichWithRouteNames(this.sortedData);
  },

  /**
   * Render current page rows
   */
  renderPageRows(tbody) {
    const start = (this.currentPage - 1) * this.pageSize;
    const pageData = this.sortedData.slice(start, start + this.pageSize);

    tbody.innerHTML = pageData.map(schedule => `
      <tr>
        <td>
          <strong>${schedule.scheduleNumber || 'N/A'}</strong>
        </td>
        <td>${this.escapeHtml(schedule.title)}</td>
        <td>
          <span class="route-name">${this.escapeHtml(schedule.routeName || 'Loading...')}</span>
        </td>
        <td>
          ${schedule.dueDate ? this.formatDate(schedule.dueDate) : 'N/A'}
          ${schedule.dueTime ? `<br><small>${schedule.dueTime}</small>` : ''}
        </td>
        <td>${this.escapeHtml(schedule.assignedTo || 'Unassigned')}</td>
        <td>
          <span class="badge badge-${this.getStatusClass(schedule.status)}">
            ${schedule.status}
          </span>
        </td>
        <td>
          <div class="action-buttons">
            ${schedule.status === 'Not Started' ? `
              <button class="btn btn-sm btn-success" onclick="scheduleManagement.executeSchedule('${schedule.id}')" title="Execute">
                <i class="fas fa-play"></i>
              </button>
            ` : ''}
            ${schedule.executionId ? `
              <button class="btn btn-sm btn-info" onclick="scheduleManagement.viewExecution('${schedule.executionId}')" title="View Results">
                <i class="fas fa-chart-line"></i>
              </button>
            ` : ''}
            <button class="btn btn-sm btn-primary" onclick="scheduleManagement.viewSchedule('${schedule.id}')" title="View">
              <i class="fas fa-eye"></i>
            </button>
            ${schedule.status === 'Not Started' ? `
              <button class="btn btn-sm btn-secondary" onclick="scheduleManagement.editSchedule('${schedule.id}')" title="Edit">
                <i class="fas fa-edit"></i>
              </button>
              <button class="btn btn-sm btn-danger" onclick="scheduleManagement.deleteSchedule('${schedule.id}')" title="Delete">
                <i class="fas fa-trash"></i>
              </button>
            ` : ''}
          </div>
        </td>
      </tr>
    `).join('');
  },

  /**
   * Navigate to a specific page
   */
  goToPage(page) {
    const totalPages = Math.ceil(this.sortedData.length / this.pageSize);
    if (page < 1 || page > totalPages) return;
    this.currentPage = page;
    const tbody = document.getElementById('schedulesTableBody');
    this.renderPageRows(tbody);
    this.renderPagination(this.sortedData.length, 'schedulesPagination', 'scheduleManagement');
  },

  /**
   * Render pagination controls
   */
  renderPagination(total, containerId, moduleName) {
    const container = document.getElementById(containerId);
    if (!container) return;
    if (total === 0) { container.innerHTML = ''; return; }

    const totalPages = Math.ceil(total / this.pageSize);
    const start = (this.currentPage - 1) * this.pageSize + 1;
    const end = Math.min(this.currentPage * this.pageSize, total);

    let startPage = Math.max(1, this.currentPage - 2);
    let endPage = Math.min(totalPages, startPage + 4);
    if (endPage - startPage < 4) startPage = Math.max(1, endPage - 4);

    let pageButtons = '';
    for (let i = startPage; i <= endPage; i++) {
      pageButtons += `<button class="page-btn${i === this.currentPage ? ' active' : ''}"
          onclick="${moduleName}.goToPage(${i})">${i}</button>`;
    }

    container.innerHTML = `
      <span class="pagination-info">Showing ${start}–${end} of ${total}</span>
      <div class="pagination-controls">
        <button class="btn btn-sm btn-secondary" onclick="${moduleName}.goToPage(${this.currentPage - 1})"
            ${this.currentPage === 1 ? 'disabled' : ''}>
          <i class="fas fa-chevron-left"></i>
        </button>
        ${pageButtons}
        <button class="btn btn-sm btn-secondary" onclick="${moduleName}.goToPage(${this.currentPage + 1})"
            ${this.currentPage === totalPages ? 'disabled' : ''}>
          <i class="fas fa-chevron-right"></i>
        </button>
      </div>
    `;
  },

  /**
   * Enrich schedules with route names
   */
  async enrichWithRouteNames(schedules) {
    try {
      const routesResponse = await api.get('/api/routes');
      if (routesResponse.success) {
        const routes = routesResponse.data;

        schedules.forEach(schedule => {
          const route = routes.find(r => r.id === schedule.routeId);
          if (route) {
            schedule.routeName = route.name;
            const cell = document.querySelector(`tr:has(strong:contains('${schedule.scheduleNumber}')) .route-name`);
            if (cell) {
              cell.textContent = route.name;
            }
          }
        });
      }
    } catch (error) {
      console.error('Error loading routes:', error);
    }
  },

  /**
   * Show add schedule modal
   */
  async showAddScheduleModal() {
    // Load routes for dropdown
    try {
      const response = await api.get('/api/routes');
      if (response.success) {
        const routeSelect = document.getElementById('scheduleRoute');
        routeSelect.innerHTML = '<option value="">Select Route</option>' +
          response.data.map(route =>
            `<option value="${route.id}">${this.escapeHtml(route.name)} (${route.patrolPoints.length} points)</option>`
          ).join('');
      }
    } catch (error) {
      console.error('Error loading routes:', error);
    }

    // Reset form
    document.getElementById('scheduleForm').reset();
    document.getElementById('scheduleId').value = '';
    document.getElementById('scheduleModalTitle').textContent = 'Create New Schedule';

    // Set default due date to today
    document.getElementById('scheduleDueDate').value = new Date().toISOString().split('T')[0];

    // Show modal
    document.getElementById('scheduleModal').style.display = 'flex';
  },

  /**
   * Save schedule (create or update)
   */
  async saveSchedule() {
    const scheduleId = document.getElementById('scheduleId').value;
    const formData = {
      title: document.getElementById('scheduleTitle').value,
      description: document.getElementById('scheduleDescription').value,
      routeId: document.getElementById('scheduleRoute').value,
      dueDate: document.getElementById('scheduleDueDate').value,
      dueTime: document.getElementById('scheduleDueTime').value,
      assignedTo: document.getElementById('scheduleAssignedTo').value,
      priority: document.getElementById('schedulePriority').value
    };

    // Validation
    if (!formData.title || !formData.routeId || !formData.dueDate) {
      showNotification('Please fill in all required fields', 'error');
      return;
    }

    try {
      let response;
      if (scheduleId) {
        // Update
        response = await api.put(`/api/schedules/${scheduleId}`, formData);
      } else {
        // Create
        response = await api.post('/api/schedules', formData);
      }

      if (response.success) {
        showNotification(
          scheduleId ? 'Schedule updated successfully' : 'Schedule created successfully',
          'success'
        );
        this.closeModal();
        this.loadSchedules();
      }
    } catch (error) {
      console.error('Error saving schedule:', error);
      showNotification(error.message || 'Failed to save schedule', 'error');
    }
  },

  /**
   * Execute schedule via SSE stream
   */
  executeSchedule(scheduleId) {
    if (!confirm('Are you sure you want to execute this patrol schedule? This will capture snapshots from all cameras and run AI analysis.')) {
      return;
    }

    // Close any existing stream
    if (this._activeEventSource) {
      this._activeEventSource.close();
      this._activeEventSource = null;
    }

    this._executionState = null;
    this.showExecutionProgress();

    const es = APIClient.createEventSource(`/api/schedules/${scheduleId}/execute-stream`, {
      execution_init:     (d) => this.handleExecutionInit(d),
      point_start:        (d) => this.handlePointStart(d),
      snapshot_captured:  (d) => this.handleSnapshotCaptured(d),
      ai_analyzing:       (d) => this.handleAiAnalyzing(d),
      point_complete:     (d) => this.handlePointComplete(d),
      point_failed:       (d) => this.handlePointFailed(d),
      execution_complete: (d) => this.handleExecutionComplete(d),
      stream_end: (d) => {
        es.close();
        this._activeEventSource = null;
        if (d.success) this.loadSchedules();
      },
      error: (d) => {
        es.close();
        this._activeEventSource = null;
        this.handleExecutionError(d.message);
      }
    });

    this._activeEventSource = es;
  },

  /** Show the execution progress modal with initializing state */
  showExecutionProgress() {
    const modal = document.getElementById('executionProgressModal');
    if (!modal) return;
    document.getElementById('executionProgressBody').innerHTML = `
      <div class="ep-initializing">
        <div class="loading-spinner"></div>
        <p>Initializing patrol execution...</p>
      </div>
    `;
    modal.style.display = 'flex';
  },

  /** Handle execution_init — pre-render all location cards */
  handleExecutionInit(data) {
    this._executionState = {
      scheduleTitle: data.scheduleTitle,
      routeName: data.routeName,
      totalPoints: data.totalPoints,
      completedPoints: 0,
      passedChecks: 0,
      failedChecks: 0,
      points: data.points.map(p => ({
        ordinal: p.ordinal,
        locationId: p.locationId,
        locationName: null,
        hasChecklist: p.hasChecklist,
        status: 'waiting',
        snapshotUrl: null,
        duration: null,
        passedChecks: null,
        failedChecks: null,
        error: null
      }))
    };
    this.renderExecutionModal();
  },

  handlePointStart(data) {
    const pt = this._getPoint(data.ordinal);
    if (!pt) return;
    pt.locationName = data.locationName;
    pt.status = 'capturing';
    this.updatePointCard(data.ordinal);
  },

  handleSnapshotCaptured(data) {
    const pt = this._getPoint(data.ordinal);
    if (!pt) return;
    pt.snapshotUrl = data.snapshotUrl;
    pt.locationName = pt.locationName || data.locationName;
    this.updatePointCard(data.ordinal);
  },

  handleAiAnalyzing(data) {
    const pt = this._getPoint(data.ordinal);
    if (!pt) return;
    pt.status = 'analyzing';
    this.updatePointCard(data.ordinal);
  },

  handlePointComplete(data) {
    const pt = this._getPoint(data.ordinal);
    if (!pt) return;
    pt.status = 'completed';
    pt.duration = data.duration;
    pt.snapshotUrl = data.snapshotUrl || pt.snapshotUrl;
    pt.locationName = pt.locationName || data.locationName;
    if (data.hasChecklist) {
      pt.passedChecks = data.passedChecks;
      pt.failedChecks = data.failedChecks;
    }
    this._executionState.completedPoints++;
    if (data.passedChecks != null) this._executionState.passedChecks += data.passedChecks;
    if (data.failedChecks != null) this._executionState.failedChecks += data.failedChecks;
    this.updatePointCard(data.ordinal);
    this.updateProgressBar();
    this.updateSummaryStats();
  },

  handlePointFailed(data) {
    const pt = this._getPoint(data.ordinal);
    if (!pt) return;
    pt.status = 'failed';
    pt.locationName = pt.locationName || data.locationName;
    pt.error = data.error;
    this.updatePointCard(data.ordinal);
    this.updateProgressBar();
  },

  handleExecutionComplete(data) {
    this.showExecutionComplete(data);
  },

  handleExecutionError(message) {
    const body = document.getElementById('executionProgressBody');
    if (body) {
      body.innerHTML += `
        <div class="ep-error-banner">
          <i class="fas fa-exclamation-circle"></i> Error: ${this.escapeHtml(message)}
          <button class="btn btn-sm btn-secondary" onclick="scheduleManagement.closeExecutionProgress()" style="margin-left:1rem;">Close</button>
        </div>
      `;
    }
    showNotification(message || 'Execution failed', 'error');
  },

  /** Render the full execution modal body */
  renderExecutionModal() {
    const s = this._executionState;
    const body = document.getElementById('executionProgressBody');
    if (!body) return;

    body.innerHTML = `
      <div class="ep-header">
        <div class="ep-titles">
          <div class="ep-schedule-title">${this.escapeHtml(s.scheduleTitle)}</div>
          <div class="ep-route-name"><i class="fas fa-route"></i> ${this.escapeHtml(s.routeName)}</div>
        </div>
        <div class="ep-progress-wrap">
          <div class="ep-progress-bar">
            <div class="ep-progress-fill" id="epProgressFill" style="width:0%"></div>
          </div>
          <div class="ep-progress-text" id="epProgressText">0 / ${s.totalPoints} points</div>
        </div>
      </div>

      <div class="ep-cards" id="epCards">
        ${s.points.map((pt, i) => this.renderPointCard(pt, i)).join('')}
      </div>

      <div class="ep-stats-footer">
        <div class="ep-stat"><span class="ep-stat-num" id="epStatCompleted">0</span><span class="ep-stat-lbl">Completed</span></div>
        <div class="ep-stat"><span class="ep-stat-num ep-stat-pass" id="epStatPassed">0</span><span class="ep-stat-lbl">Passed Checks</span></div>
        <div class="ep-stat"><span class="ep-stat-num ep-stat-fail" id="epStatFailed">0</span><span class="ep-stat-lbl">Failed Checks</span></div>
        <div class="ep-stat"><span class="ep-stat-num" id="epStatTotal">${s.totalPoints}</span><span class="ep-stat-lbl">Total Points</span></div>
      </div>

      <div id="epCompletionBanner"></div>
    `;
  },

  /** Render a single location card based on its status */
  renderPointCard(pt, index) {
    const statusConfig = {
      waiting:   { cls: 'ep-card--waiting',   icon: 'fa-lock',          label: 'Waiting...' },
      capturing: { cls: 'ep-card--capturing', icon: 'fa-camera',        label: 'Capturing snapshot...' },
      analyzing: { cls: 'ep-card--analyzing', icon: 'fa-brain',         label: 'Analyzing with AI...' },
      completed: { cls: 'ep-card--completed', icon: 'fa-check-circle',  label: pt.duration ? `Completed &middot; ${pt.duration}` : 'Completed' },
      failed:    { cls: 'ep-card--failed',    icon: 'fa-times-circle',  label: pt.error ? `Failed: ${this.escapeHtml(pt.error)}` : 'Failed' }
    };
    const cfg = statusConfig[pt.status] || statusConfig.waiting;

    const thumbnail = pt.snapshotUrl && pt.status !== 'waiting'
      ? `<img class="ep-thumbnail" src="${pt.snapshotUrl}" alt="snapshot" onerror="this.style.display='none'">`
      : `<div class="ep-thumbnail ep-thumbnail--placeholder"><i class="fas fa-image"></i></div>`;

    const checks = (pt.status === 'completed' && pt.hasChecklist && pt.passedChecks != null)
      ? `<div class="ep-checks">
           <span class="ep-check-pass"><i class="fas fa-check"></i> ${pt.passedChecks}</span>
           <span class="ep-check-fail"><i class="fas fa-times"></i> ${pt.failedChecks}</span>
         </div>`
      : '';

    return `
      <div class="ep-card ${cfg.cls}" id="epCard-${pt.ordinal}">
        ${thumbnail}
        <div class="ep-card-body">
          <div class="ep-card-title">
            <span class="ep-ordinal">#${pt.ordinal}</span>
            ${this.escapeHtml(pt.locationName || `Location ${pt.ordinal}`)}
          </div>
          <div class="ep-card-status">
            <i class="fas ${cfg.icon} ep-status-icon"></i>
            <span>${cfg.label}</span>
          </div>
          ${checks}
        </div>
      </div>
    `;
  },

  /** Replace a single card's DOM */
  updatePointCard(ordinal) {
    const s = this._executionState;
    const idx = s.points.findIndex(p => p.ordinal === ordinal);
    if (idx === -1) return;
    const card = document.getElementById(`epCard-${ordinal}`);
    if (!card) return;
    const newHtml = this.renderPointCard(s.points[idx], idx);
    const tmp = document.createElement('div');
    tmp.innerHTML = newHtml;
    card.outerHTML = tmp.firstElementChild.outerHTML;
  },

  updateProgressBar() {
    const s = this._executionState;
    const done = s.points.filter(p => p.status === 'completed' || p.status === 'failed').length;
    const pct = Math.round((done / s.totalPoints) * 100);
    const fill = document.getElementById('epProgressFill');
    const text = document.getElementById('epProgressText');
    if (fill) fill.style.width = pct + '%';
    if (text) text.textContent = `${done} / ${s.totalPoints} points`;
  },

  updateSummaryStats() {
    const s = this._executionState;
    const elC = document.getElementById('epStatCompleted');
    const elP = document.getElementById('epStatPassed');
    const elF = document.getElementById('epStatFailed');
    if (elC) elC.textContent = s.completedPoints;
    if (elP) elP.textContent = s.passedChecks;
    if (elF) elF.textContent = s.failedChecks;
  },

  showExecutionComplete(data) {
    const banner = document.getElementById('epCompletionBanner');
    if (!banner) return;
    const reportLabel = data.reportNumber
      ? 'Report-' + String(data.reportNumber).padStart(3, '0')
      : data.executionId;
    banner.innerHTML = `
      <div class="ep-complete-banner">
        <i class="fas fa-shield-alt"></i>
        <div>
          <strong>Patrol Complete!</strong>
          <span>${this.escapeHtml(reportLabel)}</span>
        </div>
        <button class="btn btn-sm btn-primary" onclick="scheduleManagement.viewExecution('${data.executionId}')">
          <i class="fas fa-chart-line"></i> View Report
        </button>
        <button class="btn btn-sm btn-secondary" onclick="scheduleManagement.closeExecutionProgress()">
          Close
        </button>
      </div>
    `;
    showNotification('Patrol execution completed!', 'success');
  },

  /** Close execution progress modal and clean up SSE */
  closeExecutionProgress() {
    if (this._activeEventSource) {
      this._activeEventSource.close();
      this._activeEventSource = null;
    }
    const modal = document.getElementById('executionProgressModal');
    if (modal) modal.style.display = 'none';
  },

  /** Helper: find point by ordinal */
  _getPoint(ordinal) {
    if (!this._executionState) return null;
    return this._executionState.points.find(p => p.ordinal === ordinal) || null;
  },

  /**
   * View execution results (navigate to reports)
   */
  viewExecution(executionId) {
    this.closeExecutionProgress();
    // Navigate to reports page and show this execution
    window.location.hash = 'reports';
    setTimeout(() => {
      if (typeof reportManagement !== 'undefined') {
        reportManagement.viewExecutionDetail(executionId);
      }
    }, 100);
  },

  /**
   * View schedule details
   */
  async viewSchedule(scheduleId) {
    try {
      const response = await api.get(`/api/schedules/${scheduleId}`);

      if (response.success) {
        const schedule = response.data;
        this.showScheduleDetail(schedule);
      }
    } catch (error) {
      console.error('Error loading schedule:', error);
      showNotification('Failed to load schedule details', 'error');
    }
  },

  /**
   * Show schedule detail modal
   */
  showScheduleDetail(schedule) {
    const modal = document.getElementById('scheduleDetailModal');
    if (!modal) return;

    const detailBody = document.getElementById('scheduleDetailBody');
    detailBody.innerHTML = `
      <div class="detail-section">
        <h4>${this.escapeHtml(schedule.title)}</h4>
        <p>${this.escapeHtml(schedule.description || 'No description')}</p>
      </div>

      <div class="detail-grid">
        <div class="detail-item">
          <strong>Schedule Number:</strong>
          <span>${schedule.scheduleNumber}</span>
        </div>
        <div class="detail-item">
          <strong>Status:</strong>
          <span class="badge badge-${this.getStatusClass(schedule.status)}">${schedule.status}</span>
        </div>
        <div class="detail-item">
          <strong>Route:</strong>
          <span>${this.escapeHtml(schedule.routeName || 'Loading...')}</span>
        </div>
        <div class="detail-item">
          <strong>Due Date:</strong>
          <span>${this.formatDate(schedule.dueDate)} ${schedule.dueTime || ''}</span>
        </div>
        <div class="detail-item">
          <strong>Assigned To:</strong>
          <span>${this.escapeHtml(schedule.assignedTo || 'Unassigned')}</span>
        </div>
        <div class="detail-item">
          <strong>Priority:</strong>
          <span class="badge badge-priority-${schedule.priority?.toLowerCase()}">${schedule.priority}</span>
        </div>
      </div>

      ${schedule.notes && schedule.notes.length > 0 ? `
        <div class="detail-section">
          <h5>Notes Timeline</h5>
          <div class="notes-timeline">
            ${schedule.notes.map(note => `
              <div class="note-item">
                <div class="note-header">
                  <strong>${this.escapeHtml(note.author)}</strong>
                  <small>${this.formatDateTime(note.timestamp)}</small>
                </div>
                <div class="note-message">${this.escapeHtml(note.message)}</div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}

      ${schedule.executionId ? `
        <div style="margin-top: 2rem;">
          <button class="btn btn-primary" onclick="scheduleManagement.viewExecution('${schedule.executionId}')">
            <i class="fas fa-chart-line"></i> View Execution Results
          </button>
        </div>
      ` : ''}
    `;

    modal.style.display = 'flex';
  },

  /**
   * Edit schedule
   */
  async editSchedule(scheduleId) {
    try {
      const response = await api.get(`/api/schedules/${scheduleId}`);

      if (response.success) {
        const schedule = response.data;

        // Load routes
        const routesResponse = await api.get('/api/routes');
        if (routesResponse.success) {
          const routeSelect = document.getElementById('scheduleRoute');
          routeSelect.innerHTML = '<option value="">Select Route</option>' +
            routesResponse.data.map(route =>
              `<option value="${route.id}" ${route.id === schedule.routeId ? 'selected' : ''}>${this.escapeHtml(route.name)}</option>`
            ).join('');
        }

        // Fill form
        document.getElementById('scheduleId').value = schedule.id;
        document.getElementById('scheduleTitle').value = schedule.title;
        document.getElementById('scheduleDescription').value = schedule.description || '';
        document.getElementById('scheduleDueDate').value = schedule.dueDate;
        document.getElementById('scheduleDueTime').value = schedule.dueTime || '';
        document.getElementById('scheduleAssignedTo').value = schedule.assignedTo || '';
        document.getElementById('schedulePriority').value = schedule.priority;

        document.getElementById('scheduleModalTitle').textContent = 'Edit Schedule';
        document.getElementById('scheduleModal').style.display = 'flex';
      }
    } catch (error) {
      console.error('Error loading schedule:', error);
      showNotification('Failed to load schedule', 'error');
    }
  },

  /**
   * Delete schedule
   */
  async deleteSchedule(scheduleId) {
    if (!confirm('Are you sure you want to delete this schedule?')) {
      return;
    }

    try {
      const response = await api.delete(`/api/schedules/${scheduleId}`);

      if (response.success) {
        showNotification('Schedule deleted successfully', 'success');
        this.loadSchedules();
      }
    } catch (error) {
      console.error('Error deleting schedule:', error);
      showNotification(error.message || 'Failed to delete schedule', 'error');
    }
  },

  /**
   * Update statistics
   */
  updateStats() {
    const total = this.currentSchedules.length;
    const notStarted = this.currentSchedules.filter(s => s.status === 'Not Started').length;
    const open = this.currentSchedules.filter(s => s.status === 'Open').length;
    const closed = this.currentSchedules.filter(s => s.status === 'Closed').length;

    // Update stat cards if they exist
    const totalEl = document.getElementById('totalSchedules');
    const notStartedEl = document.getElementById('notStartedSchedules');
    const openEl = document.getElementById('openSchedules');
    const closedEl = document.getElementById('closedSchedules');

    if (totalEl) totalEl.textContent = total;
    if (notStartedEl) notStartedEl.textContent = notStarted;
    if (openEl) openEl.textContent = open;
    if (closedEl) closedEl.textContent = closed;
  },

  /**
   * Filter schedules by search term
   */
  filterSchedules(searchTerm) {
    const filtered = this.currentSchedules.filter(schedule => {
      const term = searchTerm.toLowerCase();
      return schedule.title.toLowerCase().includes(term) ||
             schedule.scheduleNumber.toLowerCase().includes(term) ||
             (schedule.assignedTo && schedule.assignedTo.toLowerCase().includes(term));
    });
    this.renderSchedules(filtered);
  },

  /**
   * Close modal
   */
  closeModal() {
    document.getElementById('scheduleModal').style.display = 'none';
    document.getElementById('scheduleDetailModal').style.display = 'none';
  },

  /**
   * Helper: Get status class
   */
  getStatusClass(status) {
    const map = {
      'Not Started': 'secondary',
      'Open': 'warning',
      'Closed': 'success'
    };
    return map[status] || 'secondary';
  },

  /**
   * Helper: Format date
   */
  formatDate(dateString) {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  },

  /**
   * Helper: Format datetime
   */
  formatDateTime(dateString) {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  },

  /**
   * Helper: Escape HTML
   */
  escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
};

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    if (window.location.hash === '#schedules') {
      scheduleManagement.init();
    }
  });
} else {
  if (window.location.hash === '#schedules') {
    scheduleManagement.init();
  }
}

// Re-initialize when navigating to schedules page
window.addEventListener('hashchange', () => {
  if (window.location.hash === '#schedules') {
    scheduleManagement.init();
  }
});
