/**
 * Route Management Module
 * Handles CRUD operations for patrol routes and patrol points
 */

class RouteManagement {
  constructor() {
    this.routes = [];
    this.locations = [];
    this.checklists = [];
    this.editingId = null;
    this.currentPoints = [];
    this.currentPage = 1;
    this.pageSize = 10;
    this.sortedData = [];
  }

  /**
   * Initialize the module
   */
  async init() {
    this.setupEventListeners();
    await this.loadLocations();
    await this.loadChecklists();
    await this.loadRoutes();
  }

  /**
   * Setup event listeners
   */
  setupEventListeners() {
    // Add route button
    document.getElementById('addRouteBtn')?.addEventListener('click', () => {
      this.openModal();
    });

    // Modal close buttons
    document.getElementById('closeRouteModal')?.addEventListener('click', () => {
      this.closeModal();
    });

    document.getElementById('cancelRouteBtn')?.addEventListener('click', () => {
      this.closeModal();
    });

    // Save route button
    document.getElementById('saveRouteBtn')?.addEventListener('click', () => {
      this.saveRoute();
    });

    // Add patrol point button
    document.getElementById('addPatrolPointBtn')?.addEventListener('click', () => {
      this.showAddPointForm();
    });
    document.getElementById('confirmAddPointBtn')?.addEventListener('click', () => {
      this.confirmAddPoint();
    });
    document.getElementById('cancelAddPointBtn')?.addEventListener('click', () => {
      this.hideAddPointForm();
    });

    // Close modal on backdrop click
    document.getElementById('routeModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'routeModal') {
        this.closeModal();
      }
    });
  }

  /**
   * Load all locations
   */
  async loadLocations() {
    try {
      const response = await fetch('/api/locations');
      const result = await response.json();

      if (result.success) {
        this.locations = result.data.filter(l => l.enabled);
      }
    } catch (error) {
      console.error('Error loading locations:', error);
    }
  }

  /**
   * Load all checklists
   */
  async loadChecklists() {
    try {
      const response = await fetch('/api/checklists');
      const result = await response.json();

      if (result.success) {
        this.checklists = result.data;
      }
    } catch (error) {
      console.error('Error loading checklists:', error);
    }
  }

  /**
   * Load all routes
   */
  async loadRoutes() {
    try {
      const response = await fetch('/api/routes');
      const result = await response.json();

      if (result.success) {
        this.routes = result.data;
        this.renderRoutesTable();
      } else {
        this.showError('Failed to load routes');
      }
    } catch (error) {
      console.error('Error loading routes:', error);
      this.showError('Failed to load routes');
    }
  }

  /**
   * Render routes table
   */
  renderRoutesTable() {
    const tbody = document.getElementById('routesTableBody');
    if (!tbody) return;

    this.sortedData = [...this.routes].reverse();
    this.currentPage = 1;

    if (this.sortedData.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align: center; padding: 2rem; color: #666;">
            No routes found. Click "Add Route" to create one.
          </td>
        </tr>
      `;
      document.getElementById('routesPagination').innerHTML = '';
      return;
    }

    this.renderPageRows(tbody);
    this.renderPagination(this.sortedData.length, 'routesPagination', 'routeManagement');
  }

  /**
   * Render current page rows
   */
  renderPageRows(tbody) {
    const start = (this.currentPage - 1) * this.pageSize;
    const pageData = this.sortedData.slice(start, start + this.pageSize);

    tbody.innerHTML = pageData.map(route => `
      <tr>
        <td>${this.escapeHtml(route.name)}</td>
        <td>${route.patrolPoints.length}</td>
        <td><span class="badge badge-${route.enabled ? 'success' : 'secondary'}">${route.enabled ? 'Enabled' : 'Disabled'}</span></td>
        <td style="max-width: 300px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
          ${this.escapeHtml(route.description || '-')}
        </td>
        <td class="table-actions">
          <button class="btn btn-sm btn-primary" onclick="routeManagement.viewRoute('${route.id}')">
            <i class="fas fa-eye"></i> View
          </button>
          <button class="btn btn-sm btn-secondary" onclick="routeManagement.editRoute('${route.id}')">
            <i class="fas fa-edit"></i>
          </button>
          <button class="btn btn-sm btn-danger" onclick="routeManagement.deleteRoute('${route.id}')">
            <i class="fas fa-trash"></i>
          </button>
        </td>
      </tr>
    `).join('');
  }

  /**
   * Navigate to a specific page
   */
  goToPage(page) {
    const totalPages = Math.ceil(this.sortedData.length / this.pageSize);
    if (page < 1 || page > totalPages) return;
    this.currentPage = page;
    const tbody = document.getElementById('routesTableBody');
    this.renderPageRows(tbody);
    this.renderPagination(this.sortedData.length, 'routesPagination', 'routeManagement');
  }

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
  }

  /**
   * Open modal for creating/editing route
   */
  openModal(routeId = null) {
    this.editingId = routeId;

    const modal = document.getElementById('routeModal');
    const title = document.getElementById('routeModalTitle');

    if (routeId) {
      // Edit mode - load route data
      title.textContent = 'Edit Route';
      this.loadRouteForEdit(routeId);
    } else {
      // Create mode
      title.textContent = 'Add New Route';
      document.getElementById('routeForm').reset();
      document.getElementById('routeEnabled').checked = true;
      this.currentPoints = [];
      this.renderPatrolPoints();
    }

    modal.style.display = 'flex';
  }

  /**
   * Load route data for editing
   */
  async loadRouteForEdit(routeId) {
    try {
      const response = await fetch(`/api/routes/${routeId}`);
      const result = await response.json();

      if (result.success) {
        const route = result.data;
        document.getElementById('routeName').value = route.name;
        document.getElementById('routeDescription').value = route.description || '';
        document.getElementById('routeEnabled').checked = route.enabled;
        this.currentPoints = JSON.parse(JSON.stringify(route.patrolPoints)); // Deep copy
        this.renderPatrolPoints();
      } else {
        this.showError('Failed to load route details');
      }
    } catch (error) {
      console.error('Error loading route for edit:', error);
      this.showError('Failed to load route details');
    }
  }

  /**
   * Close modal
   */
  closeModal() {
    const modal = document.getElementById('routeModal');
    modal.style.display = 'none';
    this.editingId = null;
    this.currentPoints = [];
    this.hideAddPointForm();
  }

  /**
   * Render patrol points list
   */
  renderPatrolPoints() {
    const container = document.getElementById('patrolPointsList');
    if (!container) return;

    if (this.currentPoints.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; padding: 1rem; color: #666;">
          No patrol points added yet. Click "Add Patrol Point" to create the route.
        </div>
      `;
      return;
    }

    container.innerHTML = this.currentPoints.map((point, index) => {
      const location = this.locations.find(l => l.id === point.locationId);
      const checklist = point.checklistId
        ? this.checklists.find(c => c.id === point.checklistId)
        : null;

      return `
        <div class="patrol-point-row">
          <div class="point-ordinal">${point.ordinal || index + 1}</div>
          <div class="point-info">
            <div class="point-location">
              <strong>📍 ${location ? this.escapeHtml(location.name) : 'Unknown Location'}</strong>
            </div>
            <div class="point-checklist">
              ${checklist ? `✓ ${this.escapeHtml(checklist.name)}` : '<em>No checklist</em>'}
            </div>
            ${point.notes ? `<div class="point-notes">${this.escapeHtml(point.notes)}</div>` : ''}
          </div>
          <div class="point-actions">
            ${index > 0 ? `<button class="btn btn-sm btn-secondary" onclick="routeManagement.movePointUp(${index})" title="Move up">↑</button>` : ''}
            ${index < this.currentPoints.length - 1 ? `<button class="btn btn-sm btn-secondary" onclick="routeManagement.movePointDown(${index})" title="Move down">↓</button>` : ''}
            <button class="btn btn-sm btn-secondary" onclick="routeManagement.editPatrolPoint(${index})">
              <i class="fas fa-edit"></i>
            </button>
            <button class="btn btn-sm btn-danger" onclick="routeManagement.deletePatrolPoint(${index})">
              <i class="fas fa-trash"></i>
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  /**
   * Show inline add/edit patrol point form
   */
  showAddPointForm() {
    this._editingPointIndex = null;

    const locSelect = document.getElementById('newPointLocation');
    locSelect.innerHTML = '<option value="">-- Select Location --</option>';
    this.locations.forEach(loc => {
      locSelect.innerHTML += `<option value="${loc.id}">${this.escapeHtml(loc.name)}</option>`;
    });

    const chkSelect = document.getElementById('newPointChecklist');
    chkSelect.innerHTML = '<option value="">-- None --</option>';
    this.checklists.forEach(chk => {
      chkSelect.innerHTML += `<option value="${chk.id}">${this.escapeHtml(chk.name)}</option>`;
    });

    document.getElementById('newPointNotes').value = '';
    document.getElementById('addPointForm').style.display = 'block';
    document.getElementById('newPointLocation').focus();
  }

  /**
   * Hide inline add/edit patrol point form
   */
  hideAddPointForm() {
    document.getElementById('addPointForm').style.display = 'none';
    this._editingPointIndex = null;
  }

  /**
   * Confirm add or edit patrol point from inline form
   */
  confirmAddPoint() {
    const locationId = document.getElementById('newPointLocation').value;
    if (!locationId) {
      document.getElementById('newPointLocation').focus();
      return;
    }
    const checklistId = document.getElementById('newPointChecklist').value || null;
    const notes = document.getElementById('newPointNotes').value.trim();

    if (this._editingPointIndex !== null) {
      this.currentPoints[this._editingPointIndex] = {
        ...this.currentPoints[this._editingPointIndex],
        locationId,
        checklistId,
        notes
      };
    } else {
      this.currentPoints.push({
        ordinal: this.currentPoints.length + 1,
        locationId,
        checklistId,
        notes
      });
    }

    this.hideAddPointForm();
    this.renderPatrolPoints();
  }

  /**
   * Edit patrol point (pre-fill inline form)
   */
  editPatrolPoint(index) {
    const point = this.currentPoints[index];
    if (!point) return;

    this.showAddPointForm();
    this._editingPointIndex = index;
    document.getElementById('newPointLocation').value = point.locationId || '';
    document.getElementById('newPointChecklist').value = point.checklistId || '';
    document.getElementById('newPointNotes').value = point.notes || '';
  }

  /**
   * Delete patrol point
   */
  deletePatrolPoint(index) {
    if (!confirm('Are you sure you want to delete this patrol point?')) return;

    this.currentPoints.splice(index, 1);

    // Re-sequence ordinals
    this.currentPoints = this.currentPoints.map((point, i) => ({
      ...point,
      ordinal: i + 1
    }));

    this.renderPatrolPoints();
  }

  /**
   * Move patrol point up
   */
  movePointUp(index) {
    if (index === 0) return;

    const temp = this.currentPoints[index];
    this.currentPoints[index] = this.currentPoints[index - 1];
    this.currentPoints[index - 1] = temp;

    // Re-sequence ordinals
    this.currentPoints = this.currentPoints.map((point, i) => ({
      ...point,
      ordinal: i + 1
    }));

    this.renderPatrolPoints();
  }

  /**
   * Move patrol point down
   */
  movePointDown(index) {
    if (index === this.currentPoints.length - 1) return;

    const temp = this.currentPoints[index];
    this.currentPoints[index] = this.currentPoints[index + 1];
    this.currentPoints[index + 1] = temp;

    // Re-sequence ordinals
    this.currentPoints = this.currentPoints.map((point, i) => ({
      ...point,
      ordinal: i + 1
    }));

    this.renderPatrolPoints();
  }

  /**
   * Save route (create or update)
   */
  async saveRoute() {
    const name = document.getElementById('routeName').value.trim();
    const description = document.getElementById('routeDescription').value.trim();
    const enabled = document.getElementById('routeEnabled').checked;

    // Validation
    if (!name) {
      this.showError('Please enter a route name');
      return;
    }

    if (this.currentPoints.length === 0) {
      this.showError('Please add at least one patrol point');
      return;
    }

    const routeData = {
      name,
      description,
      enabled,
      patrolPoints: this.currentPoints
    };

    try {
      const url = this.editingId
        ? `/api/routes/${this.editingId}`
        : '/api/routes';

      const method = this.editingId ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(routeData)
      });

      const result = await response.json();

      if (result.success) {
        this.showSuccess(result.message);
        this.closeModal();
        await this.loadRoutes();
      } else {
        this.showError(result.error || 'Failed to save route');
      }
    } catch (error) {
      console.error('Error saving route:', error);
      this.showError('Failed to save route');
    }
  }

  /**
   * View route details
   */
  async viewRoute(routeId) {
    try {
      const response = await fetch(`/api/routes/${routeId}`);
      const result = await response.json();

      if (result.success) {
        const route = result.data;

        const pointsList = route.patrolPoints.map((point, i) =>
          `${i + 1}. ${point.locationName}${point.checklistName ? ` → ${point.checklistName}` : ''}`
        ).join('\n');

        const message = `Route: ${route.name}\n\nDescription: ${route.description || 'None'}\n\nStatus: ${route.enabled ? 'Enabled' : 'Disabled'}\n\nPatrol Points (${route.patrolPoints.length}):\n${pointsList}`;

        alert(message);
      } else {
        this.showError('Failed to load route details');
      }
    } catch (error) {
      console.error('Error viewing route:', error);
      this.showError('Failed to load route details');
    }
  }

  /**
   * Edit route
   */
  editRoute(routeId) {
    this.openModal(routeId);
  }

  /**
   * Delete route
   */
  async deleteRoute(routeId) {
    const route = this.routes.find(r => r.id === routeId);
    if (!route) return;

    if (!confirm(`Are you sure you want to delete "${route.name}"?`)) {
      return;
    }

    try {
      const response = await fetch(`/api/routes/${routeId}`, {
        method: 'DELETE'
      });

      const result = await response.json();

      if (result.success) {
        this.showSuccess(result.message);
        await this.loadRoutes();
      } else {
        this.showError(result.error || 'Failed to delete route');
      }
    } catch (error) {
      console.error('Error deleting route:', error);
      this.showError('Failed to delete route');
    }
  }

  /**
   * Show success message
   */
  showSuccess(message) {
    if (window.showNotification) {
      window.showNotification(message, 'success');
    } else {
      alert(message);
    }
  }

  /**
   * Show error message
   */
  showError(message) {
    if (window.showNotification) {
      window.showNotification(message, 'error');
    } else {
      alert(message);
    }
  }

  /**
   * Escape HTML to prevent XSS
   */
  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

// Initialize on page load
const routeManagement = new RouteManagement();

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = RouteManagement;
}
