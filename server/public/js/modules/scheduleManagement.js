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
   * Execute schedule (trigger patrol)
   */
  async executeSchedule(scheduleId) {
    if (!confirm('Are you sure you want to execute this patrol schedule? This will capture snapshots from all cameras and run AI analysis.')) {
      return;
    }

    // Show execution progress modal
    this.showExecutionProgress(scheduleId);

    try {
      const response = await api.post(`/api/schedules/${scheduleId}/execute`);

      if (response.success) {
        const execution = response.data.execution;

        // Update progress modal with results
        this.updateExecutionProgress(execution);

        showNotification('Patrol execution completed!', 'success');
        this.loadSchedules();
      }
    } catch (error) {
      console.error('Error executing schedule:', error);
      showNotification(error.message || 'Failed to execute schedule', 'error');
      this.closeExecutionProgress();
    }
  },

  /**
   * Show execution progress modal
   */
  showExecutionProgress(scheduleId) {
    const modal = document.getElementById('executionProgressModal');
    if (!modal) return;

    const progressBody = document.getElementById('executionProgressBody');
    progressBody.innerHTML = `
      <div style="text-align: center; padding: 2rem;">
        <div class="loading-spinner"></div>
        <h3 style="margin-top: 1rem;">Executing Patrol...</h3>
        <p>Processing patrol points, capturing snapshots, and analyzing images.</p>
        <p><small>This may take 1-2 minutes depending on number of cameras.</small></p>
      </div>
    `;

    modal.style.display = 'flex';
  },

  /**
   * Update execution progress with results
   */
  updateExecutionProgress(execution) {
    const progressBody = document.getElementById('executionProgressBody');

    const successCount = execution.pointResults.filter(p => p.status === 'completed').length;
    const failedCount = execution.pointResults.filter(p => p.status === 'failed').length;

    progressBody.innerHTML = `
      <div style="padding: 1rem;">
        <div style="text-align: center; margin-bottom: 2rem;">
          <i class="fas fa-check-circle" style="font-size: 3rem; color: #22c55e;"></i>
          <h3 style="margin-top: 1rem;">Execution Completed!</h3>
          <p>Report: <strong>${execution.reportNumber
            ? 'Report-' + String(execution.reportNumber).padStart(3, '0')
            : execution.id.substring(0, 20) + '...'}</strong></p>
        </div>

        <div class="stats-grid" style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; margin-bottom: 2rem;">
          <div class="stat-card">
            <div class="stat-value">${execution.summary.totalPoints}</div>
            <div class="stat-label">Total Points</div>
          </div>
          <div class="stat-card">
            <div class="stat-value" style="color: #22c55e;">${successCount}</div>
            <div class="stat-label">Completed</div>
          </div>
          <div class="stat-card">
            <div class="stat-value" style="color: #ef4444;">${failedCount}</div>
            <div class="stat-label">Failed</div>
          </div>
        </div>

        <div style="margin-bottom: 1rem;">
          <strong>Duration:</strong> ${execution.summary.duration}
        </div>

        <div style="margin-bottom: 1rem;">
          <strong>Status:</strong>
          <span class="badge badge-${execution.status === 'completed' ? 'success' : 'warning'}">
            ${execution.status}
          </span>
        </div>

        ${execution.summary.incidentsCreated > 0 ? `
          <div class="alert alert-warning">
            <i class="fas fa-exclamation-triangle"></i>
            ${execution.summary.incidentsCreated} incident(s) created from failed checks.
          </div>
        ` : ''}

        <div style="margin-top: 2rem; display: flex; gap: 1rem; justify-content: center;">
          <button class="btn btn-primary" onclick="scheduleManagement.viewExecution('${execution.id}')">
            <i class="fas fa-chart-line"></i> View Full Report
          </button>
          <button class="btn btn-secondary" onclick="scheduleManagement.closeExecutionProgress()">
            Close
          </button>
        </div>
      </div>
    `;
  },

  /**
   * Close execution progress modal
   */
  closeExecutionProgress() {
    const modal = document.getElementById('executionProgressModal');
    if (modal) {
      modal.style.display = 'none';
    }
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
