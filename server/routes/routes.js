const express = require('express');
const router = express.Router();
const DataManager = require('../utils/dataManager');

const dataManager = new DataManager();

/**
 * Route Management API
 * Handles CRUD operations for patrol routes and patrol points
 */

// GET /api/routes - Get all routes
router.get('/', async (req, res) => {
  try {
    const routes = await dataManager.readAll('routes');

    res.json({
      success: true,
      data: routes,
      total: routes.length
    });
  } catch (error) {
    console.error('Error fetching routes:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch routes',
      message: error.message
    });
  }
});

// GET /api/routes/:id - Get single route with full details
router.get('/:id', async (req, res) => {
  try {
    const route = await dataManager.readById('routes', req.params.id);

    if (!route) {
      return res.status(404).json({
        success: false,
        error: 'Route not found'
      });
    }

    // Enrich patrol points with location and checklist details
    const locations = await dataManager.readAll('locations');
    const checklists = await dataManager.readAll('checklists');

    const enrichedPoints = route.patrolPoints.map(point => {
      const location = locations.find(l => l.id === point.locationId);
      const checklist = point.checklistId
        ? checklists.find(c => c.id === point.checklistId)
        : null;

      return {
        ...point,
        locationName: location ? location.name : 'Unknown',
        checklistName: checklist ? checklist.name : null
      };
    });

    res.json({
      success: true,
      data: {
        ...route,
        patrolPoints: enrichedPoints
      }
    });
  } catch (error) {
    console.error('Error fetching route:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch route',
      message: error.message
    });
  }
});

// POST /api/routes - Create new route
router.post('/', async (req, res) => {
  try {
    const { name, description, patrolPoints, enabled, patrolPattern, estimatedTime } = req.body;

    // Validation
    if (!name) {
      return res.status(400).json({
        success: false,
        error: 'Route name is required'
      });
    }

    if (!patrolPoints || !Array.isArray(patrolPoints) || patrolPoints.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'At least one patrol point is required'
      });
    }

    // Check for duplicate names
    const existing = await dataManager.query('routes', r =>
      r.name.toLowerCase() === name.toLowerCase()
    );

    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Route with this name already exists'
      });
    }

    // Validate patrol points
    const validationResult = await validatePatrolPoints(patrolPoints);
    if (!validationResult.valid) {
      return res.status(400).json({
        success: false,
        error: validationResult.error
      });
    }

    // Ensure patrol points have sequential ordinals
    const formattedPoints = patrolPoints.map((point, index) => ({
      ordinal: index + 1,
      locationId: point.locationId,
      checklistId: point.checklistId || null,
      notes: point.notes || ''
    }));

    const routeData = {
      name,
      description: description || '',
      patrolPoints: formattedPoints,
      enabled: enabled !== false, // Default to true
      patrolPattern: patrolPattern || 'in_order',
      estimatedTime: estimatedTime ? parseInt(estimatedTime) : null
    };

    const newRoute = await dataManager.create('routes', routeData);

    res.status(201).json({
      success: true,
      data: newRoute,
      message: 'Route created successfully'
    });
  } catch (error) {
    console.error('Error creating route:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create route',
      message: error.message
    });
  }
});

// PUT /api/routes/:id - Update route
router.put('/:id', async (req, res) => {
  try {
    const { name, description, patrolPoints, enabled, patrolPattern, estimatedTime } = req.body;

    // Check if route exists
    const existing = await dataManager.readById('routes', req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        error: 'Route not found'
      });
    }

    // Check for duplicate names (excluding current route)
    if (name && name !== existing.name) {
      const duplicates = await dataManager.query('routes', r =>
        r.name.toLowerCase() === name.toLowerCase() && r.id !== req.params.id
      );

      if (duplicates.length > 0) {
        return res.status(400).json({
          success: false,
          error: 'Route with this name already exists'
        });
      }
    }

    // Validate patrol points if provided
    let formattedPoints = existing.patrolPoints;
    if (patrolPoints && Array.isArray(patrolPoints)) {
      if (patrolPoints.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'At least one patrol point is required'
        });
      }

      const validationResult = await validatePatrolPoints(patrolPoints);
      if (!validationResult.valid) {
        return res.status(400).json({
          success: false,
          error: validationResult.error
        });
      }

      // Ensure sequential ordinals
      formattedPoints = patrolPoints.map((point, index) => ({
        ordinal: index + 1,
        locationId: point.locationId,
        checklistId: point.checklistId || null,
        notes: point.notes || ''
      }));
    }

    const updateData = {
      name: name || existing.name,
      description: description !== undefined ? description : existing.description,
      patrolPoints: formattedPoints,
      enabled: enabled !== undefined ? enabled : existing.enabled,
      patrolPattern: patrolPattern !== undefined ? patrolPattern : (existing.patrolPattern || 'in_order'),
      estimatedTime: estimatedTime !== undefined ? (estimatedTime ? parseInt(estimatedTime) : null) : (existing.estimatedTime || null)
    };

    const updated = await dataManager.update('routes', req.params.id, updateData);

    res.json({
      success: true,
      data: updated,
      message: 'Route updated successfully'
    });
  } catch (error) {
    console.error('Error updating route:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update route',
      message: error.message
    });
  }
});

// DELETE /api/routes/:id - Delete route
router.delete('/:id', async (req, res) => {
  try {
    // Check if route is referenced in schedules
    const schedules = await dataManager.readAll('schedules');
    const referencedInSchedules = schedules.some(s => s.routeId === req.params.id);

    if (referencedInSchedules) {
      return res.status(400).json({
        success: false,
        error: 'Cannot delete route: it is referenced in one or more schedules'
      });
    }

    const deleted = await dataManager.delete('routes', req.params.id);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'Route not found'
      });
    }

    res.json({
      success: true,
      message: 'Route deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting route:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete route',
      message: error.message
    });
  }
});

// POST /api/routes/:id/patrol-points - Add patrol point to route
router.post('/:id/patrol-points', async (req, res) => {
  try {
    const route = await dataManager.readById('routes', req.params.id);
    if (!route) {
      return res.status(404).json({
        success: false,
        error: 'Route not found'
      });
    }

    const { locationId, checklistId, notes, ordinal } = req.body;

    if (!locationId) {
      return res.status(400).json({
        success: false,
        error: 'Location ID is required'
      });
    }

    // Validate location exists
    const location = await dataManager.readById('locations', locationId);
    if (!location) {
      return res.status(400).json({
        success: false,
        error: 'Location not found'
      });
    }

    // Validate checklist if provided
    if (checklistId) {
      const checklist = await dataManager.readById('checklists', checklistId);
      if (!checklist) {
        return res.status(400).json({
          success: false,
          error: 'Checklist not found'
        });
      }
    }

    const newPoint = {
      ordinal: ordinal || route.patrolPoints.length + 1,
      locationId,
      checklistId: checklistId || null,
      notes: notes || ''
    };

    route.patrolPoints.push(newPoint);

    // Re-sequence ordinals
    route.patrolPoints = route.patrolPoints
      .sort((a, b) => a.ordinal - b.ordinal)
      .map((point, index) => ({ ...point, ordinal: index + 1 }));

    const updated = await dataManager.update('routes', req.params.id, route);

    res.json({
      success: true,
      data: updated,
      message: 'Patrol point added successfully'
    });
  } catch (error) {
    console.error('Error adding patrol point:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to add patrol point',
      message: error.message
    });
  }
});

// PUT /api/routes/:id/patrol-points/:ordinal - Update patrol point
router.put('/:id/patrol-points/:ordinal', async (req, res) => {
  try {
    const route = await dataManager.readById('routes', req.params.id);
    if (!route) {
      return res.status(404).json({
        success: false,
        error: 'Route not found'
      });
    }

    const ordinal = parseInt(req.params.ordinal);
    const pointIndex = route.patrolPoints.findIndex(p => p.ordinal === ordinal);

    if (pointIndex === -1) {
      return res.status(404).json({
        success: false,
        error: 'Patrol point not found'
      });
    }

    const { locationId, checklistId, notes } = req.body;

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

    // Validate checklist if provided
    if (checklistId) {
      const checklist = await dataManager.readById('checklists', checklistId);
      if (!checklist) {
        return res.status(400).json({
          success: false,
          error: 'Checklist not found'
        });
      }
    }

    // Update the point
    route.patrolPoints[pointIndex] = {
      ordinal,
      locationId: locationId || route.patrolPoints[pointIndex].locationId,
      checklistId: checklistId !== undefined ? checklistId : route.patrolPoints[pointIndex].checklistId,
      notes: notes !== undefined ? notes : route.patrolPoints[pointIndex].notes
    };

    const updated = await dataManager.update('routes', req.params.id, route);

    res.json({
      success: true,
      data: updated,
      message: 'Patrol point updated successfully'
    });
  } catch (error) {
    console.error('Error updating patrol point:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update patrol point',
      message: error.message
    });
  }
});

// DELETE /api/routes/:id/patrol-points/:ordinal - Delete patrol point
router.delete('/:id/patrol-points/:ordinal', async (req, res) => {
  try {
    const route = await dataManager.readById('routes', req.params.id);
    if (!route) {
      return res.status(404).json({
        success: false,
        error: 'Route not found'
      });
    }

    const ordinal = parseInt(req.params.ordinal);
    const pointIndex = route.patrolPoints.findIndex(p => p.ordinal === ordinal);

    if (pointIndex === -1) {
      return res.status(404).json({
        success: false,
        error: 'Patrol point not found'
      });
    }

    // Remove the point
    route.patrolPoints.splice(pointIndex, 1);

    // Can't have route with no points
    if (route.patrolPoints.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Cannot delete last patrol point. Routes must have at least one point.'
      });
    }

    // Re-sequence ordinals
    route.patrolPoints = route.patrolPoints.map((point, index) => ({
      ...point,
      ordinal: index + 1
    }));

    const updated = await dataManager.update('routes', req.params.id, route);

    res.json({
      success: true,
      data: updated,
      message: 'Patrol point deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting patrol point:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete patrol point',
      message: error.message
    });
  }
});

/**
 * Validate patrol points
 * @param {Array} patrolPoints - Array of patrol point objects
 * @returns {Promise<Object>} Validation result
 */
async function validatePatrolPoints(patrolPoints) {
  const locations = await dataManager.readAll('locations');
  const checklists = await dataManager.readAll('checklists');

  for (const point of patrolPoints) {
    // Check locationId is valid
    if (!point.locationId) {
      return { valid: false, error: 'Each patrol point must have a location ID' };
    }

    const location = locations.find(l => l.id === point.locationId);
    if (!location) {
      return { valid: false, error: `Location ${point.locationId} not found` };
    }

    // Check checklistId is valid if provided
    if (point.checklistId) {
      const checklist = checklists.find(c => c.id === point.checklistId);
      if (!checklist) {
        return { valid: false, error: `Checklist ${point.checklistId} not found` };
      }
    }
  }

  return { valid: true };
}

module.exports = router;
