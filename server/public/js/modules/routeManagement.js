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
      this.addPatrolPoint();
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

    if (this.routes.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align: center; padding: 2rem; color: #666;">
            No routes found. Click "Add Route" to create one.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = this.routes.map(route => `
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
   * Add new patrol point
   */
  addPatrolPoint() {
    // Simple prompt-based UI (can be enhanced with a modal later)
    const locationId = this.promptForLocation('Select location for patrol point:');
    if (!locationId) return;

    const checklistId = this.promptForChecklist('Select checklist (or cancel for none):');
    const notes = prompt('Notes (optional):') || '';

    this.currentPoints.push({
      ordinal: this.currentPoints.length + 1,
      locationId,
      checklistId: checklistId || null,
      notes
    });

    this.renderPatrolPoints();
  }

  /**
   * Edit patrol point
   */
  editPatrolPoint(index) {
    const point = this.currentPoints[index];
    if (!point) return;

    const locationId = this.promptForLocation('Select location:', point.locationId);
    if (!locationId) return;

    const checklistId = this.promptForChecklist('Select checklist (or cancel for none):', point.checklistId);
    const notes = prompt('Notes:', point.notes) || '';

    this.currentPoints[index] = {
      ordinal: index + 1,
      locationId,
      checklistId: checklistId || null,
      notes
    };

    this.renderPatrolPoints();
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
   * Prompt for location selection
   */
  promptForLocation(message, currentValue = null) {
    const locationList = this.locations.map((loc, i) =>
      `${i + 1}. ${loc.name} (${loc.id})`
    ).join('\n');

    const currentLoc = currentValue
      ? this.locations.find(l => l.id === currentValue)
      : null;

    const currentText = currentLoc ? ` [Current: ${currentLoc.name}]` : '';

    const input = prompt(`${message}${currentText}\n\n${locationList}\n\nEnter number or location ID:`);
    if (!input) return null;

    // Try to parse as number first
    const num = parseInt(input);
    if (!isNaN(num) && num > 0 && num <= this.locations.length) {
      return this.locations[num - 1].id;
    }

    // Try to find by ID
    const location = this.locations.find(l => l.id === input);
    if (location) {
      return location.id;
    }

    this.showError('Invalid location selection');
    return null;
  }

  /**
   * Prompt for checklist selection
   */
  promptForChecklist(message, currentValue = null) {
    const checklistList = this.checklists.map((chk, i) =>
      `${i + 1}. ${chk.name} (${chk.id})`
    ).join('\n');

    const currentChk = currentValue
      ? this.checklists.find(c => c.id === currentValue)
      : null;

    const currentText = currentChk ? ` [Current: ${currentChk.name}]` : '';

    const input = prompt(`${message}${currentText}\n\n0. None\n${checklistList}\n\nEnter number or checklist ID (0 for none):`);
    if (input === null) return currentValue; // Cancelled

    if (input === '0' || input === '') return null;

    // Try to parse as number first
    const num = parseInt(input);
    if (!isNaN(num) && num > 0 && num <= this.checklists.length) {
      return this.checklists[num - 1].id;
    }

    // Try to find by ID
    const checklist = this.checklists.find(c => c.id === input);
    if (checklist) {
      return checklist.id;
    }

    this.showError('Invalid checklist selection');
    return currentValue;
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
