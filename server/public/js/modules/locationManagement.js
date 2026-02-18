/**
 * Location Management Module
 * Handles CRUD operations for camera locations
 */

class LocationManagement {
  constructor() {
    this.locations = [];
    this.editingId = null;
  }

  /**
   * Initialize the module
   */
  async init() {
    this.setupEventListeners();
    await this.loadLocations();
  }

  /**
   * Setup event listeners
   */
  setupEventListeners() {
    // Add location button
    document.getElementById('addLocationBtn')?.addEventListener('click', () => {
      this.openModal();
    });

    // Modal close buttons
    document.getElementById('closeLocationModal')?.addEventListener('click', () => {
      this.closeModal();
    });

    document.getElementById('cancelLocationBtn')?.addEventListener('click', () => {
      this.closeModal();
    });

    // Save location button
    document.getElementById('saveLocationBtn')?.addEventListener('click', () => {
      this.saveLocation();
    });

    // Test connection button
    document.getElementById('testConnectionBtn')?.addEventListener('click', () => {
      this.testConnection();
    });

    // Show/hide camera number field based on type
    document.getElementById('locationType')?.addEventListener('change', (e) => {
      const cameraNumberGroup = document.getElementById('cameraNumberGroup');
      if (cameraNumberGroup) {
        cameraNumberGroup.style.display = e.target.value === 'camera' ? 'block' : 'none';
      }
    });

    // Close modal on backdrop click
    document.getElementById('locationModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'locationModal') {
        this.closeModal();
      }
    });

    // Snapshot preview modal close buttons
    document.getElementById('closeSnapshotPreviewModal')?.addEventListener('click', () => {
      this.closeSnapshotPreviewModal();
    });

    document.getElementById('closeSnapshotPreviewBtn')?.addEventListener('click', () => {
      this.closeSnapshotPreviewModal();
    });

    // Close snapshot modal on backdrop click
    document.getElementById('snapshotPreviewModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'snapshotPreviewModal') {
        this.closeSnapshotPreviewModal();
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
        this.locations = result.data;
        this.renderLocationsTable();
      } else {
        this.showError('Failed to load locations');
      }
    } catch (error) {
      console.error('Error loading locations:', error);
      this.showError('Failed to load locations');
    }
  }

  /**
   * Render locations table
   */
  renderLocationsTable() {
    const tbody = document.getElementById('locationsTableBody');
    if (!tbody) return;

    if (this.locations.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align: center; padding: 2rem; color: #666;">
            No locations found. Click "Add Location" to create one.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = this.locations.map(location => `
      <tr>
        <td>${this.escapeHtml(location.name)}</td>
        <td><span class="badge badge-${location.type === 'camera' ? 'primary' : 'secondary'}">${location.type}</span></td>
        <td>${this.escapeHtml(location.channel || '-')}</td>
        <td><span class="badge badge-${location.enabled ? 'success' : 'secondary'}">${location.enabled ? 'Enabled' : 'Disabled'}</span></td>
        <td>${this.escapeHtml(location.description || '-')}</td>
        <td class="table-actions">
          <button class="btn btn-sm btn-primary" onclick="locationManagement.testConnectionForLocation('${location.id}')">
            <i class="fas fa-plug"></i> Test
          </button>
          <button class="btn btn-sm btn-secondary" onclick="locationManagement.editLocation('${location.id}')">
            <i class="fas fa-edit"></i>
          </button>
          <button class="btn btn-sm btn-danger" onclick="locationManagement.deleteLocation('${location.id}')">
            <i class="fas fa-trash"></i>
          </button>
        </td>
      </tr>
    `).join('');
  }

  /**
   * Open modal for creating/editing location
   */
  openModal(locationId = null) {
    this.editingId = locationId;

    const modal = document.getElementById('locationModal');
    const title = document.getElementById('locationModalTitle');
    const form = document.getElementById('locationForm');

    if (locationId) {
      // Edit mode
      title.textContent = 'Edit Location';
      const location = this.locations.find(l => l.id === locationId);

      if (location) {
        document.getElementById('locationName').value = location.name;
        document.getElementById('locationType').value = location.type;
        document.getElementById('locationCameraNumber').value = location.cameraNumber || '';
        document.getElementById('locationChannel').value = location.channel || '';
        document.getElementById('locationRtspUrl').value = location.rtspUrl || '';
        document.getElementById('locationHttpUrl').value = location.httpUrl || '';
        document.getElementById('locationDescription').value = location.description || '';
        document.getElementById('locationEnabled').checked = location.enabled;

        // Show/hide camera number field
        const cameraNumberGroup = document.getElementById('cameraNumberGroup');
        if (cameraNumberGroup) {
          cameraNumberGroup.style.display = location.type === 'camera' ? 'block' : 'none';
        }
      }
    } else {
      // Create mode
      title.textContent = 'Add New Location';
      form.reset();
      document.getElementById('locationEnabled').checked = true;
    }

    modal.style.display = 'flex';
  }

  /**
   * Close modal
   */
  closeModal() {
    const modal = document.getElementById('locationModal');
    modal.style.display = 'none';
    this.editingId = null;
  }

  /**
   * Save location (create or update)
   */
  async saveLocation() {
    const name = document.getElementById('locationName').value.trim();
    const type = document.getElementById('locationType').value;
    const cameraNumber = document.getElementById('locationCameraNumber').value;
    const channel = document.getElementById('locationChannel').value.trim();
    const rtspUrl = document.getElementById('locationRtspUrl').value.trim();
    const httpUrl = document.getElementById('locationHttpUrl').value.trim();
    const description = document.getElementById('locationDescription').value.trim();
    const enabled = document.getElementById('locationEnabled').checked;

    // Validation
    if (!name) {
      this.showError('Please enter a location name');
      return;
    }

    const locationData = {
      name,
      type,
      channel,
      rtspUrl,
      httpUrl,
      description,
      enabled
    };

    // Add cameraNumber only if type is camera and a number is selected
    if (type === 'camera' && cameraNumber) {
      locationData.cameraNumber = parseInt(cameraNumber);
    }

    try {
      const url = this.editingId
        ? `/api/locations/${this.editingId}`
        : '/api/locations';

      const method = this.editingId ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(locationData)
      });

      const result = await response.json();

      if (result.success) {
        this.showSuccess(result.message);
        this.closeModal();
        await this.loadLocations();

        // Reload live view cameras if this was a camera location with cameraNumber
        if (result.data.type === 'camera' && result.data.cameraNumber) {
          console.log('🔄 Reloading live view cameras after location update...');
          if (window.LiveView && typeof window.LiveView.reloadCameras === 'function') {
            await window.LiveView.reloadCameras();
            this.showSuccess('Live view cameras reloaded automatically');
          }
        }
      } else {
        this.showError(result.error || 'Failed to save location');
      }
    } catch (error) {
      console.error('Error saving location:', error);
      this.showError('Failed to save location');
    }
  }

  /**
   * Edit location
   */
  editLocation(locationId) {
    this.openModal(locationId);
  }

  /**
   * Delete location
   */
  async deleteLocation(locationId) {
    const location = this.locations.find(l => l.id === locationId);
    if (!location) return;

    if (!confirm(`Are you sure you want to delete "${location.name}"?`)) {
      return;
    }

    try {
      const response = await fetch(`/api/locations/${locationId}`, {
        method: 'DELETE'
      });

      const result = await response.json();

      if (result.success) {
        this.showSuccess(result.message);
        await this.loadLocations();
      } else {
        this.showError(result.error || 'Failed to delete location');
      }
    } catch (error) {
      console.error('Error deleting location:', error);
      this.showError('Failed to delete location');
    }
  }

  /**
   * Test connection for a specific location
   */
  async testConnectionForLocation(locationId) {
    const location = this.locations.find(l => l.id === locationId);
    if (!location) return;

    this.showInfo(`Testing connection to ${location.name}...`);

    try {
      const response = await fetch(`/api/locations/${locationId}/test-connection`, {
        method: 'POST'
      });

      const result = await response.json();

      if (result.success && result.data.connected) {
        this.showSuccess(`✓ ${location.name} is reachable (${result.data.responseTime}ms)`);

        // If snapshot was captured, show it in a modal
        if (result.data.snapshotUrl) {
          this.showSnapshotPreview(result.data.snapshotUrl, location.name, result.data.responseTime);
        }
      } else {
        this.showError(`✗ ${location.name}: ${result.data.error || 'Connection failed'}`);
      }
    } catch (error) {
      console.error('Error testing connection:', error);
      this.showError(`Failed to test connection to ${location.name}`);
    }
  }

  /**
   * Test connection from modal
   */
  async testConnection() {
    const httpUrl = document.getElementById('locationHttpUrl').value.trim();

    if (!httpUrl) {
      this.showError('Please enter an HTTP URL first');
      return;
    }

    this.showInfo('Testing connection...');

    // Create temporary location to test
    try {
      const response = await fetch('/api/locations/test-temp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ httpUrl })
      });

      const result = await response.json();

      if (result.success && result.data.connected) {
        this.showSuccess(`✓ Connection successful (${result.data.responseTime}ms)`);

        // If snapshot was captured, show it in a modal
        if (result.data.snapshotUrl) {
          const cameraName = document.getElementById('locationName').value.trim() || 'Test Camera';
          this.showSnapshotPreview(result.data.snapshotUrl, cameraName, result.data.responseTime);
        }
      } else {
        this.showError(`✗ Connection failed: ${result.data.error}`);
      }
    } catch (error) {
      console.error('Error testing connection:', error);
      this.showError('Failed to test connection');
    }
  }

  /**
   * Show success message
   */
  showSuccess(message) {
    this.showNotification(message, 'success');
  }

  /**
   * Show error message
   */
  showError(message) {
    this.showNotification(message, 'error');
  }

  /**
   * Show info message
   */
  showInfo(message) {
    this.showNotification(message, 'info');
  }

  /**
   * Show notification
   */
  showNotification(message, type = 'info') {
    // Use global notification system if available
    if (window.showNotification) {
      window.showNotification(message, type);
    } else {
      // Fallback to alert
      alert(message);
    }
  }

  /**
   * Show snapshot preview modal
   */
  showSnapshotPreview(snapshotUrl, locationName, responseTime) {
    const modal = document.getElementById('snapshotPreviewModal');
    const image = document.getElementById('snapshotPreviewImage');
    const title = document.getElementById('snapshotPreviewTitle');
    const info = document.getElementById('snapshotPreviewInfo');

    // Set modal title
    title.textContent = `Camera Snapshot - ${locationName}`;

    // Set image source
    image.src = snapshotUrl;
    image.alt = `Snapshot from ${locationName}`;

    // Set info
    info.innerHTML = `
      <div style="display: inline-block; text-align: left;">
        <i class="fas fa-check-circle" style="color: #22c55e;"></i>
        <strong>Connection Successful</strong><br>
        <small>Response Time: ${responseTime}ms</small>
      </div>
    `;

    // Show modal
    modal.style.display = 'flex';
  }

  /**
   * Close snapshot preview modal
   */
  closeSnapshotPreviewModal() {
    const modal = document.getElementById('snapshotPreviewModal');
    modal.style.display = 'none';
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
const locationManagement = new LocationManagement();

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = LocationManagement;
}
