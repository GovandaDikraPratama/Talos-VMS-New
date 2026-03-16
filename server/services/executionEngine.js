const DataManager = require('../utils/dataManager');
const snapshotService = require('./snapshotService');
const aiService = require('./aiService');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

/**
 * Execution Engine - Orchestrates Patrol Execution Workflow
 *
 * Workflow:
 * 1. Load schedule and route
 * 2. For each patrol point:
 *    - Capture snapshot from camera
 *    - Run AI analysis if checklist assigned
 *    - Verify checklist items
 *    - Create Draft incidents for failures
 * 3. Store execution results
 * 4. Return execution summary
 */
class ExecutionEngine {
  constructor(progressCallback = null) {
    this.dataManager = new DataManager();
    this.snapshotService = snapshotService;
    this.progressCallback = progressCallback;
  }

  emit(event, data) {
    if (this.progressCallback) {
      try { this.progressCallback(event, data); } catch (e) { /* client disconnected */ }
    }
  }

  /**
   * Execute a patrol schedule
   * @param {string} scheduleId - Schedule ID to execute
   * @returns {Promise<Object>} Execution result
   */
  async execute(scheduleId) {
    const startTime = Date.now();

    try {
      console.log(`\n${'='.repeat(60)}`);
      console.log(`🚀 EXECUTION ENGINE - Starting Patrol Execution`);
      console.log(`Schedule ID: ${scheduleId}`);
      console.log(`${'='.repeat(60)}\n`);

      // Step 1: Load schedule
      const schedule = await this.dataManager.readById('schedules', scheduleId);
      if (!schedule) {
        throw new Error(`Schedule ${scheduleId} not found`);
      }

      // Step 2: Load route
      const route = await this.dataManager.readById('routes', schedule.routeId);
      if (!route) {
        throw new Error(`Route ${schedule.routeId} not found`);
      }

      console.log(`📋 Schedule: ${schedule.title} (${schedule.scheduleNumber})`);
      console.log(`🗺️  Route: ${route.name} (${route.patrolPoints.length} points)\n`);

      // Step 3: Create execution record
      const executionId = `exec-${uuidv4()}`;

      // Assign sequential report number
      const allExecutions = await this.dataManager.readAll('executions');
      const maxNumber = allExecutions.reduce((max, e) => Math.max(max, e.reportNumber || 0), 0);
      const reportNumber = maxNumber + 1;

      const execution = {
        id: executionId,
        reportNumber,
        scheduleId,
        routeId: route.id,
        startTime: new Date().toISOString(),
        endTime: null,
        status: 'in_progress',
        pointResults: [],
        summary: {
          totalPoints: route.patrolPoints.length,
          completedPoints: 0,
          passedChecks: 0,
          failedChecks: 0,
          incidentsCreated: 0
        }
      };

      // Step 4: Execute each patrol point
      for (let i = 0; i < route.patrolPoints.length; i++) {
        const point = route.patrolPoints[i];
        console.log(`\n${'─'.repeat(60)}`);
        console.log(`📍 Point ${point.ordinal}/${route.patrolPoints.length}`);
        console.log(`${'─'.repeat(60)}`);

        const pointResult = await this.executePatrolPoint(point, execution.id, i + 1);
        execution.pointResults.push(pointResult);

        // Update summary
        if (pointResult.status === 'completed') {
          execution.summary.completedPoints++;
        }

        if (pointResult.checklistVerification) {
          execution.summary.passedChecks += pointResult.checklistVerification.passedChecks || 0;
          execution.summary.failedChecks += pointResult.checklistVerification.failedChecks || 0;
          execution.summary.incidentsCreated += pointResult.incidentsCreated || 0;
        }

        // Small delay between points
        if (i < route.patrolPoints.length - 1) {
          await this.delay(500);
        }
      }

      // Step 5: Finalize execution
      execution.endTime = new Date().toISOString();
      execution.status = execution.summary.completedPoints === execution.summary.totalPoints
        ? 'completed'
        : 'partial';

      const duration = ((Date.now() - startTime) / 1000).toFixed(1);
      execution.summary.duration = `${duration}s`;

      // Save execution
      await this.dataManager.create('executions', execution);

      this.emit('execution_complete', {
        executionId: execution.id,
        reportNumber: execution.reportNumber,
        status: execution.status,
        summary: execution.summary
      });

      console.log(`\n${'='.repeat(60)}`);
      console.log(`✅ EXECUTION COMPLETE`);
      console.log(`${'='.repeat(60)}`);
      console.log(`Duration: ${duration}s`);
      console.log(`Completed: ${execution.summary.completedPoints}/${execution.summary.totalPoints}`);
      console.log(`Passed Checks: ${execution.summary.passedChecks}`);
      console.log(`Failed Checks: ${execution.summary.failedChecks}`);
      console.log(`Incidents Created: ${execution.summary.incidentsCreated}`);
      console.log(`${'='.repeat(60)}\n`);

      return execution;

    } catch (error) {
      console.error(`\n❌ EXECUTION FAILED: ${error.message}\n`);
      throw error;
    }
  }

  /**
   * Execute a single patrol point
   * @param {Object} point - Patrol point configuration
   * @param {string} executionId - Execution ID
   * @param {number} pointNumber - Point number
   * @returns {Promise<Object>} Point execution result
   */
  async executePatrolPoint(point, executionId, pointNumber) {
    const pointStartTime = Date.now();

    // Load location
    const location = await this.dataManager.readById('locations', point.locationId);
    if (!location) {
      console.error(`❌ Location ${point.locationId} not found`);
      this.emit('point_failed', { ordinal: point.ordinal, error: 'Location not found' });
      return {
        ordinal: point.ordinal,
        locationId: point.locationId,
        locationName: 'Unknown',
        status: 'failed',
        error: 'Location not found',
        timestamp: new Date().toISOString()
      };
    }

    console.log(`📍 Location: ${location.name}`);
    this.emit('point_start', { ordinal: point.ordinal, locationId: point.locationId, locationName: location.name });

    // Extract camera ID from location (loc-001 → 1)
    const cameraId = parseInt(location.id.split('-')[1]);

    // Step 1: Capture snapshot
    console.log(`📸 Capturing snapshot from camera ${cameraId}...`);

    const snapshotFilename = `exec-${executionId}-point${pointNumber}-${Date.now()}.jpg`;
    const snapshotPath = path.join(__dirname, '../data/snapshots', snapshotFilename);

    const snapshotResult = await this.snapshotService.captureSnapshot(cameraId, snapshotPath);

    if (!snapshotResult.success) {
      console.error(`❌ Snapshot failed: ${snapshotResult.error}`);
      this.emit('point_failed', { ordinal: point.ordinal, locationName: location.name, error: `Snapshot capture failed: ${snapshotResult.error}` });
      return {
        ordinal: point.ordinal,
        locationId: point.locationId,
        locationName: location.name,
        status: 'failed',
        error: `Snapshot capture failed: ${snapshotResult.error}`,
        timestamp: new Date().toISOString()
      };
    }

    console.log(`✅ Snapshot captured (${(snapshotResult.size / 1024).toFixed(1)} KB)`);
    this.emit('snapshot_captured', { ordinal: point.ordinal, locationName: location.name, snapshotUrl: `/api/snapshots/${snapshotFilename}` });

    const pointResult = {
      ordinal: point.ordinal,
      locationId: point.locationId,
      locationName: location.name,
      snapshotUrl: `/api/snapshots/${snapshotFilename}`,
      snapshotPath,
      checklistVerification: null,
      aiAnalysis: null,
      status: 'completed',
      incidentsCreated: 0,
      timestamp: new Date().toISOString(),
      duration: null
    };

    // Step 2: Run AI analysis if checklist is assigned
    if (point.checklistId) {
      const checklist = await this.dataManager.readById('checklists', point.checklistId);

      if (checklist) {
        console.log(`🤖 Running AI analysis with checklist: ${checklist.name}`);
        console.log(`   Items to verify: ${checklist.items.length}`);

        try {
          const checklistItems = checklist.items.map(item => ({
            id: item.id,
            item: item.text,
            category: item.category,
            priority: item.priority
          }));

          this.emit('ai_analyzing', { ordinal: point.ordinal, locationName: location.name });
          const aiResult = await aiService.analyzeExecutionSnapshot(snapshotPath, location.name, checklistItems);

          if (aiResult.success) {
            console.log(`✅ AI analysis complete`);

            pointResult.aiAnalysis = aiResult.analysis;

            // Step 3: Verify checklist items
            const verification = this.verifyChecklistFromAI(checklist, aiResult);
            pointResult.checklistVerification = verification;

            console.log(`📊 Checklist verification:`);
            console.log(`   Passed: ${verification.passedChecks}`);
            console.log(`   Failed: ${verification.failedChecks}`);

            // Step 4: Create Draft incidents for failed checks
            if (verification.failedChecks > 0) {
              console.log(`⚠️  Creating ${verification.failedChecks} Draft incidents...`);

              const incidents = await this.createIncidentsFromFailures(
                verification.items.filter(item => item.status === 'fail'),
                location,
                executionId,
                snapshotFilename
              );

              pointResult.incidentsCreated = incidents.length;
              console.log(`✅ Created ${incidents.length} Draft incidents`);
            }
          } else {
            console.warn(`⚠️  AI analysis failed: ${aiResult.error}`);
            pointResult.aiAnalysis = `Error: ${aiResult.error}`;
          }
        } catch (aiError) {
          console.error(`❌ AI analysis error: ${aiError.message}`);
          pointResult.aiAnalysis = `Error: ${aiError.message}`;
        }
      } else {
        console.warn(`⚠️  Checklist ${point.checklistId} not found`);
      }
    } else {
      console.log(`ℹ️  No checklist assigned - skipping AI analysis`);
    }

    pointResult.duration = `${((Date.now() - pointStartTime) / 1000).toFixed(1)}s`;

    this.emit('point_complete', {
      ordinal: point.ordinal,
      locationName: location.name,
      snapshotUrl: pointResult.snapshotUrl,
      duration: pointResult.duration,
      passedChecks: pointResult.checklistVerification ? pointResult.checklistVerification.passedChecks : null,
      failedChecks: pointResult.checklistVerification ? pointResult.checklistVerification.failedChecks : null,
      hasChecklist: !!point.checklistId
    });

    return pointResult;
  }

  /**
   * Verify checklist items using AI execution analysis results
   * @param {Object} checklist - Checklist template
   * @param {Object} aiResult - AI execution analysis result (from analyzeExecutionSnapshot)
   * @returns {Object} Verification result
   */
  verifyChecklistFromAI(checklist, aiResult) {
    const verifiedIds = new Set(aiResult.verifiedItems || []);
    const reasoning = aiResult.reasoning || {};

    const items = checklist.items.map(item => {
      const verified = verifiedIds.has(item.id);
      return {
        checklistItemId: item.id,
        checklistItem: item.text,
        category: item.category,
        priority: item.priority,
        status: verified ? 'pass' : 'fail',
        aiReasoning: reasoning[item.id] ||
          (verified
            ? 'Item terverifikasi berdasarkan analisis visual AI'
            : 'Item tidak dapat diverifikasi secara visual - diperlukan verifikasi manual')
      };
    });

    const passedChecks = items.filter(i => i.status === 'pass').length;
    const failedChecks = items.filter(i => i.status === 'fail').length;

    return {
      checklistId: checklist.id,
      checklistName: checklist.name,
      items,
      passedChecks,
      failedChecks,
      overallStatus: failedChecks === 0 ? 'pass' : 'fail'
    };
  }

  /**
   * Create Draft incidents from failed checklist items
   * @param {Array} failedItems - Failed checklist items
   * @param {Object} location - Location object
   * @param {string} executionId - Execution ID
   * @param {string} snapshotFilename - Snapshot filename
   * @returns {Promise<Array>} Created incidents
   */
  async createIncidentsFromFailures(failedItems, location, executionId, snapshotFilename) {
    const incidents = [];

    for (const item of failedItems) {
      const incident = {
        title: item.checklistItem,
        description: item.aiReasoning || 'Item failed verification',
        status: 'Draft', // Auto-created incidents start as Draft
        priority: item.priority || 'Medium',
        category: item.category || 'general',
        locationId: location.id,
        locationName: location.name,
        executionId,
        snapshotUrl: `/api/snapshots/${snapshotFilename}`,
        reporter: 'SYSTEM',
        notes: []
      };

      const created = await this.dataManager.create('incidents', incident);
      incidents.push(created);
    }

    return incidents;
  }

  /**
   * Delay helper
   * @param {number} ms - Milliseconds to delay
   * @returns {Promise}
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

module.exports = ExecutionEngine;
