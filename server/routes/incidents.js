const express = require('express');
const router = express.Router();
const DataManager = require('../utils/dataManager');

const dataManager = new DataManager();

/**
 * Incident Management API
 * Handles CRUD operations and status workflow for security incidents
 * Status flow: Draft → Open → Closed
 */

// GET /api/incidents - Get all incidents with filtering
router.get('/', async (req, res) => {
  try {
    const incidents = await dataManager.readAll('incidents');

    // Optional filtering
    const { status, priority, locationId, executionId, reporter, dateFrom, dateTo } = req.query;

    let filtered = incidents;

    if (status) {
      filtered = filtered.filter(inc => inc.status === status);
    }

    if (priority) {
      filtered = filtered.filter(inc => inc.priority === priority);
    }

    if (locationId) {
      filtered = filtered.filter(inc => inc.locationId === locationId);
    }

    if (executionId) {
      filtered = filtered.filter(inc => inc.executionId === executionId);
    }

    if (reporter) {
      filtered = filtered.filter(inc => inc.reporter === reporter);
    }

    if (dateFrom) {
      filtered = filtered.filter(inc => new Date(inc.createdAt) >= new Date(dateFrom));
    }

    if (dateTo) {
      filtered = filtered.filter(inc => new Date(inc.createdAt) <= new Date(dateTo));
    }

    // Sort by creation time descending (newest first)
    filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json({
      success: true,
      data: filtered,
      total: filtered.length
    });
  } catch (error) {
    console.error('Error fetching incidents:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch incidents',
      message: error.message
    });
  }
});

// GET /api/incidents/:id - Get single incident
router.get('/:id', async (req, res) => {
  try {
    const incident = await dataManager.readById('incidents', req.params.id);

    if (!incident) {
      return res.status(404).json({
        success: false,
        error: 'Incident not found'
      });
    }

    // Enrich with location information
    if (incident.locationId) {
      const location = await dataManager.readById('locations', incident.locationId);
      incident.locationName = location ? location.name : 'Unknown Location';
    }

    // Enrich with execution information
    if (incident.executionId) {
      const execution = await dataManager.readById('executions', incident.executionId);
      if (execution) {
        const route = await dataManager.readById('routes', execution.routeId);
        incident.executionRouteName = route ? route.name : 'Unknown Route';
      }
    }

    res.json({
      success: true,
      data: incident
    });
  } catch (error) {
    console.error('Error fetching incident:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch incident',
      message: error.message
    });
  }
});

// POST /api/incidents - Create new incident (manual)
router.post('/', async (req, res) => {
  try {
    const {
      title,
      description,
      priority,
      category,
      locationId,
      reporter,
      snapshotUrl
    } = req.body;

    // Validation
    if (!title) {
      return res.status(400).json({
        success: false,
        error: 'Title is required'
      });
    }

    // Validate location if provided
    if (locationId) {
      const location = await dataManager.readById('locations', locationId);
      if (!location) {
        return res.status(400).json({
          success: false,
          error: 'Location not found'
        });
      }
    }

    const incidentData = {
      title,
      description: description || '',
      status: 'Open', // Manually created incidents start as Open
      priority: priority || 'Medium',
      category: category || 'general',
      locationId: locationId || null,
      locationName: null, // Will be enriched when fetched
      executionId: null, // Manual incidents have no execution
      snapshotUrl: snapshotUrl || null,
      reporter: reporter || 'Manual',
      notes: []
    };

    const newIncident = await dataManager.create('incidents', incidentData);

    // Add creation note
    newIncident.notes.push({
      author: 'SYSTEM',
      message: `Incident created manually - Status: Open`,
      timestamp: new Date().toISOString()
    });

    await dataManager.update('incidents', newIncident.id, newIncident);

    res.status(201).json({
      success: true,
      data: newIncident,
      message: 'Incident created successfully'
    });
  } catch (error) {
    console.error('Error creating incident:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create incident',
      message: error.message
    });
  }
});

// PUT /api/incidents/:id - Update incident
router.put('/:id', async (req, res) => {
  try {
    const existing = await dataManager.readById('incidents', req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        error: 'Incident not found'
      });
    }

    const {
      title,
      description,
      status,
      priority,
      category,
      locationId
    } = req.body;

    // Track status changes
    const statusChanged = status && status !== existing.status;

    const updateData = {
      title: title || existing.title,
      description: description !== undefined ? description : existing.description,
      status: status || existing.status,
      priority: priority || existing.priority,
      category: category || existing.category,
      locationId: locationId !== undefined ? locationId : existing.locationId,
      notes: existing.notes
    };

    // Add note for status change
    if (statusChanged) {
      updateData.notes.push({
        author: 'SYSTEM',
        message: `Status changed: ${existing.status} → ${status}`,
        timestamp: new Date().toISOString()
      });
    }

    const updated = await dataManager.update('incidents', req.params.id, updateData);

    res.json({
      success: true,
      data: updated,
      message: 'Incident updated successfully'
    });
  } catch (error) {
    console.error('Error updating incident:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update incident',
      message: error.message
    });
  }
});

// DELETE /api/incidents/:id - Delete incident
router.delete('/:id', async (req, res) => {
  try {
    const deleted = await dataManager.delete('incidents', req.params.id);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'Incident not found'
      });
    }

    res.json({
      success: true,
      message: 'Incident deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting incident:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete incident',
      message: error.message
    });
  }
});

// POST /api/incidents/:id/notes - Add note to incident
router.post('/:id/notes', async (req, res) => {
  try {
    const incident = await dataManager.readById('incidents', req.params.id);
    if (!incident) {
      return res.status(404).json({
        success: false,
        error: 'Incident not found'
      });
    }

    const { author, message } = req.body;

    if (!author || !message) {
      return res.status(400).json({
        success: false,
        error: 'Author and message are required'
      });
    }

    incident.notes.push({
      author,
      message,
      timestamp: new Date().toISOString()
    });

    const updated = await dataManager.update('incidents', req.params.id, incident);

    res.json({
      success: true,
      data: updated,
      message: 'Note added successfully'
    });
  } catch (error) {
    console.error('Error adding note:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to add note',
      message: error.message
    });
  }
});

// POST /api/incidents/:id/confirm - Confirm Draft incident (Draft → Open)
router.post('/:id/confirm', async (req, res) => {
  try {
    const incident = await dataManager.readById('incidents', req.params.id);
    if (!incident) {
      return res.status(404).json({
        success: false,
        error: 'Incident not found'
      });
    }

    if (incident.status !== 'Draft') {
      return res.status(400).json({
        success: false,
        error: 'Only Draft incidents can be confirmed'
      });
    }

    incident.status = 'Open';
    incident.notes.push({
      author: req.body.author || 'USER',
      message: 'Incident confirmed - Status: Draft → Open',
      timestamp: new Date().toISOString()
    });

    const updated = await dataManager.update('incidents', req.params.id, incident);

    res.json({
      success: true,
      data: updated,
      message: 'Incident confirmed successfully'
    });
  } catch (error) {
    console.error('Error confirming incident:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to confirm incident',
      message: error.message
    });
  }
});

// POST /api/incidents/:id/resolve - Resolve incident (Open → Closed)
router.post('/:id/resolve', async (req, res) => {
  try {
    const incident = await dataManager.readById('incidents', req.params.id);
    if (!incident) {
      return res.status(404).json({
        success: false,
        error: 'Incident not found'
      });
    }

    if (incident.status !== 'Open') {
      return res.status(400).json({
        success: false,
        error: 'Only Open incidents can be resolved'
      });
    }

    const { resolution } = req.body;

    incident.status = 'Closed';
    incident.resolution = resolution || 'Resolved';
    incident.resolvedAt = new Date().toISOString();
    incident.notes.push({
      author: req.body.author || 'USER',
      message: `Incident resolved - Status: Open → Closed\nResolution: ${incident.resolution}`,
      timestamp: new Date().toISOString()
    });

    const updated = await dataManager.update('incidents', req.params.id, incident);

    res.json({
      success: true,
      data: updated,
      message: 'Incident resolved successfully'
    });
  } catch (error) {
    console.error('Error resolving incident:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to resolve incident',
      message: error.message
    });
  }
});

module.exports = router;
