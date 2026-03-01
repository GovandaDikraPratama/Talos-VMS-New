const express = require('express');
const router = express.Router();
const DataManager = require('../utils/dataManager');

const dataManager = new DataManager();

/**
 * Execution History API (Report Module)
 * Read-only access to patrol execution results
 */

// Backfill reportNumber for existing executions that don't have it
(async () => {
  try {
    const all = await dataManager.readAll('executions');
    const needsBackfill = all.some(e => !e.reportNumber);
    if (needsBackfill) {
      const sorted = [...all].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      let counter = 1;
      for (const exec of sorted) {
        if (!exec.reportNumber) {
          await dataManager.update('executions', exec.id, { reportNumber: counter });
        }
        counter++;
      }
      console.log(`✅ Backfilled reportNumber for ${sorted.filter(e => !e.reportNumber).length} executions`);
    }
  } catch (err) {
    console.error('Backfill reportNumber error:', err);
  }
})();

// GET /api/executions - Get all executions with filtering
router.get('/', async (req, res) => {
  try {
    const executions = await dataManager.readAll('executions');

    // Optional filtering
    const { status, routeId, scheduleId, dateFrom, dateTo } = req.query;

    let filtered = executions;

    if (status) {
      filtered = filtered.filter(e => e.status === status);
    }

    if (routeId) {
      filtered = filtered.filter(e => e.routeId === routeId);
    }

    if (scheduleId) {
      filtered = filtered.filter(e => e.scheduleId === scheduleId);
    }

    if (dateFrom) {
      filtered = filtered.filter(e => new Date(e.startTime) >= new Date(dateFrom));
    }

    if (dateTo) {
      filtered = filtered.filter(e => new Date(e.startTime) <= new Date(dateTo));
    }

    // Enrich with route and schedule information
    const routes = await dataManager.readAll('routes');
    const schedules = await dataManager.readAll('schedules');

    const enriched = filtered.map(execution => {
      const route = routes.find(r => r.id === execution.routeId);
      const schedule = schedules.find(s => s.id === execution.scheduleId);

      return {
        ...execution,
        routeName: route ? route.name : 'Unknown Route',
        scheduleName: schedule ? schedule.title : 'Manual Execution'
      };
    });

    // Sort by start time descending (newest first)
    enriched.sort((a, b) => new Date(b.startTime) - new Date(a.startTime));

    res.json({
      success: true,
      data: enriched,
      total: enriched.length
    });
  } catch (error) {
    console.error('Error fetching executions:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch executions',
      message: error.message
    });
  }
});

// GET /api/executions/:id - Get single execution with full details
router.get('/:id', async (req, res) => {
  try {
    const execution = await dataManager.readById('executions', req.params.id);

    if (!execution) {
      return res.status(404).json({
        success: false,
        error: 'Execution not found'
      });
    }

    // Enrich with route and schedule information
    const route = await dataManager.readById('routes', execution.routeId);
    const schedule = execution.scheduleId
      ? await dataManager.readById('schedules', execution.scheduleId)
      : null;

    // Get incidents created by this execution
    const allIncidents = await dataManager.readAll('incidents');
    const incidents = allIncidents.filter(inc => inc.executionId === execution.id);

    res.json({
      success: true,
      data: {
        ...execution,
        routeName: route ? route.name : 'Unknown Route',
        scheduleName: schedule ? schedule.title : 'Manual Execution',
        incidents
      }
    });
  } catch (error) {
    console.error('Error fetching execution:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch execution',
      message: error.message
    });
  }
});

// GET /api/executions/:id/summary - Get execution summary statistics
router.get('/:id/summary', async (req, res) => {
  try {
    const execution = await dataManager.readById('executions', req.params.id);

    if (!execution) {
      return res.status(404).json({
        success: false,
        error: 'Execution not found'
      });
    }

    // Calculate detailed statistics
    const pointsByStatus = {};
    execution.pointResults.forEach(point => {
      pointsByStatus[point.status] = (pointsByStatus[point.status] || 0) + 1;
    });

    const incidentsCount = await dataManager.query('incidents', inc => inc.executionId === execution.id);

    const summary = {
      executionId: execution.id,
      status: execution.status,
      duration: execution.summary.duration,
      startTime: execution.startTime,
      endTime: execution.endTime,
      pointStatistics: {
        total: execution.summary.totalPoints,
        completed: execution.summary.completedPoints,
        failed: execution.summary.totalPoints - execution.summary.completedPoints,
        byStatus: pointsByStatus
      },
      checklistStatistics: {
        passedChecks: execution.summary.passedChecks,
        failedChecks: execution.summary.failedChecks,
        totalChecks: execution.summary.passedChecks + execution.summary.failedChecks
      },
      incidentStatistics: {
        created: execution.summary.incidentsCreated,
        total: incidentsCount.length
      }
    };

    res.json({
      success: true,
      data: summary
    });
  } catch (error) {
    console.error('Error fetching execution summary:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch execution summary',
      message: error.message
    });
  }
});

module.exports = router;
