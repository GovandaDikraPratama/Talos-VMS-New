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
    document.getElementById('addRouteBtn')?.addEventListener('click', () => {
      this.openModal();
    });

    document.getElementById('closeRouteModal')?.addEventListener('click', () => {
      this.closeModal();
    });

    document.getElementById('cancelRouteBtn')?.addEventListener('click', () => {
      this.closeModal();
    });

    document.getElementById('saveRouteBtn')?.addEventListener('click', () => {
      this.saveRoute();
    });

    document.getElementById('addPatrolPointBtn')?.addEventListener('click', () => {
      this.addPoint();
    });

    document.getElementById('routeModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'routeModal') {
        this.closeModal();
      }
    });

    document.getElementById('closeQuickChecklistModal')?.addEventListener('click', () => {
      this.closeQuickChecklistModal();
    });
    document.getElementById('cancelQuickChecklistBtn')?.addEventListener('click', () => {
      this.closeQuickChecklistModal();
    });
    document.getElementById('saveQuickChecklistBtn')?.addEventListener('click', () => {
      this.saveQuickChecklist();
    });
    document.getElementById('quickChecklistModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'quickChecklistModal') this.closeQuickChecklistModal();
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
        document.getElementById('routePatrolPattern').value = route.patrolPattern || 'in_order';
        document.getElementById('routeEstimatedTime').value = route.estimatedTime || '';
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
  }

  /**
   * Render patrol points list (v2 inline dropdown design)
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

    const last = this.currentPoints.length - 1;
    container.innerHTML = this.currentPoints.map((point, index) => {
      const locationOptions = this.locations.map(l =>
        `<option value="${l.id}" ${point.locationId === l.id ? 'selected' : ''}>${this.escapeHtml(l.name)}</option>`
      ).join('');
      const checklistOptions = this.checklists.map(c =>
        `<option value="${c.id}" ${point.checklistId === c.id ? 'selected' : ''}>${this.escapeHtml(c.name)}</option>`
      ).join('');

      return `
        <div style="display:flex; align-items:flex-start; gap:8px; padding:10px; background:#fff; border:1px solid #dee2e6; border-radius:6px; margin-bottom:8px;">
          <div style="display:flex; flex-direction:column; align-items:center; gap:2px; padding-top:4px;">
            <button class="btn btn-sm btn-secondary" style="padding:2px 6px; line-height:1;" onclick="routeManagement.movePointUp(${index})" ${index === 0 ? 'disabled' : ''} title="Move up">↑</button>
            <span style="font-weight:700; color:#666; font-size:13px; line-height:1.8;">${index + 1}</span>
            <button class="btn btn-sm btn-secondary" style="padding:2px 6px; line-height:1;" onclick="routeManagement.movePointDown(${index})" ${index === last ? 'disabled' : ''} title="Move down">↓</button>
          </div>
          <div style="flex:1;">
            <div style="display:flex; gap:8px; margin-bottom:6px;">
              <select style="flex:1; padding:5px 8px; border:1px solid #ced4da; border-radius:4px; font-size:0.85rem;"
                      onchange="routeManagement.updatePointField(${index},'locationId',this.value)">
                <option value="">Select Location...</option>
                ${locationOptions}
              </select>
              <div style="display:flex; gap:4px; flex:1; align-items:center;">
                <select style="flex:1; padding:5px 8px; border:1px solid #ced4da; border-radius:4px; font-size:0.85rem;"
                        onchange="routeManagement.updatePointField(${index},'checklistId',this.value)">
                  <option value="">-- None --</option>
                  ${checklistOptions}
                </select>
                <button type="button"
                  style="padding:4px 7px; border:1px solid #6f42c1; background:#fff; color:#6f42c1; border-radius:4px; cursor:pointer; font-size:14px; white-space:nowrap;"
                  onclick="routeManagement.openQuickChecklistModal(${index})"
                  title="Create new checklist">+</button>
              </div>
            </div>
            <div id="snapshot-${index}" style="width:120px; height:80px; border-radius:4px; overflow:hidden; background:#f0f2f5; display:flex; align-items:center; justify-content:center;">
              <span style="color:#aaa; font-size:18px;"><i class="fas fa-camera"></i></span>
            </div>
          </div>
          <div style="display:flex; flex-direction:column; gap:4px; padding-top:4px;">
            <button class="btn btn-sm btn-outline-primary" onclick="routeManagement.generateChecklistForPoint(${index})" title="Generate checklist with AI">
              <i class="fas fa-magic"></i>
            </button>
            <button class="btn btn-sm btn-danger" onclick="routeManagement.deletePatrolPoint(${index})" title="Remove point">
              <i class="fas fa-times"></i>
            </button>
          </div>
        </div>
      `;
    }).join('');

    // Load snapshots asynchronously
    this.currentPoints.forEach((point, index) => {
      if (point.locationId) {
        this.loadLocationSnapshot(index, point.locationId);
      }
    });
  }

  /**
   * Open the quick checklist creation modal, triggered from a specific patrol point row
   */
  openQuickChecklistModal(pointIndex) {
    this._checklistCreatingForPointIndex = pointIndex;
    document.getElementById('quickChecklistName').value = '';
    document.getElementById('quickChecklistItems').value = '';
    document.getElementById('quickChecklistModal').style.display = 'flex';
    document.getElementById('quickChecklistName').focus();
  }

  closeQuickChecklistModal() {
    document.getElementById('quickChecklistModal').style.display = 'none';
    this._checklistCreatingForPointIndex = null;
  }

  async saveQuickChecklist() {
    const name = document.getElementById('quickChecklistName').value.trim();
    const rawItems = document.getElementById('quickChecklistItems').value;

    if (!name) {
      this.showError('Checklist name is required');
      return;
    }

    const items = rawItems
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0)
      .map((text, i) => ({ id: i + 1, text, category: 'general', priority: 'medium' }));

    if (items.length === 0) {
      this.showError('Add at least one item');
      return;
    }

    try {
      const res = await fetch('/api/checklists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, items })
      });
      const data = await res.json();

      if (data.success) {
        await this.loadChecklists();
        if (this._checklistCreatingForPointIndex !== null) {
          this.currentPoints[this._checklistCreatingForPointIndex].checklistId = data.data.id;
        }
        this.renderPatrolPoints();
        this.showSuccess(`Checklist "${data.data.name}" created`);
        this.closeQuickChecklistModal();
      } else {
        this.showError(data.error || 'Failed to create checklist');
      }
    } catch (e) {
      this.showError('Failed to create checklist');
    }
  }

  /**
   * Add a new empty patrol point
   */
  addPoint() {
    this.currentPoints.push({ ordinal: this.currentPoints.length + 1, locationId: null, checklistId: null, notes: '' });
    this.renderPatrolPoints();
    const container = document.getElementById('patrolPointsList');
    container.scrollTop = container.scrollHeight;
  }

  /**
   * Update a field on a patrol point inline
   */
  updatePointField(index, field, value) {
    if (!this.currentPoints[index]) return;
    this.currentPoints[index][field] = value || null;
    if (field === 'locationId') {
      const el = document.getElementById(`snapshot-${index}`);
      if (el) {
        if (value) {
          this.loadLocationSnapshot(index, value);
        } else {
          el.innerHTML = '<span style="color:#aaa; font-size:18px;"><i class="fas fa-camera"></i></span>';
        }
      }
    }
  }

  /**
   * Load latest snapshot for a location into the point row
   */
  async loadLocationSnapshot(index, locationId) {
    try {
      const res = await fetch(`/api/locations/${locationId}/latest-snapshot`);
      const data = await res.json();
      const el = document.getElementById(`snapshot-${index}`);
      if (!el) return;
      if (data.success && data.snapshotUrl) {
        el.innerHTML = `<img src="${data.snapshotUrl}" alt="Snapshot" style="width:100%;height:80px;object-fit:cover;border-radius:4px;">`;
      } else {
        el.innerHTML = '<span style="color:#aaa; font-size:18px;"><i class="fas fa-camera"></i></span>';
      }
    } catch (e) { /* ignore */ }
  }

  /**
   * Generate checklist for a patrol point using AI + latest snapshot
   */
  async generateChecklistForPoint(index) {
    const point = this.currentPoints[index];
    if (!point || !point.locationId) {
      this.showError('Select a location first');
      return;
    }
    const res = await fetch(`/api/locations/${point.locationId}/latest-snapshot`);
    const data = await res.json();
    if (!data.snapshotUrl) {
      this.showError('No snapshot available for this location');
      return;
    }
    const filename = data.snapshotUrl.replace('/api/snapshots/', '');
    const location = this.locations.find(l => l.id === point.locationId);
    this.showSuccess('Generating checklist...');
    try {
      const genRes = await fetch('/api/checklists/generate-from-snapshot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          snapshotPath: `/Users/mm/Documents/patrolvms/server/data/snapshots/${filename}`,
          locationId: point.locationId,
          locationName: location ? location.name : '',
          patrolName: document.getElementById('routeName').value || 'Route'
        })
      });
      const genData = await genRes.json();
      if (genData.success) {
        await this.loadChecklists();
        this.currentPoints[index].checklistId = genData.data.id;
        this.renderPatrolPoints();
        this.showSuccess(`Checklist generated: ${genData.data.name}`);
      } else {
        this.showError(genData.error || 'Failed to generate checklist');
      }
    } catch (e) {
      this.showError('Failed to generate checklist');
    }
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
    const patrolPattern = document.getElementById('routePatrolPattern').value;
    const estimatedTime = parseInt(document.getElementById('routeEstimatedTime').value) || null;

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
      patrolPoints: this.currentPoints,
      patrolPattern,
      estimatedTime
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
