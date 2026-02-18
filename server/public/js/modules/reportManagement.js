/**
 * Report Management Module
 * Handles execution history viewing and analysis
 */

const reportManagement = {
  currentExecutions: [],
  currentFilter: {},
  isInitialized: false,

  /**
   * Initialize the module
   */
  init() {
    console.log('📊 Initializing Report Management...');

    // Only attach listeners once
    if (!this.isInitialized) {
      this.attachEventListeners();
      this.isInitialized = true;
      console.log('✅ Event listeners attached');
    }

    // Always reload data when visiting page
    this.loadExecutions();
  },

  /**
   * Attach event listeners
   */
  attachEventListeners() {
    // Filter inputs
    const routeFilter = document.getElementById('reportRouteFilter');
    const statusFilter = document.getElementById('reportStatusFilter');
    const dateFromFilter = document.getElementById('reportDateFrom');
    const dateToFilter = document.getElementById('reportDateTo');

    if (routeFilter) {
      routeFilter.addEventListener('change', () => this.applyFilters());
    }
    if (statusFilter) {
      statusFilter.addEventListener('change', () => this.applyFilters());
    }
    if (dateFromFilter) {
      dateFromFilter.addEventListener('change', () => this.applyFilters());
    }
    if (dateToFilter) {
      dateToFilter.addEventListener('change', () => this.applyFilters());
    }

    // Search input
    const searchInput = document.getElementById('reportSearch');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.filterExecutions(e.target.value);
      });
    }

    // Refresh button
    const refreshBtn = document.getElementById('refreshReportsBtn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => this.loadExecutions());
    }
  },

  /**
   * Load executions from API
   */
  async loadExecutions() {
    try {
      const params = new URLSearchParams();

      if (this.currentFilter.routeId) {
        params.append('routeId', this.currentFilter.routeId);
      }
      if (this.currentFilter.status) {
        params.append('status', this.currentFilter.status);
      }
      if (this.currentFilter.dateFrom) {
        params.append('dateFrom', this.currentFilter.dateFrom);
      }
      if (this.currentFilter.dateTo) {
        params.append('dateTo', this.currentFilter.dateTo);
      }

      const response = await api.get(`/api/executions?${params.toString()}`);

      if (response.success) {
        this.currentExecutions = response.data;
        this.renderExecutions(this.currentExecutions);
        this.updateStats();
        this.loadFilterOptions();
      }
    } catch (error) {
      console.error('Error loading executions:', error);
      showNotification('Failed to load execution reports', 'error');
    }
  },

  /**
   * Load filter options (routes)
   */
  async loadFilterOptions() {
    try {
      const routesResponse = await api.get('/api/routes');
      if (routesResponse.success) {
        const routeFilter = document.getElementById('reportRouteFilter');
        if (routeFilter && routeFilter.options.length === 2) { // Only has "All Routes" and placeholder
          routeFilter.innerHTML = '<option value="">All Routes</option>' +
            routesResponse.data.map(route =>
              `<option value="${route.id}">${this.escapeHtml(route.name)}</option>`
            ).join('');
        }
      }
    } catch (error) {
      console.error('Error loading routes:', error);
    }
  },

  /**
   * Apply filters
   */
  applyFilters() {
    this.currentFilter = {
      routeId: document.getElementById('reportRouteFilter')?.value || '',
      status: document.getElementById('reportStatusFilter')?.value || '',
      dateFrom: document.getElementById('reportDateFrom')?.value || '',
      dateTo: document.getElementById('reportDateTo')?.value || ''
    };
    this.loadExecutions();
  },

  /**
   * Render executions table
   */
  renderExecutions(executions) {
    const tbody = document.getElementById('executionsTableBody');
    if (!tbody) return;

    if (executions.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; padding: 2rem; color: #666;">
            <i class="fas fa-chart-line" style="font-size: 2rem; margin-bottom: 1rem;"></i>
            <p>No execution reports found</p>
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = executions.map(execution => {
      const successRate = execution.summary.totalPoints > 0
        ? Math.round((execution.summary.completedPoints / execution.summary.totalPoints) * 100)
        : 0;

      return `
        <tr onclick="reportManagement.viewExecutionDetail('${execution.id}')" style="cursor: pointer;">
          <td>
            <strong>${execution.id.substring(0, 12)}...</strong>
          </td>
          <td>${this.escapeHtml(execution.routeName)}</td>
          <td>${this.escapeHtml(execution.scheduleName)}</td>
          <td>
            ${this.formatDateTime(execution.startTime)}
          </td>
          <td>
            <span class="badge badge-${this.getStatusClass(execution.status)}">
              ${execution.status}
            </span>
          </td>
          <td>
            <div style="display: flex; align-items: center; gap: 0.5rem;">
              <div class="progress-bar" style="flex: 1;">
                <div class="progress-fill" style="width: ${successRate}%; background: ${successRate > 70 ? '#22c55e' : successRate > 30 ? '#f59e0b' : '#ef4444'};"></div>
              </div>
              <small>${execution.summary.completedPoints}/${execution.summary.totalPoints}</small>
            </div>
          </td>
          <td>
            <button class="btn btn-sm btn-primary" onclick="event.stopPropagation(); reportManagement.viewExecutionDetail('${execution.id}')" title="View Details">
              <i class="fas fa-eye"></i>
            </button>
            ${execution.summary.incidentsCreated > 0 ? `
              <button class="btn btn-sm btn-warning" onclick="event.stopPropagation(); reportManagement.viewIncidents('${execution.id}')" title="${execution.summary.incidentsCreated} Incidents">
                <i class="fas fa-exclamation-triangle"></i> ${execution.summary.incidentsCreated}
              </button>
            ` : ''}
          </td>
        </tr>
      `;
    }).join('');
  },

  /**
   * View execution detail
   */
  async viewExecutionDetail(executionId) {
    try {
      const response = await api.get(`/api/executions/${executionId}`);

      if (response.success) {
        const execution = response.data;
        this.showExecutionDetail(execution);
      }
    } catch (error) {
      console.error('Error loading execution detail:', error);
      showNotification('Failed to load execution details', 'error');
    }
  },

  /**
   * Show execution detail modal
   */
  showExecutionDetail(execution) {
    const modal = document.getElementById('executionDetailModal');
    if (!modal) return;

    const detailBody = document.getElementById('executionDetailBody');

    const successRate = execution.summary.totalPoints > 0
      ? Math.round((execution.summary.completedPoints / execution.summary.totalPoints) * 100)
      : 0;

    detailBody.innerHTML = `
      <div class="execution-detail">
        <!-- Header -->
        <div class="detail-header">
          <div>
            <h3>Execution Report</h3>
            <p class="text-muted">ID: ${execution.id}</p>
          </div>
          <span class="badge badge-${this.getStatusClass(execution.status)}" style="font-size: 1rem; padding: 0.5rem 1rem;">
            ${execution.status}
          </span>
        </div>

        <!-- Summary Stats -->
        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-value">${execution.summary.totalPoints}</div>
            <div class="stat-label">Total Points</div>
          </div>
          <div class="stat-card">
            <div class="stat-value" style="color: #22c55e;">${execution.summary.completedPoints}</div>
            <div class="stat-label">Completed</div>
          </div>
          <div class="stat-card">
            <div class="stat-value" style="color: #ef4444;">${execution.summary.totalPoints - execution.summary.completedPoints}</div>
            <div class="stat-label">Failed</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${successRate}%</div>
            <div class="stat-label">Success Rate</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${execution.summary.passedChecks}</div>
            <div class="stat-label">Passed Checks</div>
          </div>
          <div class="stat-card">
            <div class="stat-value" style="color: #f59e0b;">${execution.summary.failedChecks}</div>
            <div class="stat-label">Failed Checks</div>
          </div>
        </div>

        <!-- Execution Info -->
        <div class="detail-grid">
          <div class="detail-item">
            <strong>Route:</strong>
            <span>${this.escapeHtml(execution.routeName)}</span>
          </div>
          <div class="detail-item">
            <strong>Schedule:</strong>
            <span>${this.escapeHtml(execution.scheduleName)}</span>
          </div>
          <div class="detail-item">
            <strong>Start Time:</strong>
            <span>${this.formatDateTime(execution.startTime)}</span>
          </div>
          <div class="detail-item">
            <strong>End Time:</strong>
            <span>${this.formatDateTime(execution.endTime)}</span>
          </div>
          <div class="detail-item">
            <strong>Duration:</strong>
            <span>${execution.summary.duration}</span>
          </div>
          <div class="detail-item">
            <strong>Incidents Created:</strong>
            <span>${execution.summary.incidentsCreated}</span>
          </div>
        </div>

        <!-- Point Results -->
        <div class="detail-section">
          <h4>Point-by-Point Results</h4>
          <div class="point-results">
            ${execution.pointResults.map(point => this.renderPointResult(point)).join('')}
          </div>
        </div>

        <!-- Incidents -->
        ${execution.incidents && execution.incidents.length > 0 ? `
          <div class="detail-section">
            <h4>Related Incidents (${execution.incidents.length})</h4>
            <div class="incidents-list">
              ${execution.incidents.map(incident => `
                <div class="incident-item" onclick="reportManagement.viewIncident('${incident.id}')">
                  <div class="incident-header">
                    <strong>${this.escapeHtml(incident.title)}</strong>
                    <span class="badge badge-${incident.status.toLowerCase()}">${incident.status}</span>
                  </div>
                  <p class="text-muted">${this.escapeHtml(incident.description || 'No description')}</p>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    `;

    modal.style.display = 'flex';
  },

  /**
   * Render single point result
   */
  renderPointResult(point) {
    const statusIcon = point.status === 'completed'
      ? '<i class="fas fa-check-circle" style="color: #22c55e;"></i>'
      : '<i class="fas fa-times-circle" style="color: #ef4444;"></i>';

    return `
      <div class="point-result-card ${point.status}">
        <div class="point-header">
          <div>
            ${statusIcon}
            <strong>Point ${point.ordinal}: ${this.escapeHtml(point.locationName)}</strong>
          </div>
          <span class="badge badge-${point.status === 'completed' ? 'success' : 'danger'}">
            ${point.status}
          </span>
        </div>

        ${point.snapshotUrl ? `
          <div class="point-snapshot">
            <img src="${point.snapshotUrl}" alt="Snapshot" onclick="reportManagement.viewSnapshot('${point.snapshotUrl}')" style="cursor: pointer;">
          </div>
        ` : ''}

        ${point.error ? `
          <div class="alert alert-danger">
            <i class="fas fa-exclamation-circle"></i>
            <strong>Error:</strong> ${this.escapeHtml(point.error)}
          </div>
        ` : ''}

        ${point.checklistVerification ? `
          <div class="checklist-results">
            <strong>Checklist Verification:</strong>
            <div class="checklist-items">
              ${point.checklistVerification.items.map(item => `
                <div class="checklist-item ${item.status}">
                  <i class="fas fa-${item.status === 'pass' ? 'check' : 'times'}"></i>
                  <span>${this.escapeHtml(item.checklistItem)}</span>
                  ${item.aiReasoning ? `<small class="text-muted">${item.status === 'pass' ? '<i class="fas fa-check-circle" style="color: #27ae60;"></i>' : this.escapeHtml(item.aiReasoning)}</small>` : ''}
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        ${point.aiAnalysis ? `
          <div class="ai-analysis">
            <strong>AI Analysis:</strong>
            <p>${this.escapeHtml(point.aiAnalysis)}</p>
          </div>
        ` : ''}
      </div>
    `;
  },

  /**
   * View snapshot in modal
   */
  viewSnapshot(snapshotUrl) {
    const modal = document.getElementById('snapshotViewModal');
    if (!modal) return;

    const img = document.getElementById('snapshotViewImage');
    if (img) {
      img.src = snapshotUrl;
    }

    modal.style.display = 'flex';
  },

  /**
   * View incidents for execution
   */
  viewIncidents(executionId) {
    window.location.hash = 'incidents';
    setTimeout(() => {
      if (typeof incidentManagement !== 'undefined') {
        incidentManagement.filterByExecution(executionId);
      }
    }, 100);
  },

  /**
   * View single incident
   */
  viewIncident(incidentId) {
    window.location.hash = 'incidents';
    setTimeout(() => {
      if (typeof incidentManagement !== 'undefined') {
        incidentManagement.viewIncident(incidentId);
      }
    }, 100);
  },

  /**
   * Update statistics
   */
  updateStats() {
    const total = this.currentExecutions.length;
    const completed = this.currentExecutions.filter(e => e.status === 'completed').length;
    const partial = this.currentExecutions.filter(e => e.status === 'partial').length;
    const failed = this.currentExecutions.filter(e => e.status === 'failed').length;

    // Calculate average success rate
    let totalSuccessRate = 0;
    this.currentExecutions.forEach(exec => {
      if (exec.summary.totalPoints > 0) {
        totalSuccessRate += (exec.summary.completedPoints / exec.summary.totalPoints) * 100;
      }
    });
    const avgSuccessRate = total > 0 ? Math.round(totalSuccessRate / total) : 0;

    // Update stat cards if they exist
    const totalEl = document.getElementById('totalExecutions');
    const completedEl = document.getElementById('completedExecutions');
    const partialEl = document.getElementById('partialExecutions');
    const avgRateEl = document.getElementById('avgSuccessRate');

    if (totalEl) totalEl.textContent = total;
    if (completedEl) completedEl.textContent = completed;
    if (partialEl) partialEl.textContent = partial;
    if (avgRateEl) avgRateEl.textContent = avgSuccessRate + '%';
  },

  /**
   * Filter executions by search term
   */
  filterExecutions(searchTerm) {
    const filtered = this.currentExecutions.filter(execution => {
      const term = searchTerm.toLowerCase();
      return execution.id.toLowerCase().includes(term) ||
             execution.routeName.toLowerCase().includes(term) ||
             execution.scheduleName.toLowerCase().includes(term);
    });
    this.renderExecutions(filtered);
  },

  /**
   * Close modal
   */
  closeModal() {
    document.getElementById('executionDetailModal').style.display = 'none';
    document.getElementById('snapshotViewModal').style.display = 'none';
  },

  /**
   * Helper: Get status class
   */
  getStatusClass(status) {
    const map = {
      'completed': 'success',
      'partial': 'warning',
      'failed': 'danger'
    };
    return map[status] || 'secondary';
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
    if (window.location.hash === '#reports') {
      reportManagement.init();
    }
  });
} else {
  if (window.location.hash === '#reports') {
    reportManagement.init();
  }
}

// Re-initialize when navigating to reports page
window.addEventListener('hashchange', () => {
  if (window.location.hash === '#reports') {
    reportManagement.init();
  }
});
