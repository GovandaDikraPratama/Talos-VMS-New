/**
 * Report Management Module
 * Handles execution history viewing and analysis
 */

const reportManagement = {
  currentExecutions: [],
  currentFilter: {},
  isInitialized: false,
  currentPage: 1,
  pageSize: 10,
  sortedData: [],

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

    this.sortedData = [...executions].sort((a, b) => new Date(b.startTime) - new Date(a.startTime));
    this.currentPage = 1;

    if (this.sortedData.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; padding: 2rem; color: #666;">
            <i class="fas fa-chart-line" style="font-size: 2rem; margin-bottom: 1rem;"></i>
            <p>No execution reports found</p>
          </td>
        </tr>
      `;
      document.getElementById('reportsPagination').innerHTML = '';
      return;
    }

    this.renderPageRows(tbody);
    this.renderPagination(this.sortedData.length, 'reportsPagination', 'reportManagement');
  },

  /**
   * Render current page rows
   */
  renderPageRows(tbody) {
    const start = (this.currentPage - 1) * this.pageSize;
    const pageData = this.sortedData.slice(start, start + this.pageSize);

    tbody.innerHTML = pageData.map(execution => {
      const successRate = execution.summary.totalPoints > 0
        ? Math.round((execution.summary.completedPoints / execution.summary.totalPoints) * 100)
        : 0;

      return `
        <tr onclick="reportManagement.viewExecutionDetail('${execution.id}')" style="cursor: pointer;">
          <td>
            <strong>${this.formatReportNumber(execution)}</strong>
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
            <button class="btn btn-sm btn-whatsapp"
                    onclick="event.stopPropagation(); whatsappModule.openSendModal('${execution.id}', '${this.formatReportNumber(execution)}')"
                    title="Kirim ke WhatsApp">
              <i class="fab fa-whatsapp"></i>
            </button>
          </td>
        </tr>
      `;
    }).join('');
  },

  /**
   * Navigate to a specific page
   */
  goToPage(page) {
    const totalPages = Math.ceil(this.sortedData.length / this.pageSize);
    if (page < 1 || page > totalPages) return;
    this.currentPage = page;
    const tbody = document.getElementById('executionsTableBody');
    this.renderPageRows(tbody);
    this.renderPagination(this.sortedData.length, 'reportsPagination', 'reportManagement');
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
   * Show execution detail modal (redesigned)
   */
  showExecutionDetail(execution) {
    const modal = document.getElementById('executionDetailModal');
    if (!modal) return;

    const detailBody = document.getElementById('executionDetailBody');
    const successRate = execution.summary.totalPoints > 0
      ? Math.round((execution.summary.completedPoints / execution.summary.totalPoints) * 100)
      : 0;

    const rateColor = successRate >= 70 ? '#22c55e' : successRate >= 30 ? '#f59e0b' : '#ef4444';

    detailBody.innerHTML = `
      <div class="exec-detail">

        <!-- HEADER -->
        <div class="exec-detail-header">
          <div class="exec-detail-title">
            <h3>${this.escapeHtml(execution.routeName)}</h3>
            <div class="exec-detail-meta-row">
              <span class="exec-id-badge">${this.formatReportNumber(execution)}</span>
              <span class="exec-meta-sep">&middot;</span>
              <span class="exec-meta-item"><i class="fas fa-calendar-alt"></i> ${this.escapeHtml(execution.scheduleName)}</span>
            </div>
          </div>
          <span class="badge badge-${this.getStatusClass(execution.status)} exec-status-badge">
            ${execution.status.toUpperCase()}
          </span>
        </div>

        <!-- STATS BAR -->
        <div class="exec-stats-bar">
          <div class="exec-stat-item">
            <i class="fas fa-map-marker-alt"></i>
            <span class="exec-stat-value">${execution.summary.totalPoints}</span>
            <span class="exec-stat-label">Total Points</span>
          </div>
          <div class="exec-stat-item success">
            <i class="fas fa-check-circle"></i>
            <span class="exec-stat-value">${execution.summary.completedPoints}</span>
            <span class="exec-stat-label">Completed</span>
          </div>
          <div class="exec-stat-item danger">
            <i class="fas fa-times-circle"></i>
            <span class="exec-stat-value">${execution.summary.totalPoints - execution.summary.completedPoints}</span>
            <span class="exec-stat-label">Failed</span>
          </div>
          <div class="exec-stat-item">
            <i class="fas fa-chart-pie"></i>
            <span class="exec-stat-value" style="color:${rateColor}">${successRate}%</span>
            <span class="exec-stat-label">Success Rate</span>
            <div class="exec-stat-bar"><div class="exec-stat-bar-fill" style="width:${successRate}%;background:${rateColor}"></div></div>
          </div>
          <div class="exec-stat-item success">
            <i class="fas fa-clipboard-check"></i>
            <span class="exec-stat-value">${execution.summary.passedChecks}</span>
            <span class="exec-stat-label">Passed Checks</span>
          </div>
          <div class="exec-stat-item warning">
            <i class="fas fa-exclamation-triangle"></i>
            <span class="exec-stat-value">${execution.summary.failedChecks}</span>
            <span class="exec-stat-label">Failed Checks</span>
          </div>
        </div>

        <!-- METADATA GRID -->
        <div class="exec-meta-grid">
          <div class="exec-meta-card">
            <span class="exec-meta-label"><i class="fas fa-route"></i> Route</span>
            <span class="exec-meta-value">${this.escapeHtml(execution.routeName)}</span>
          </div>
          <div class="exec-meta-card">
            <span class="exec-meta-label"><i class="fas fa-calendar-alt"></i> Schedule</span>
            <span class="exec-meta-value">${this.escapeHtml(execution.scheduleName)}</span>
          </div>
          <div class="exec-meta-card">
            <span class="exec-meta-label"><i class="fas fa-stopwatch"></i> Duration</span>
            <span class="exec-meta-value">${execution.summary.duration || '&mdash;'}</span>
          </div>
          <div class="exec-meta-card">
            <span class="exec-meta-label"><i class="fas fa-play-circle"></i> Start Time</span>
            <span class="exec-meta-value">${this.formatDateTime(execution.startTime)}</span>
          </div>
          <div class="exec-meta-card">
            <span class="exec-meta-label"><i class="fas fa-stop-circle"></i> End Time</span>
            <span class="exec-meta-value">${this.formatDateTime(execution.endTime)}</span>
          </div>
          <div class="exec-meta-card ${execution.summary.incidentsCreated > 0 ? 'exec-meta-card--warn' : ''}">
            <span class="exec-meta-label"><i class="fas fa-exclamation-circle"></i> Incidents</span>
            <span class="exec-meta-value">${execution.summary.incidentsCreated}</span>
          </div>
        </div>

        <!-- POINT RESULTS -->
        <div class="exec-section">
          <h4 class="exec-section-title">
            <i class="fas fa-map-signs"></i> Point-by-Point Results
            <span class="exec-section-count">${execution.pointResults.length} points</span>
          </h4>
          <div class="exec-point-list">
            ${execution.pointResults.map(point => this.renderPointResult(point)).join('')}
          </div>
        </div>

        <!-- INCIDENTS -->
        ${execution.incidents && execution.incidents.length > 0 ? `
          <div class="exec-section">
            <h4 class="exec-section-title">
              <i class="fas fa-fire-alt"></i> Related Incidents
              <span class="exec-section-count">${execution.incidents.length}</span>
            </h4>
            <div class="exec-incidents-list">
              ${execution.incidents.map(incident => `
                <div class="exec-incident-card exec-incident--${incident.status.toLowerCase()}"
                     onclick="reportManagement.viewIncident('${incident.id}')">
                  <div class="exec-incident-top">
                    <strong>${this.escapeHtml(incident.title)}</strong>
                    <span class="badge badge-${this.getStatusClass(incident.status)}">${incident.status}</span>
                  </div>
                  <p class="exec-incident-desc">${this.escapeHtml(incident.description || 'No description')}</p>
                  <span class="exec-incident-arrow"><i class="fas fa-arrow-right"></i></span>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

      </div>
    `;

    // Inject action buttons into modal header
    const headerActions = document.getElementById('executionDetailHeaderActions');
    if (headerActions) {
      headerActions.innerHTML = `
        <button class="btn btn-sm btn-danger"
                onclick="window.open('/api/executions/${execution.id}/report', '_blank')"
                title="Download as PDF">
          <i class="fas fa-file-pdf"></i> Download PDF
        </button>
        <button class="btn btn-sm btn-whatsapp"
                onclick="whatsappModule.openSendModal('${execution.id}', '${this.formatReportNumber(execution)}')"
                title="Kirim ke WhatsApp">
          <i class="fab fa-whatsapp"></i> Kirim ke WA
        </button>`;
    }

    modal.style.display = 'flex';
  },

  /**
   * Render single point result (redesigned)
   */
  renderPointResult(point) {
    const isCompleted = point.status === 'completed';
    const statusIcon = isCompleted
      ? '<i class="fas fa-check-circle" style="color:#22c55e"></i>'
      : '<i class="fas fa-times-circle" style="color:#ef4444"></i>';

    // Checklist progress
    let checklistHtml = '';
    if (point.checklistVerification) {
      const cv = point.checklistVerification;
      const total = cv.passedChecks + cv.failedChecks;
      const pct = total > 0 ? Math.round((cv.passedChecks / total) * 100) : 0;
      const pctColor = pct >= 70 ? '#22c55e' : pct >= 40 ? '#f59e0b' : '#ef4444';

      checklistHtml = `
        <div class="exec-point-checklist">
          <div class="exec-checklist-header">
            <span class="exec-checklist-name">${this.escapeHtml(cv.checklistName)}</span>
            <span class="exec-checklist-score" style="color:${pctColor}">${cv.passedChecks}/${total} pass</span>
          </div>
          <div class="exec-progress-bar">
            <div class="exec-progress-fill" style="width:${pct}%;background:${pctColor}"></div>
          </div>
          <div class="exec-checklist-items">
            ${cv.items.map(item => `
              <div class="exec-check-item exec-check-item--${item.status}">
                <span class="exec-check-icon">${item.status === 'pass' ? '✅' : '❌'}</span>
                <div class="exec-check-body">
                  <span class="exec-check-text">${this.escapeHtml(item.checklistItem)}</span>
                  ${item.status === 'fail' && item.aiReasoning ? `
                    <span class="exec-check-reason">${this.escapeHtml(item.aiReasoning)}</span>
                  ` : ''}
                </div>
                <span class="exec-check-priority exec-priority--${item.priority}">${item.priority}</span>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    // AI Analysis (collapsible)
    let aiHtml = '';
    if (point.aiAnalysis) {
      const shortText = point.aiAnalysis.length > 200
        ? point.aiAnalysis.substring(0, 200) + '\u2026'
        : point.aiAnalysis;
      const needsToggle = point.aiAnalysis.length > 200;
      const uid = `ai-${point.ordinal}-${Date.now()}`;

      aiHtml = `
        <div class="exec-ai-section">
          <div class="exec-ai-header">
            <i class="fas fa-robot"></i> <strong>AI Analysis</strong>
          </div>
          <div class="exec-ai-body">
            <p class="exec-ai-short" id="${uid}-short">${this.escapeHtml(shortText)}</p>
            ${needsToggle ? `
              <p class="exec-ai-full" id="${uid}-full" style="display:none">${this.escapeHtml(point.aiAnalysis)}</p>
              <button class="exec-ai-toggle" onclick="reportManagement.toggleAiAnalysis(this, '${uid}')">
                <i class="fas fa-chevron-down"></i> Show more
              </button>
            ` : ''}
          </div>
        </div>
      `;
    }

    const hasImage = !!point.snapshotUrl;

    return `
      <div class="exec-point-card ${isCompleted ? 'exec-point--completed' : 'exec-point--failed'}">
        <!-- Point Header -->
        <div class="exec-point-header">
          <div class="exec-point-title">
            ${statusIcon}
            <strong>Point ${point.ordinal}: ${this.escapeHtml(point.locationName)}</strong>
          </div>
          <div class="exec-point-meta">
            ${point.duration ? `<span class="exec-point-duration"><i class="fas fa-clock"></i> ${point.duration}</span>` : ''}
            <span class="badge badge-${isCompleted ? 'success' : 'danger'}">${point.status}</span>
          </div>
        </div>

        ${point.error ? `
          <div class="exec-point-error">
            <i class="fas fa-exclamation-circle"></i> ${this.escapeHtml(point.error)}
          </div>
        ` : ''}

        <!-- Point Body: two-column when image exists -->
        <div class="exec-point-body ${hasImage ? 'exec-point-body--split' : ''}">
          ${hasImage ? `
            <div class="exec-point-image">
              <img src="${point.snapshotUrl}" alt="Snapshot Point ${point.ordinal}"
                   onclick="reportManagement.viewSnapshot('${point.snapshotUrl}')"
                   loading="lazy">
              <div class="exec-point-image-label">
                <i class="fas fa-camera"></i> ${this.escapeHtml(point.locationName)}
              </div>
            </div>
          ` : ''}
          <div class="exec-point-details">
            ${checklistHtml}
            ${aiHtml}
            ${!checklistHtml && !aiHtml && isCompleted ? `<p class="exec-point-ok"><i class="fas fa-check"></i> Point completed successfully</p>` : ''}
          </div>
        </div>
      </div>
    `;
  },

  /**
   * Toggle AI analysis expand/collapse
   */
  toggleAiAnalysis(btn, uid) {
    const shortEl = document.getElementById(`${uid}-short`);
    const fullEl = document.getElementById(`${uid}-full`);
    const isExpanded = fullEl.style.display !== 'none';

    if (isExpanded) {
      shortEl.style.display = '';
      fullEl.style.display = 'none';
      btn.innerHTML = '<i class="fas fa-chevron-down"></i> Show more';
    } else {
      shortEl.style.display = 'none';
      fullEl.style.display = '';
      btn.innerHTML = '<i class="fas fa-chevron-up"></i> Show less';
    }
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
             execution.scheduleName.toLowerCase().includes(term) ||
             this.formatReportNumber(execution).toLowerCase().includes(term);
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
   * Helper: Format report number (Report-001, Report-002, ...)
   */
  formatReportNumber(execution) {
    if (execution.reportNumber) {
      return `Report-${String(execution.reportNumber).padStart(3, '0')}`;
    }
    return execution.id.substring(0, 12) + '...';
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
