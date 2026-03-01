/**
 * Incident Management Module
 * Handles incident tracking, workflow, and resolution
 */

const incidentManagement = {
  currentIncidents: [],
  currentFilter: { status: 'all' },
  isInitialized: false,
  currentPage: 1,
  pageSize: 10,
  sortedData: [],

  /**
   * Initialize the module
   */
  init() {
    console.log('🚨 Initializing Incident Management...');

    // Only attach listeners once
    if (!this.isInitialized) {
      this.attachEventListeners();
      this.isInitialized = true;
      console.log('✅ Event listeners attached');
    }

    // Always reload data when visiting page
    this.loadIncidents();
  },

  /**
   * Attach event listeners
   */
  attachEventListeners() {
    // Add incident button
    const addBtn = document.getElementById('addIncidentBtn');
    if (addBtn) {
      addBtn.addEventListener('click', () => this.showAddIncidentModal());
    }

    // Incident form submit
    const incidentForm = document.getElementById('incidentForm');
    if (incidentForm) {
      incidentForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.saveIncident();
      });
    }

    // Status filter tabs
    const filterTabs = document.querySelectorAll('.incident-filter-tab');
    filterTabs.forEach(tab => {
      tab.addEventListener('click', (e) => {
        filterTabs.forEach(t => t.classList.remove('active'));
        e.target.classList.add('active');
        this.currentFilter.status = e.target.dataset.status;
        this.loadIncidents();
      });
    });

    // Additional filters
    const priorityFilter = document.getElementById('incidentPriorityFilter');
    const locationFilter = document.getElementById('incidentLocationFilter');

    if (priorityFilter) {
      priorityFilter.addEventListener('change', () => this.applyFilters());
    }
    if (locationFilter) {
      locationFilter.addEventListener('change', () => this.applyFilters());
    }

    // Search input
    const searchInput = document.getElementById('incidentSearch');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.filterIncidents(e.target.value);
      });
    }

    // Note form submit
    const noteForm = document.getElementById('incidentNoteForm');
    if (noteForm) {
      noteForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.addNote();
      });
    }
  },

  /**
   * Load incidents from API
   */
  async loadIncidents() {
    try {
      const params = new URLSearchParams();

      if (this.currentFilter.status && this.currentFilter.status !== 'all') {
        params.append('status', this.currentFilter.status);
      }
      if (this.currentFilter.priority) {
        params.append('priority', this.currentFilter.priority);
      }
      if (this.currentFilter.locationId) {
        params.append('locationId', this.currentFilter.locationId);
      }
      if (this.currentFilter.executionId) {
        params.append('executionId', this.currentFilter.executionId);
      }

      const response = await api.get(`/api/incidents?${params.toString()}`);

      if (response.success) {
        this.currentIncidents = response.data;
        this.renderIncidents(this.currentIncidents);
        this.updateStats();
        this.loadFilterOptions();
      }
    } catch (error) {
      console.error('Error loading incidents:', error);
      showNotification('Failed to load incidents', 'error');
    }
  },

  /**
   * Load filter options
   */
  async loadFilterOptions() {
    try {
      const locationsResponse = await api.get('/api/locations');
      if (locationsResponse.success) {
        const locationFilter = document.getElementById('incidentLocationFilter');
        if (locationFilter && locationFilter.options.length === 1) {
          locationFilter.innerHTML = '<option value="">All Locations</option>' +
            locationsResponse.data.map(loc =>
              `<option value="${loc.id}">${this.escapeHtml(loc.name)}</option>`
            ).join('');
        }
      }
    } catch (error) {
      console.error('Error loading locations:', error);
    }
  },

  /**
   * Apply filters
   */
  applyFilters() {
    this.currentFilter.priority = document.getElementById('incidentPriorityFilter')?.value || '';
    this.currentFilter.locationId = document.getElementById('incidentLocationFilter')?.value || '';
    this.loadIncidents();
  },

  /**
   * Filter by execution (called from reports page)
   */
  filterByExecution(executionId) {
    this.currentFilter.executionId = executionId;
    this.loadIncidents();
  },

  /**
   * Render incidents table
   */
  renderIncidents(incidents) {
    const tbody = document.getElementById('incidentsTableBody');
    if (!tbody) return;

    this.sortedData = [...incidents].sort((a, b) => b.id.localeCompare(a.id));
    this.currentPage = 1;

    if (this.sortedData.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; padding: 2rem; color: #666;">
            <i class="fas fa-clipboard-check" style="font-size: 2rem; margin-bottom: 1rem;"></i>
            <p>No incidents found</p>
          </td>
        </tr>
      `;
      document.getElementById('incidentsPagination').innerHTML = '';
      return;
    }

    this.renderPageRows(tbody);
    this.renderPagination(this.sortedData.length, 'incidentsPagination', 'incidentManagement');
  },

  /**
   * Render current page rows
   */
  renderPageRows(tbody) {
    const start = (this.currentPage - 1) * this.pageSize;
    const pageData = this.sortedData.slice(start, start + this.pageSize);

    tbody.innerHTML = pageData.map(incident => `
      <tr onclick="incidentManagement.viewIncident('${incident.id}')" style="cursor: pointer;">
        <td>
          <strong>${incident.id}</strong>
        </td>
        <td>${this.escapeHtml(incident.title)}</td>
        <td>${this.escapeHtml(incident.locationName || 'N/A')}</td>
        <td>
          <span class="badge badge-priority-${incident.priority.toLowerCase()}">
            ${incident.priority}
          </span>
        </td>
        <td>
          <span class="badge badge-${this.getStatusClass(incident.status)}">
            ${incident.status}
          </span>
        </td>
        <td>${this.formatDateTime(incident.createdAt)}</td>
        <td>
          <div class="action-buttons" onclick="event.stopPropagation();">
            ${incident.status === 'Draft' ? `
              <button class="btn btn-sm btn-success" onclick="incidentManagement.confirmIncident('${incident.id}')" title="Confirm">
                <i class="fas fa-check"></i>
              </button>
            ` : ''}
            ${incident.status === 'Open' ? `
              <button class="btn btn-sm btn-primary" onclick="incidentManagement.showResolveModal('${incident.id}')" title="Resolve">
                <i class="fas fa-check-double"></i>
              </button>
            ` : ''}
            <button class="btn btn-sm btn-info" onclick="incidentManagement.viewIncident('${incident.id}')" title="View">
              <i class="fas fa-eye"></i>
            </button>
            ${incident.status === 'Draft' ? `
              <button class="btn btn-sm btn-danger" onclick="incidentManagement.deleteIncident('${incident.id}')" title="Delete">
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
    const tbody = document.getElementById('incidentsTableBody');
    this.renderPageRows(tbody);
    this.renderPagination(this.sortedData.length, 'incidentsPagination', 'incidentManagement');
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
   * Show add incident modal
   */
  async showAddIncidentModal() {
    // Load locations for dropdown
    try {
      const response = await api.get('/api/locations');
      if (response.success) {
        const locationSelect = document.getElementById('incidentLocation');
        locationSelect.innerHTML = '<option value="">Select Location (Optional)</option>' +
          response.data.map(loc =>
            `<option value="${loc.id}">${this.escapeHtml(loc.name)}</option>`
          ).join('');
      }
    } catch (error) {
      console.error('Error loading locations:', error);
    }

    // Reset form
    document.getElementById('incidentForm').reset();
    document.getElementById('incidentId').value = '';
    document.getElementById('incidentModalTitle').textContent = 'Create New Incident';

    // Show modal
    document.getElementById('incidentModal').style.display = 'flex';
  },

  /**
   * Save incident
   */
  async saveIncident() {
    const incidentId = document.getElementById('incidentId').value;
    const formData = {
      title: document.getElementById('incidentTitle').value,
      description: document.getElementById('incidentDescription').value,
      priority: document.getElementById('incidentPriority').value,
      category: document.getElementById('incidentCategory').value,
      locationId: document.getElementById('incidentLocation').value || null,
      reporter: document.getElementById('incidentReporter').value
    };

    // Validation
    if (!formData.title) {
      showNotification('Please enter incident title', 'error');
      return;
    }

    try {
      let response;
      if (incidentId) {
        // Update
        response = await api.put(`/api/incidents/${incidentId}`, formData);
      } else {
        // Create
        response = await api.post('/api/incidents', formData);
      }

      if (response.success) {
        showNotification(
          incidentId ? 'Incident updated successfully' : 'Incident created successfully',
          'success'
        );
        this.closeModal();
        this.loadIncidents();
      }
    } catch (error) {
      console.error('Error saving incident:', error);
      showNotification(error.message || 'Failed to save incident', 'error');
    }
  },

  /**
   * View incident detail
   */
  async viewIncident(incidentId) {
    try {
      const response = await api.get(`/api/incidents/${incidentId}`);

      if (response.success) {
        const incident = response.data;
        this.showIncidentDetail(incident);
      }
    } catch (error) {
      console.error('Error loading incident:', error);
      showNotification('Failed to load incident details', 'error');
    }
  },

  /**
   * Show incident detail modal
   */
  showIncidentDetail(incident) {
    const modal = document.getElementById('incidentDetailModal');
    if (!modal) return;

    const detailBody = document.getElementById('incidentDetailBody');
    detailBody.innerHTML = `
      <div class="incident-detail">
        <!-- Header -->
        <div class="detail-header">
          <div>
            <h3>${this.escapeHtml(incident.title)}</h3>
            <p class="text-muted">ID: ${incident.id}</p>
          </div>
          <span class="badge badge-${this.getStatusClass(incident.status)}" style="font-size: 1rem; padding: 0.5rem 1rem;">
            ${incident.status}
          </span>
        </div>

        <!-- Snapshot -->
        ${incident.snapshotUrl ? `
          <div class="incident-snapshot">
            <img src="${incident.snapshotUrl}" alt="Incident snapshot" onclick="incidentManagement.viewSnapshot('${incident.snapshotUrl}')" style="cursor: pointer;">
          </div>
        ` : ''}

        <!-- Info -->
        <div class="detail-grid">
          <div class="detail-item">
            <strong>Priority:</strong>
            <span class="badge badge-priority-${incident.priority.toLowerCase()}">${incident.priority}</span>
          </div>
          <div class="detail-item">
            <strong>Category:</strong>
            <span>${incident.category}</span>
          </div>
          <div class="detail-item">
            <strong>Location:</strong>
            <span>${this.escapeHtml(incident.locationName || 'N/A')}</span>
          </div>
          <div class="detail-item">
            <strong>Reporter:</strong>
            <span>${this.escapeHtml(incident.reporter || 'System')}</span>
          </div>
          <div class="detail-item">
            <strong>Created:</strong>
            <span>${this.formatDateTime(incident.createdAt)}</span>
          </div>
          ${incident.resolvedAt ? `
            <div class="detail-item">
              <strong>Resolved:</strong>
              <span>${this.formatDateTime(incident.resolvedAt)}</span>
            </div>
          ` : ''}
        </div>

        <!-- Description -->
        ${incident.description ? `
          <div class="detail-section">
            <h5>Description</h5>
            <p>${this.escapeHtml(incident.description)}</p>
          </div>
        ` : ''}

        <!-- Resolution -->
        ${incident.resolution ? `
          <div class="detail-section">
            <h5>Resolution</h5>
            <p>${this.escapeHtml(incident.resolution)}</p>
          </div>
        ` : ''}

        <!-- Notes Timeline -->
        ${incident.notes && incident.notes.length > 0 ? `
          <div class="detail-section">
            <h5>Notes Timeline (${incident.notes.length})</h5>
            <div class="notes-timeline">
              ${incident.notes.map(note => `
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

        <!-- Add Note Form -->
        ${incident.status !== 'Closed' ? `
          <div class="detail-section">
            <h5>Add Note</h5>
            <form id="incidentNoteForm" onsubmit="event.preventDefault(); incidentManagement.addNote();">
              <input type="hidden" id="currentIncidentId" value="${incident.id}">
              <div class="form-group">
                <input type="text" id="noteAuthor" placeholder="Your Name" required>
              </div>
              <div class="form-group">
                <textarea id="noteMessage" placeholder="Add investigation notes..." required rows="3"></textarea>
              </div>
              <button type="submit" class="btn btn-primary">
                <i class="fas fa-comment"></i> Add Note
              </button>
            </form>
          </div>
        ` : ''}

        <!-- Actions -->
        <div class="detail-actions">
          ${incident.status === 'Draft' ? `
            <button class="btn btn-success" onclick="incidentManagement.confirmIncident('${incident.id}')">
              <i class="fas fa-check"></i> Confirm Incident
            </button>
            <button class="btn btn-danger" onclick="incidentManagement.deleteIncident('${incident.id}')">
              <i class="fas fa-trash"></i> Delete
            </button>
          ` : ''}
          ${incident.status === 'Open' ? `
            <button class="btn btn-primary" onclick="incidentManagement.showResolveModal('${incident.id}')">
              <i class="fas fa-check-double"></i> Resolve Incident
            </button>
          ` : ''}
          ${incident.executionId ? `
            <button class="btn btn-info" onclick="incidentManagement.viewExecution('${incident.executionId}')">
              <i class="fas fa-chart-line"></i> View Execution
            </button>
          ` : ''}
        </div>
      </div>
    `;

    // Store current incident ID for notes
    this.currentIncidentId = incident.id;

    modal.style.display = 'flex';
  },

  /**
   * Add note to incident
   */
  async addNote() {
    const incidentId = document.getElementById('currentIncidentId').value;
    const author = document.getElementById('noteAuthor').value;
    const message = document.getElementById('noteMessage').value;

    if (!author || !message) {
      showNotification('Please fill in all fields', 'error');
      return;
    }

    try {
      const response = await api.post(`/api/incidents/${incidentId}/notes`, {
        author,
        message
      });

      if (response.success) {
        showNotification('Note added successfully', 'success');
        // Reload incident detail
        this.viewIncident(incidentId);
      }
    } catch (error) {
      console.error('Error adding note:', error);
      showNotification(error.message || 'Failed to add note', 'error');
    }
  },

  /**
   * Confirm incident (Draft → Open)
   */
  async confirmIncident(incidentId) {
    if (!confirm('Confirm this incident? It will change status from Draft to Open.')) {
      return;
    }

    try {
      const response = await api.post(`/api/incidents/${incidentId}/confirm`, {
        author: 'Security Team'
      });

      if (response.success) {
        showNotification('Incident confirmed successfully', 'success');
        this.closeModal();
        this.loadIncidents();
      }
    } catch (error) {
      console.error('Error confirming incident:', error);
      showNotification(error.message || 'Failed to confirm incident', 'error');
    }
  },

  /**
   * Show resolve modal
   */
  showResolveModal(incidentId) {
    const modal = document.getElementById('resolveIncidentModal');
    if (!modal) return;

    document.getElementById('resolveIncidentId').value = incidentId;
    document.getElementById('resolutionText').value = '';
    document.getElementById('resolutionAuthor').value = '';

    modal.style.display = 'flex';
  },

  /**
   * Resolve incident (Open → Closed)
   */
  async resolveIncident() {
    const incidentId = document.getElementById('resolveIncidentId').value;
    const resolution = document.getElementById('resolutionText').value;
    const author = document.getElementById('resolutionAuthor').value;

    if (!resolution || !author) {
      showNotification('Please fill in all fields', 'error');
      return;
    }

    try {
      const response = await api.post(`/api/incidents/${incidentId}/resolve`, {
        resolution,
        author
      });

      if (response.success) {
        showNotification('Incident resolved successfully', 'success');
        this.closeModal();
        this.loadIncidents();
      }
    } catch (error) {
      console.error('Error resolving incident:', error);
      showNotification(error.message || 'Failed to resolve incident', 'error');
    }
  },

  /**
   * Delete incident
   */
  async deleteIncident(incidentId) {
    if (!confirm('Are you sure you want to delete this incident?')) {
      return;
    }

    try {
      const response = await api.delete(`/api/incidents/${incidentId}`);

      if (response.success) {
        showNotification('Incident deleted successfully', 'success');
        this.closeModal();
        this.loadIncidents();
      }
    } catch (error) {
      console.error('Error deleting incident:', error);
      showNotification(error.message || 'Failed to delete incident', 'error');
    }
  },

  /**
   * View snapshot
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
   * View execution
   */
  viewExecution(executionId) {
    this.closeModal();
    window.location.hash = 'reports';
    setTimeout(() => {
      if (typeof reportManagement !== 'undefined') {
        reportManagement.viewExecutionDetail(executionId);
      }
    }, 100);
  },

  /**
   * Update statistics
   */
  updateStats() {
    const total = this.currentIncidents.length;
    const draft = this.currentIncidents.filter(i => i.status === 'Draft').length;
    const open = this.currentIncidents.filter(i => i.status === 'Open').length;
    const closed = this.currentIncidents.filter(i => i.status === 'Closed').length;

    // Update stat cards if they exist
    const totalEl = document.getElementById('totalIncidents');
    const draftEl = document.getElementById('draftIncidents');
    const openEl = document.getElementById('openIncidents');
    const closedEl = document.getElementById('closedIncidents');

    if (totalEl) totalEl.textContent = total;
    if (draftEl) draftEl.textContent = draft;
    if (openEl) openEl.textContent = open;
    if (closedEl) closedEl.textContent = closed;
  },

  /**
   * Filter incidents by search term
   */
  filterIncidents(searchTerm) {
    const filtered = this.currentIncidents.filter(incident => {
      const term = searchTerm.toLowerCase();
      return incident.id.toLowerCase().includes(term) ||
             incident.title.toLowerCase().includes(term) ||
             (incident.description && incident.description.toLowerCase().includes(term));
    });
    this.renderIncidents(filtered);
  },

  /**
   * Close modal
   */
  closeModal() {
    document.getElementById('incidentModal').style.display = 'none';
    document.getElementById('incidentDetailModal').style.display = 'none';
    document.getElementById('resolveIncidentModal').style.display = 'none';
    document.getElementById('snapshotViewModal').style.display = 'none';
  },

  /**
   * Helper: Get status class
   */
  getStatusClass(status) {
    const map = {
      'Draft': 'secondary',
      'Open': 'warning',
      'Closed': 'success'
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
    if (window.location.hash === '#incidents') {
      incidentManagement.init();
    }
  });
} else {
  if (window.location.hash === '#incidents') {
    incidentManagement.init();
  }
}

// Re-initialize when navigating to incidents page
window.addEventListener('hashchange', () => {
  if (window.location.hash === '#incidents') {
    incidentManagement.init();
  }
});
