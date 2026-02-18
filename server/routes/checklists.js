const express = require('express');
const router = express.Router();
const DataManager = require('../utils/dataManager');
const aiService = require('../services/aiService'); // Singleton instance
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;

const dataManager = new DataManager();

// Configure multer for image uploads
const upload = multer({
  dest: path.join(__dirname, '../data/temp'),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG and PNG images are allowed'));
    }
  }
});

/**
 * Checklist Management API
 * Handles CRUD operations for checklist templates
 */

// GET /api/checklists - Get all checklists
router.get('/', async (req, res) => {
  try {
    const checklists = await dataManager.readAll('checklists');

    // Optional filtering by locationId
    const { locationId } = req.query;
    const filtered = locationId
      ? checklists.filter(c => c.locationId === locationId)
      : checklists;

    res.json({
      success: true,
      data: filtered,
      total: filtered.length
    });
  } catch (error) {
    console.error('Error fetching checklists:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch checklists',
      message: error.message
    });
  }
});

// GET /api/checklists/:id - Get single checklist
router.get('/:id', async (req, res) => {
  try {
    const checklist = await dataManager.readById('checklists', req.params.id);

    if (!checklist) {
      return res.status(404).json({
        success: false,
        error: 'Checklist not found'
      });
    }

    res.json({
      success: true,
      data: checklist
    });
  } catch (error) {
    console.error('Error fetching checklist:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch checklist',
      message: error.message
    });
  }
});

// POST /api/checklists - Create new checklist
router.post('/', async (req, res) => {
  try {
    const { name, description, locationId, items } = req.body;

    // Validation
    if (!name) {
      return res.status(400).json({
        success: false,
        error: 'Checklist name is required'
      });
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'At least one checklist item is required'
      });
    }

    // Check for duplicate names
    const existing = await dataManager.query('checklists', c =>
      c.name.toLowerCase() === name.toLowerCase()
    );

    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Checklist with this name already exists'
      });
    }

    // Validate locationId if provided
    if (locationId) {
      const location = await dataManager.readById('locations', locationId);
      if (!location) {
        return res.status(400).json({
          success: false,
          error: 'Location not found'
        });
      }
    }

    // Ensure items have proper structure
    const formattedItems = items.map((item, index) => ({
      id: item.id || index + 1,
      text: item.text || item.item || '',
      category: item.category || 'general',
      priority: item.priority || 'medium'
    }));

    const checklistData = {
      name,
      description: description || '',
      locationId: locationId || null,
      items: formattedItems
    };

    const newChecklist = await dataManager.create('checklists', checklistData);

    res.status(201).json({
      success: true,
      data: newChecklist,
      message: 'Checklist created successfully'
    });
  } catch (error) {
    console.error('Error creating checklist:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create checklist',
      message: error.message
    });
  }
});

// PUT /api/checklists/:id - Update checklist
router.put('/:id', async (req, res) => {
  try {
    const { name, description, locationId, items } = req.body;

    // Check if checklist exists
    const existing = await dataManager.readById('checklists', req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        error: 'Checklist not found'
      });
    }

    // Check for duplicate names (excluding current checklist)
    if (name && name !== existing.name) {
      const duplicates = await dataManager.query('checklists', c =>
        c.name.toLowerCase() === name.toLowerCase() && c.id !== req.params.id
      );

      if (duplicates.length > 0) {
        return res.status(400).json({
          success: false,
          error: 'Checklist with this name already exists'
        });
      }
    }

    // Validate locationId if provided
    if (locationId !== undefined && locationId !== null) {
      const location = await dataManager.readById('locations', locationId);
      if (!location) {
        return res.status(400).json({
          success: false,
          error: 'Location not found'
        });
      }
    }

    // Format items if provided
    let formattedItems = existing.items;
    if (items && Array.isArray(items)) {
      formattedItems = items.map((item, index) => ({
        id: item.id || index + 1,
        text: item.text || item.item || '',
        category: item.category || 'general',
        priority: item.priority || 'medium'
      }));
    }

    const updateData = {
      name: name || existing.name,
      description: description !== undefined ? description : existing.description,
      locationId: locationId !== undefined ? locationId : existing.locationId,
      items: formattedItems
    };

    const updated = await dataManager.update('checklists', req.params.id, updateData);

    res.json({
      success: true,
      data: updated,
      message: 'Checklist updated successfully'
    });
  } catch (error) {
    console.error('Error updating checklist:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update checklist',
      message: error.message
    });
  }
});

// DELETE /api/checklists/:id - Delete checklist
router.delete('/:id', async (req, res) => {
  try {
    // Check if checklist is referenced in routes
    const routes = await dataManager.readAll('routes');
    const referencedInRoutes = routes.some(route =>
      route.patrolPoints.some(point => point.checklistId === req.params.id)
    );

    if (referencedInRoutes) {
      return res.status(400).json({
        success: false,
        error: 'Cannot delete checklist: it is referenced in one or more routes'
      });
    }

    const deleted = await dataManager.delete('checklists', req.params.id);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'Checklist not found'
      });
    }

    res.json({
      success: true,
      message: 'Checklist deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting checklist:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete checklist',
      message: error.message
    });
  }
});

// POST /api/checklists/generate-from-image - Generate checklist from image using AI
router.post('/generate-from-image', upload.single('image'), async (req, res) => {
  let tempFilePath = null;

  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No image file uploaded'
      });
    }

    tempFilePath = req.file.path;
    const cameraName = req.body.cameraName || 'Uploaded Image';
    const locationId = req.body.locationId || null;

    console.log(`🤖 Generating checklist from uploaded image: ${req.file.originalname}`);

    // Use AI service to analyze image and generate checklist
    const result = await aiService.analyzeImage(tempFilePath, cameraName);

    if (!result.success) {
      return res.status(500).json({
        success: false,
        error: 'AI analysis failed',
        message: result.error
      });
    }

    // Format checklist items
    const items = result.checklist.map((item, index) => ({
      id: index + 1,
      text: item.item || item.text,
      category: item.category || 'general',
      priority: item.priority || 'medium'
    }));

    // Clean up temp file
    await fs.unlink(tempFilePath);
    tempFilePath = null;

    res.json({
      success: true,
      data: {
        items,
        analysis: result.analysis,
        suggestedName: `Checklist for ${cameraName}`,
        locationId
      },
      message: `Generated ${items.length} checklist items`
    });
  } catch (error) {
    console.error('Error generating checklist from image:', error);

    // Clean up temp file on error
    if (tempFilePath) {
      try {
        await fs.unlink(tempFilePath);
      } catch (cleanupError) {
        console.error('Error cleaning up temp file:', cleanupError);
      }
    }

    res.status(500).json({
      success: false,
      error: 'Failed to generate checklist from image',
      message: error.message
    });
  }
});

// POST /api/checklists/generate-from-snapshot - Generate checklist from captured snapshot
router.post('/generate-from-snapshot', async (req, res) => {
  try {
    const { snapshotPath, cameraName, locationId } = req.body;

    if (!snapshotPath) {
      return res.status(400).json({
        success: false,
        error: 'Snapshot path is required'
      });
    }

    console.log(`🤖 Generating checklist from snapshot: ${snapshotPath}`);

    // Verify snapshot file exists
    try {
      await fs.access(snapshotPath);
    } catch (err) {
      return res.status(404).json({
        success: false,
        error: 'Snapshot file not found'
      });
    }

    // Use AI service to analyze image and generate checklist
    const result = await aiService.analyzeImage(snapshotPath, cameraName || 'Camera');

    if (!result.success) {
      return res.status(500).json({
        success: false,
        error: 'AI analysis failed',
        message: result.error
      });
    }

    // Format checklist items
    const items = result.checklist.map((item, index) => ({
      id: index + 1,
      text: item.item || item.text,
      category: item.category || 'general',
      priority: item.priority || 'medium'
    }));

    res.json({
      success: true,
      data: {
        items,
        analysis: result.analysis,
        suggestedName: `Checklist for ${cameraName || 'Camera'}`,
        locationId: locationId || null
      },
      message: `Generated ${items.length} checklist items`
    });
  } catch (error) {
    console.error('Error generating checklist from snapshot:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate checklist from snapshot',
      message: error.message
    });
  }
});

module.exports = router;
