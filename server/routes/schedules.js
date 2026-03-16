const express = require('express');
const router = express.Router();
const DataManager = require('../utils/dataManager');

const dataManager = new DataManager();

/**
 * Schedule Management API
 * Handles CRUD operations for patrol schedules and execution triggers
 */

// GET /api/schedules - Get all schedules with optional filtering
router.get('/', async (req, res) => {
  try {
    const schedules = await dataManager.readAll('schedules');

    // Optional filtering
    const { status, routeId, assignedTo } = req.query;

    let filtered = schedules;

    if (status) {
      filtered = filtered.filter(s => s.status === status);
    }

    if (routeId) {
      filtered = filtered.filter(s => s.routeId === routeId);
    }

    if (assignedTo) {
      filtered = filtered.filter(s => s.assignedTo === assignedTo);
    }

    // Enrich with route information
    const routes = await dataManager.readAll('routes');
    const enriched = filtered.map(schedule => {
      const route = routes.find(r => r.id === schedule.routeId);
      return {
        ...schedule,
        routeName: route ? route.name : 'Unknown Route'
      };
    });

    res.json({
      success: true,
      data: enriched,
      total: enriched.length
    });
  } catch (error) {
    console.error('Error fetching schedules:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch schedules',
      message: error.message
    });
  }
});

// GET /api/schedules/:id - Get single schedule
router.get('/:id', async (req, res) => {
  try {
    const schedule = await dataManager.readById('schedules', req.params.id);

    if (!schedule) {
      return res.status(404).json({
        success: false,
        error: 'Schedule not found'
      });
    }

    // Enrich with route information
    const route = await dataManager.readById('routes', schedule.routeId);

    res.json({
      success: true,
      data: {
        ...schedule,
        routeName: route ? route.name : 'Unknown Route',
        routePointsCount: route ? route.patrolPoints.length : 0
      }
    });
  } catch (error) {
    console.error('Error fetching schedule:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch schedule',
      message: error.message
    });
  }
});

// POST /api/schedules - Create new schedule
router.post('/', async (req, res) => {
  try {
    const {
      title,
      description,
      routeId,
      dueDate,
      dueTime,
      assignedTo,
      priority,
      status
    } = req.body;

    // Validation
    if (!title) {
      return res.status(400).json({
        success: false,
        error: 'Title is required'
      });
    }

    if (!routeId) {
      return res.status(400).json({
        success: false,
        error: 'Route ID is required'
      });
    }

    if (!dueDate) {
      return res.status(400).json({
        success: false,
        error: 'Due date is required'
      });
    }

    // Validate route exists
    const route = await dataManager.readById('routes', routeId);
    if (!route) {
      return res.status(400).json({
        success: false,
        error: 'Route not found'
      });
    }

    // Generate schedule number
    const schedules = await dataManager.readAll('schedules');
    const scheduleNumber = `PS#${String(schedules.length + 1).padStart(5, '0')}`;

    const scheduleData = {
      scheduleNumber,
      title,
      description: description || '',
      routeId,
      dueDate,
      dueTime: dueTime || '00:00',
      assignedTo: assignedTo || 'Unassigned',
      priority: priority || 'Medium',
      status: status || 'Not Started',
      executionType: 'one-time', // Phase 2 only supports one-time
      executionId: null, // Set when executed
      notes: []
    };

    const newSchedule = await dataManager.create('schedules', scheduleData);

    // Add system note
    newSchedule.notes.push({
      type: 'system',
      author: 'SYSTEM',
      message: `Schedule created - Status: Not Started`,
      timestamp: new Date().toISOString()
    });

    await dataManager.update('schedules', newSchedule.id, newSchedule);

    res.status(201).json({
      success: true,
      data: newSchedule,
      message: 'Schedule created successfully'
    });
  } catch (error) {
    console.error('Error creating schedule:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create schedule',
      message: error.message
    });
  }
});

// PUT /api/schedules/:id - Update schedule
router.put('/:id', async (req, res) => {
  try {
    const existing = await dataManager.readById('schedules', req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        error: 'Schedule not found'
      });
    }

    const {
      title,
      description,
      routeId,
      dueDate,
      dueTime,
      assignedTo,
      priority,
      status
    } = req.body;

    // If status is changing, add a note
    const statusChanged = status && status !== existing.status;

    const updateData = {
      title: title || existing.title,
      description: description !== undefined ? description : existing.description,
      routeId: routeId || existing.routeId,
      dueDate: dueDate || existing.dueDate,
      dueTime: dueTime || existing.dueTime,
      assignedTo: assignedTo || existing.assignedTo,
      priority: priority || existing.priority,
      status: status || existing.status,
      notes: existing.notes
    };

    if (statusChanged) {
      updateData.notes.push({
        type: 'system',
        author: 'SYSTEM',
        message: `Status changed: ${existing.status} → ${status}`,
        timestamp: new Date().toISOString()
      });
    }

    const updated = await dataManager.update('schedules', req.params.id, updateData);

    res.json({
      success: true,
      data: updated,
      message: 'Schedule updated successfully'
    });
  } catch (error) {
    console.error('Error updating schedule:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update schedule',
      message: error.message
    });
  }
});

// DELETE /api/schedules/:id - Delete schedule
router.delete('/:id', async (req, res) => {
  try {
    const schedule = await dataManager.readById('schedules', req.params.id);
    if (!schedule) {
      return res.status(404).json({
        success: false,
        error: 'Schedule not found'
      });
    }

    // Prevent deletion if already executed
    if (schedule.executionId) {
      return res.status(400).json({
        success: false,
        error: 'Cannot delete schedule that has been executed. Archive it instead.'
      });
    }

    const deleted = await dataManager.delete('schedules', req.params.id);

    res.json({
      success: true,
      message: 'Schedule deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting schedule:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete schedule',
      message: error.message
    });
  }
});

// POST /api/schedules/:id/execute - Execute schedule (triggers patrol)
router.post('/:id/execute', async (req, res) => {
  try {
    const schedule = await dataManager.readById('schedules', req.params.id);
    if (!schedule) {
      return res.status(404).json({
        success: false,
        error: 'Schedule not found'
      });
    }

    // Check if already executed
    if (schedule.executionId) {
      return res.status(400).json({
        success: false,
        error: 'Schedule has already been executed',
        executionId: schedule.executionId
      });
    }

    // Check status
    if (schedule.status === 'Closed') {
      return res.status(400).json({
        success: false,
        error: 'Cannot execute closed schedule'
      });
    }

    // Import execution engine
    const ExecutionEngine = require('../services/executionEngine');
    const executionEngine = new ExecutionEngine();

    // Update schedule status to Open
    schedule.status = 'Open';
    schedule.notes.push({
      type: 'system',
      author: 'SYSTEM',
      message: 'Execution started - Status: Not Started → Open',
      timestamp: new Date().toISOString()
    });
    await dataManager.update('schedules', schedule.id, schedule);

    // Start execution
    console.log(`🚀 Starting execution for schedule ${schedule.scheduleNumber}`);

    const execution = await executionEngine.execute(schedule.id);

    // Update schedule with execution ID and close it
    schedule.executionId = execution.id;
    schedule.status = 'Closed';
    schedule.notes.push({
      type: 'system',
      author: 'SYSTEM',
      message: `Execution completed - Status: Open → Closed\nExecution ID: ${execution.id}`,
      timestamp: new Date().toISOString()
    });
    await dataManager.update('schedules', schedule.id, schedule);

    res.json({
      success: true,
      data: {
        schedule,
        execution
      },
      message: 'Schedule executed successfully'
    });
  } catch (error) {
    console.error('Error executing schedule:', error);

    // Try to update schedule status to indicate failure
    try {
      const schedule = await dataManager.readById('schedules', req.params.id);
      if (schedule) {
        schedule.notes.push({
          type: 'error',
          author: 'SYSTEM',
          message: `Execution failed: ${error.message}`,
          timestamp: new Date().toISOString()
        });
        await dataManager.update('schedules', schedule.id, schedule);
      }
    } catch (noteError) {
      console.error('Failed to add error note:', noteError);
    }

    res.status(500).json({
      success: false,
      error: 'Failed to execute schedule',
      message: error.message
    });
  }
});

// GET /api/schedules/:id/execute-stream - Execute schedule with SSE progress stream
router.get('/:id/execute-stream', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const sendEvent = (eventName, data) => {
    try { res.write(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`); } catch (e) { /* client disconnected */ }
  };

  try {
    const schedule = await dataManager.readById('schedules', req.params.id);
    if (!schedule) {
      sendEvent('error', { message: 'Schedule not found' });
      sendEvent('stream_end', { success: false });
      return res.end();
    }

    if (schedule.executionId) {
      sendEvent('error', { message: 'Schedule has already been executed', executionId: schedule.executionId });
      sendEvent('stream_end', { success: false });
      return res.end();
    }

    if (schedule.status === 'Closed') {
      sendEvent('error', { message: 'Cannot execute closed schedule' });
      sendEvent('stream_end', { success: false });
      return res.end();
    }

    const route = await dataManager.readById('routes', schedule.routeId);
    if (!route) {
      sendEvent('error', { message: 'Route not found for this schedule' });
      sendEvent('stream_end', { success: false });
      return res.end();
    }

    // Send init event so UI can pre-render all location cards
    sendEvent('execution_init', {
      scheduleTitle: schedule.title,
      routeName: route.name,
      totalPoints: route.patrolPoints.length,
      points: route.patrolPoints.map(p => ({
        ordinal: p.ordinal,
        locationId: p.locationId,
        hasChecklist: !!p.checklistId
      }))
    });

    // Update schedule status to Open
    schedule.status = 'Open';
    schedule.notes.push({
      type: 'system',
      author: 'SYSTEM',
      message: 'Execution started - Status: Not Started → Open',
      timestamp: new Date().toISOString()
    });
    await dataManager.update('schedules', schedule.id, schedule);

    const ExecutionEngine = require('../services/executionEngine');
    const executionEngine = new ExecutionEngine(sendEvent);

    const execution = await executionEngine.execute(schedule.id);

    // Update schedule with execution ID and close it
    schedule.executionId = execution.id;
    schedule.status = 'Closed';
    schedule.notes.push({
      type: 'system',
      author: 'SYSTEM',
      message: `Execution completed - Status: Open → Closed\nExecution ID: ${execution.id}`,
      timestamp: new Date().toISOString()
    });
    await dataManager.update('schedules', schedule.id, schedule);

    sendEvent('stream_end', { success: true });
    res.end();
  } catch (error) {
    console.error('Error in execute-stream:', error);
    sendEvent('error', { message: error.message || 'Execution failed' });
    sendEvent('stream_end', { success: false });
    res.end();
  }
});

// POST /api/schedules/:id/notes - Add note to schedule
router.post('/:id/notes', async (req, res) => {
  try {
    const schedule = await dataManager.readById('schedules', req.params.id);
    if (!schedule) {
      return res.status(404).json({
        success: false,
        error: 'Schedule not found'
      });
    }

    const { author, message } = req.body;

    if (!author || !message) {
      return res.status(400).json({
        success: false,
        error: 'Author and message are required'
      });
    }

    schedule.notes.push({
      type: 'user',
      author,
      message,
      timestamp: new Date().toISOString()
    });

    const updated = await dataManager.update('schedules', req.params.id, schedule);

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

module.exports = router;
