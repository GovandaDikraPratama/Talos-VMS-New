/**
 * Checklist Management Module
 * Handles CRUD operations for checklist templates
 */

class ChecklistManagement {
  constructor() {
    this.checklists = [];
    this.locations = [];
    this.editingId = null;
    this.currentItems = [];
    this.nextItemId = 1;
    this.capturedImages = [];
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
  }

  /**
   * Setup event listeners
   */
  setupEventListeners() {
    // Add checklist button
    document.getElementById('addChecklistBtn')?.addEventListener('click', () => {
      this.openModal();
    });

    // Modal close buttons
    document.getElementById('closeChecklistModal')?.addEventListener('click', () => {
      this.closeModal();
    });

    document.getElementById('cancelChecklistBtn')?.addEventListener('click', () => {
      this.closeModal();
    });

    // Save checklist button
    document.getElementById('saveChecklistBtn')?.addEventListener('click', () => {
      this.saveChecklist();
    });

    // Add item button — show inline form
    document.getElementById('addChecklistItemBtn')?.addEventListener('click', () => {
      this.showAddItemForm();
    });

    document.getElementById('confirmAddItemBtn')?.addEventListener('click', () => {
      this.confirmAddItem();
    });

    document.getElementById('cancelAddItemBtn')?.addEventListener('click', () => {
      this.hideAddItemForm();
    });

    // AI Generation button
    document.getElementById('aiGenerateBtn')?.addEventListener('click', () => {
      this.openAIGenerationModal();
    });

    // AI Generate from image button
    document.getElementById('generateFromImageBtn')?.addEventListener('click', () => {
      this.generateFromImage();
    });

    // Close AI modal
    document.getElementById('closeAIModal')?.addEventListener('click', () => {
      this.closeAIModal();
    });

    // Image file input change
    document.getElementById('checklistImageFile')?.addEventListener('change', (e) => {
      const fileName = e.target.files[0]?.name || 'No file chosen';
      document.getElementById('imageFileName').textContent = fileName;
    });

    // Image source radio buttons
    document.getElementById('sourceUpload')?.addEventListener('change', (e) => {
      if (e.target.checked) {
        this.toggleImageSource('upload');
      }
    });

    document.getElementById('sourceCamera')?.addEventListener('change', (e) => {
      if (e.target.checked) {
        this.toggleImageSource('camera');
      }
    });

    // Location selection for camera capture
    document.getElementById('aiGenerationLocation')?.addEventListener('change', (e) => {
      const sourceCamera = document.getElementById('sourceCamera');
      if (sourceCamera && sourceCamera.checked && e.target.value) {
        this.captureFromLocation(e.target.value);
      }
    });

    // Close modals on backdrop click
    document.getElementById('checklistModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'checklistModal') {
        this.closeModal();
      }
    });

    document.getElementById('aiGenerationModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'aiGenerationModal') {
        this.closeAIModal();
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
        this.renderChecklistsTable();
      } else {
        this.showError('Failed to load checklists');
      }
    } catch (error) {
      console.error('Error loading checklists:', error);
      this.showError('Failed to load checklists');
    }
  }

  /**
   * Render checklists table
   */
  renderChecklistsTable() {
    const tbody = document.getElementById('checklistsTableBody');
    if (!tbody) return;

    this.sortedData = [...this.checklists].reverse();
    this.currentPage = 1;

    if (this.sortedData.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align: center; padding: 2rem; color: #666;">
            No checklists found. Click "Add Checklist" to create one or use "AI Generate" to create from an image.
          </td>
        </tr>
      `;
      document.getElementById('checklistsPagination').innerHTML = '';
      return;
    }

    this.renderPageRows(tbody);
    this.renderPagination(this.sortedData.length, 'checklistsPagination', 'checklistManagement');
  }

  /**
   * Render current page rows
   */
  renderPageRows(tbody) {
    const start = (this.currentPage - 1) * this.pageSize;
    const pageData = this.sortedData.slice(start, start + this.pageSize);

    tbody.innerHTML = pageData.map(checklist => {
      const location = this.locations.find(l => l.id === checklist.locationId);
      const locationName = location ? location.name : '-';

      return `
        <tr>
          <td>${this.escapeHtml(checklist.name)}</td>
          <td>${locationName}</td>
          <td>${checklist.items.length}</td>
          <td style="max-width: 300px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
            ${this.escapeHtml(checklist.description || '-')}
          </td>
          <td class="table-actions">
            <button class="btn btn-sm btn-secondary" onclick="checklistManagement.viewChecklist('${checklist.id}')">
              <i class="fas fa-eye"></i> View
            </button>
            <button class="btn btn-sm btn-secondary" onclick="checklistManagement.editChecklist('${checklist.id}')">
              <i class="fas fa-edit"></i>
            </button>
            <button class="btn btn-sm btn-danger" onclick="checklistManagement.deleteChecklist('${checklist.id}')">
              <i class="fas fa-trash"></i>
            </button>
          </td>
        </tr>
      `;
    }).join('');
  }

  /**
   * Navigate to a specific page
   */
  goToPage(page) {
    const totalPages = Math.ceil(this.sortedData.length / this.pageSize);
    if (page < 1 || page > totalPages) return;
    this.currentPage = page;
    const tbody = document.getElementById('checklistsTableBody');
    this.renderPageRows(tbody);
    this.renderPagination(this.sortedData.length, 'checklistsPagination', 'checklistManagement');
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
   * Open modal for creating/editing checklist
   */
  openModal(checklistId = null) {
    this.editingId = checklistId;

    const modal = document.getElementById('checklistModal');
    const title = document.getElementById('checklistModalTitle');

    if (checklistId) {
      // Edit mode
      title.textContent = 'Edit Checklist';
      const checklist = this.checklists.find(c => c.id === checklistId);

      if (checklist) {
        document.getElementById('checklistName').value = checklist.name;
        document.getElementById('checklistDescription').value = checklist.description || '';
        document.getElementById('checklistLocation').value = checklist.locationId || '';
        this.currentItems = JSON.parse(JSON.stringify(checklist.items)); // Deep copy
        this.renderItems();
      }
    } else {
      // Create mode
      title.textContent = 'Add New Checklist';
      document.getElementById('checklistForm').reset();
      this.currentItems = [];
      this.nextItemId = 1;
      this.renderItems();
    }

    // Populate location dropdown
    this.populateLocationDropdown();

    modal.style.display = 'flex';
  }

  /**
   * Close modal
   */
  closeModal() {
    const modal = document.getElementById('checklistModal');
    modal.style.display = 'none';
    this.editingId = null;
    this.currentItems = [];
  }

  /**
   * Populate location dropdown
   */
  populateLocationDropdown() {
    const select = document.getElementById('checklistLocation');
    if (!select) return;

    select.innerHTML = `
      <option value="">None (General Checklist)</option>
      ${this.locations.map(loc => `
        <option value="${loc.id}">${this.escapeHtml(loc.name)}</option>
      `).join('')}
    `;
  }

  /**
   * Render checklist items
   */
  renderItems() {
    const container = document.getElementById('checklistItemsList');
    if (!container) return;

    if (this.currentItems.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; padding: 1rem; color: #666;">
          No items added yet. Click "Add Item" or use "AI Generate" to create items.
        </div>
      `;
      return;
    }

    container.innerHTML = this.currentItems.map((item, index) => `
      <div class="checklist-item-row">
        <div class="item-info">
          <div class="item-text">${this.escapeHtml(item.text)}</div>
          <div class="item-meta">
            <span class="badge badge-${this.getPriorityColor(item.priority)}">${item.priority}</span>
            <span class="badge badge-secondary">${item.category}</span>
          </div>
        </div>
        <div class="item-actions">
          <button class="btn btn-sm btn-secondary" onclick="checklistManagement.editItem(${index})">
            <i class="fas fa-edit"></i>
          </button>
          <button class="btn btn-sm btn-danger" onclick="checklistManagement.deleteItem(${index})">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      </div>
    `).join('');
  }

  /**
   * Get priority color for badge
   */
  getPriorityColor(priority) {
    const colors = {
      high: 'danger',
      medium: 'warning',
      low: 'secondary'
    };
    return colors[priority] || 'secondary';
  }

  /**
   * Show inline add/edit item form
   */
  showAddItemForm() {
    this._editingIndex = null;
    document.getElementById('newItemText').value = '';
    document.getElementById('newItemCategory').value = 'general';
    document.getElementById('newItemPriority').value = 'medium';
    document.getElementById('addItemForm').style.display = 'block';
    document.getElementById('newItemText').focus();
  }

  /**
   * Hide inline add/edit item form
   */
  hideAddItemForm() {
    document.getElementById('addItemForm').style.display = 'none';
    this._editingIndex = null;
  }

  /**
   * Confirm add or save edit from inline form
   */
  confirmAddItem() {
    const text = document.getElementById('newItemText').value.trim();
    if (!text) {
      document.getElementById('newItemText').focus();
      return;
    }
    const category = document.getElementById('newItemCategory').value;
    const priority = document.getElementById('newItemPriority').value;

    if (this._editingIndex !== null) {
      this.currentItems[this._editingIndex] = {
        ...this.currentItems[this._editingIndex],
        text,
        category,
        priority
      };
    } else {
      this.currentItems.push({
        id: this.nextItemId++,
        text,
        category,
        priority
      });
    }

    this.hideAddItemForm();
    this.renderItems();
  }

  /**
   * Edit item — prefill inline form with existing data
   */
  editItem(index) {
    const item = this.currentItems[index];
    if (!item) return;

    this._editingIndex = index;
    document.getElementById('newItemText').value = item.text;
    document.getElementById('newItemCategory').value = item.category || 'general';
    document.getElementById('newItemPriority').value = item.priority || 'medium';
    document.getElementById('addItemForm').style.display = 'block';
    document.getElementById('newItemText').focus();
  }

  /**
   * Delete item
   */
  deleteItem(index) {
    if (!confirm('Are you sure you want to delete this item?')) return;

    this.currentItems.splice(index, 1);
    this.renderItems();
  }

  /**
   * Save checklist (create or update)
   */
  async saveChecklist() {
    const name = document.getElementById('checklistName').value.trim();
    const description = document.getElementById('checklistDescription').value.trim();
    const locationId = document.getElementById('checklistLocation').value || null;

    // Validation
    if (!name) {
      this.showError('Please enter a checklist name');
      return;
    }

    if (this.currentItems.length === 0) {
      this.showError('Please add at least one checklist item');
      return;
    }

    const checklistData = {
      name,
      description,
      locationId,
      items: this.currentItems
    };

    try {
      const url = this.editingId
        ? `/api/checklists/${this.editingId}`
        : '/api/checklists';

      const method = this.editingId ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(checklistData)
      });

      const result = await response.json();

      if (result.success) {
        this.showSuccess(result.message);
        this.closeModal();
        await this.loadChecklists();
      } else {
        this.showError(result.error || 'Failed to save checklist');
      }
    } catch (error) {
      console.error('Error saving checklist:', error);
      this.showError('Failed to save checklist');
    }
  }

  /**
   * View checklist details
   */
  viewChecklist(checklistId) {
    const checklist = this.checklists.find(c => c.id === checklistId);
    if (!checklist) return;

    const location = this.locations.find(l => l.id === checklist.locationId);
    const locationName = location ? location.name : 'None';

    const itemsList = checklist.items.map(item => `
      <li>
        <strong>${this.escapeHtml(item.text)}</strong>
        <br><small>Category: ${item.category} | Priority: ${item.priority}</small>
      </li>
    `).join('');

    const message = `
      <strong>Name:</strong> ${this.escapeHtml(checklist.name)}<br>
      <strong>Location:</strong> ${locationName}<br>
      <strong>Description:</strong> ${this.escapeHtml(checklist.description || 'None')}<br>
      <strong>Items (${checklist.items.length}):</strong>
      <ol style="margin-top: 10px;">${itemsList}</ol>
    `;

    // Simple alert for now (can be replaced with a better modal later)
    alert(checklist.name + '\n\n' + checklist.items.map((item, i) => `${i + 1}. ${item.text}`).join('\n'));
  }

  /**
   * Edit checklist
   */
  editChecklist(checklistId) {
    this.openModal(checklistId);
  }

  /**
   * Delete checklist
   */
  async deleteChecklist(checklistId) {
    const checklist = this.checklists.find(c => c.id === checklistId);
    if (!checklist) return;

    if (!confirm(`Are you sure you want to delete "${checklist.name}"?`)) {
      return;
    }

    try {
      const response = await fetch(`/api/checklists/${checklistId}`, {
        method: 'DELETE'
      });

      const result = await response.json();

      if (result.success) {
        this.showSuccess(result.message);
        await this.loadChecklists();
      } else {
        this.showError(result.error || 'Failed to delete checklist');
      }
    } catch (error) {
      console.error('Error deleting checklist:', error);
      this.showError('Failed to delete checklist');
    }
  }

  /**
   * Open AI generation modal
   */
  openAIGenerationModal() {
    const modal = document.getElementById('aiGenerationModal');
    document.getElementById('aiGenerationForm').reset();
    document.getElementById('imageFileName').textContent = 'No file chosen';
    document.getElementById('aiGenerationStatus').style.display = 'none';

    // Reset to upload mode
    document.getElementById('sourceUpload').checked = true;
    this.toggleImageSource('upload');

    // Populate location dropdown
    this.populateAILocationDropdown();

    // Clear captured images
    this.capturedImages = [];

    modal.style.display = 'flex';
  }

  /**
   * Populate location dropdown for AI generation
   */
  populateAILocationDropdown() {
    const select = document.getElementById('aiGenerationLocation');
    if (!select) return;

    select.innerHTML = `
      <option value="">-- Select a Location --</option>
      ${this.locations.map(loc => `
        <option value="${loc.id}">${this.escapeHtml(loc.name)}</option>
      `).join('')}
    `;
  }

  /**
   * Toggle between upload and camera capture modes
   */
  toggleImageSource(source) {
    const uploadSection = document.getElementById('uploadSection');
    const cameraSection = document.getElementById('cameraSection');
    const cameraPreviewGrid = document.getElementById('cameraPreviewGrid');

    if (source === 'upload') {
      uploadSection.style.display = 'block';
      cameraSection.style.display = 'none';
      cameraPreviewGrid.style.display = 'none';
    } else {
      uploadSection.style.display = 'none';
      cameraSection.style.display = 'block';
      cameraPreviewGrid.style.display = 'none';
      // Reset location selection
      document.getElementById('aiGenerationLocation').value = '';
    }
  }

  /**
   * Capture snapshots from cameras at selected location
   */
  async captureFromLocation(locationId) {
    const statusDiv = document.getElementById('aiGenerationStatus');
    const previewGrid = document.getElementById('cameraPreviewGrid');
    const imagesContainer = document.getElementById('capturedImagesContainer');

    try {
      // Find the location
      const location = this.locations.find(l => l.id === locationId);
      if (!location) {
        this.showError('Location not found');
        return;
      }

      // Show status
      statusDiv.style.display = 'block';
      statusDiv.innerHTML = '<div style="text-align: center;">📸 Capturing snapshot from camera...</div>';

      // Capture snapshot from this camera location
      const response = await fetch('/api/snapshots/capture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cameraNumber: location.cameraNumber
        })
      });

      const result = await response.json();

      if (result.success) {
        // Store captured image data
        this.capturedImages = [{
          snapshotPath: result.snapshotPath,
          cameraName: location.name,
          locationId: locationId
        }];

        // Display captured image
        imagesContainer.innerHTML = `
          <div style="position: relative; border: 2px solid #27ae60; border-radius: 4px; overflow: hidden;">
            <img src="/api/snapshots/${result.filename}"
                 alt="${location.name}"
                 style="width: 100%; height: auto; display: block;"
                 onerror="this.style.border='2px solid red'; this.alt='Image failed to load';">
            <div style="position: absolute; bottom: 0; left: 0; right: 0; background: rgba(0,0,0,0.7); color: white; padding: 5px; font-size: 11px; text-align: center;">
              ${this.escapeHtml(location.name)}
            </div>
          </div>
        `;

        previewGrid.style.display = 'block';
        statusDiv.innerHTML = '<div style="text-align: center; color: #27ae60;">✓ Snapshot captured successfully!</div>';

        setTimeout(() => {
          statusDiv.style.display = 'none';
        }, 3000);
      } else {
        statusDiv.innerHTML = `<div style="color: #e74c3c;">❌ Error: ${result.error}</div>`;
        this.showError(result.error || 'Failed to capture snapshot');
      }
    } catch (error) {
      console.error('Error capturing from location:', error);
      statusDiv.innerHTML = `<div style="color: #e74c3c;">❌ Error: ${error.message}</div>`;
      this.showError('Failed to capture snapshot from camera');
    }
  }

  /**
   * Close AI generation modal
   */
  closeAIModal() {
    const modal = document.getElementById('aiGenerationModal');
    modal.style.display = 'none';
  }

  /**
   * Generate checklist from image using AI
   */
  async generateFromImage() {
    const sourceUpload = document.getElementById('sourceUpload');
    const sourceCamera = document.getElementById('sourceCamera');
    const statusDiv = document.getElementById('aiGenerationStatus');

    // Determine which mode is selected
    if (sourceUpload.checked) {
      // Upload mode
      await this.generateFromUpload();
    } else if (sourceCamera.checked) {
      // Camera capture mode
      await this.generateFromCameraCapture();
    }
  }

  /**
   * Generate checklist from uploaded image
   */
  async generateFromUpload() {
    const fileInput = document.getElementById('checklistImageFile');
    const statusDiv = document.getElementById('aiGenerationStatus');

    if (!fileInput.files[0]) {
      this.showError('Please select an image file');
      return;
    }

    const formData = new FormData();
    formData.append('image', fileInput.files[0]);
    formData.append('cameraName', 'Uploaded Image');
    formData.append('locationId', '');

    // Show status
    statusDiv.style.display = 'block';
    statusDiv.innerHTML = '<div style="text-align: center;">🤖 Analyzing image and generating checklist...<br>This may take 30-60 seconds.</div>';

    try {
      const response = await fetch('/api/checklists/generate-from-image', {
        method: 'POST',
        body: formData
      });

      const result = await response.json();

      if (result.success) {
        // Close AI modal
        this.closeAIModal();

        // Open checklist modal with generated items
        this.openModal();
        document.getElementById('checklistName').value = result.data.suggestedName;
        document.getElementById('checklistLocation').value = result.data.locationId || '';
        this.currentItems = result.data.items;
        this.nextItemId = result.data.items.length + 1;
        this.renderItems();

        this.showSuccess(`Generated ${result.data.items.length} checklist items! Review and save.`);
      } else {
        statusDiv.innerHTML = `<div style="color: #e74c3c;">❌ Error: ${result.error || result.message}</div>`;
        this.showError(result.error || 'Failed to generate checklist');
      }
    } catch (error) {
      console.error('Error generating checklist:', error);
      statusDiv.innerHTML = `<div style="color: #e74c3c;">❌ Error: ${error.message}</div>`;
      this.showError('Failed to generate checklist from image');
    }
  }

  /**
   * Generate checklist from camera capture
   */
  async generateFromCameraCapture() {
    const locationSelect = document.getElementById('aiGenerationLocation');
    const statusDiv = document.getElementById('aiGenerationStatus');

    // Validate that location is selected
    if (!locationSelect.value) {
      this.showError('Please select a location first');
      return;
    }

    // Validate that we have captured images
    if (!this.capturedImages || this.capturedImages.length === 0) {
      this.showError('Please wait for snapshot capture to complete');
      return;
    }

    const capturedImage = this.capturedImages[0];

    // Show status
    statusDiv.style.display = 'block';
    statusDiv.innerHTML = '<div style="text-align: center;">🤖 Analyzing snapshot and generating checklist...<br>This may take 30-60 seconds.</div>';

    try {
      // Use the generate-from-snapshot endpoint with the captured snapshot path
      const response = await fetch('/api/checklists/generate-from-snapshot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          snapshotPath: capturedImage.snapshotPath,
          cameraName: capturedImage.cameraName,
          locationId: capturedImage.locationId
        })
      });

      const result = await response.json();

      if (result.success) {
        // Close AI modal
        this.closeAIModal();

        // Open checklist modal with generated items
        this.openModal();
        document.getElementById('checklistName').value = result.data.suggestedName;
        document.getElementById('checklistLocation').value = result.data.locationId || '';
        this.currentItems = result.data.items;
        this.nextItemId = result.data.items.length + 1;
        this.renderItems();

        this.showSuccess(`Generated ${result.data.items.length} checklist items! Review and save.`);
      } else {
        statusDiv.innerHTML = `<div style="color: #e74c3c;">❌ Error: ${result.message || result.error}</div>`;
        this.showError(result.message || result.error || 'Failed to generate checklist');
      }
    } catch (error) {
      console.error('Error generating checklist:', error);
      statusDiv.innerHTML = `<div style="color: #e74c3c;">❌ Error: ${error.message}</div>`;
      this.showError('Failed to generate checklist from snapshot');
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
const checklistManagement = new ChecklistManagement();

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ChecklistManagement;
}
