const fs = require('fs').promises;
const path = require('path');
const DataManager = require('./dataManager');

/**
 * One-time migration service to transform patrols.json into new data structure
 * Migrates data to: locations.json, checklists.json, routes.json, executions.json, incidents.json
 */
class MigrationService {
  constructor() {
    this.dataManager = new DataManager();
    this.dataDir = path.join(__dirname, '../data');
    this.configPath = path.join(__dirname, '../../config.backup');
  }

  /**
   * Main migration function
   * @param {boolean} dryRun - If true, validates without writing files
   * @returns {Promise<Object>} Migration results
   */
  async migrate(dryRun = false) {
    console.log(`Starting migration (dry run: ${dryRun})...`);

    try {
      // Step 1: Backup original patrols.json
      if (!dryRun) {
        await this.backupPatrols();
      }

      // Step 2: Load source data
      const patrols = await this.loadPatrols();
      const config = await this.loadConfig();

      // Step 3: Extract and transform data
      const locations = this.extractLocations(config);
      const checklists = this.extractChecklists(patrols);
      const routes = this.transformPatrolsToRoutes(patrols, locations, checklists);
      const executions = this.extractExecutions(patrols, routes);
      const incidents = this.generateIncidents(executions);

      // Step 4: Validate data integrity
      const validation = this.validateData(locations, checklists, routes, executions, incidents);

      if (!validation.valid) {
        throw new Error(`Validation failed: ${JSON.stringify(validation.errors)}`);
      }

      // Step 5: Write new data files
      if (!dryRun) {
        await this.writeNewDataFiles(locations, checklists, routes, executions, incidents);
      }

      // Step 6: Return migration summary
      const summary = {
        success: true,
        dryRun,
        counts: {
          locations: locations.length,
          checklists: checklists.length,
          routes: routes.length,
          executions: executions.length,
          incidents: incidents.length
        },
        validation
      };

      console.log('Migration completed successfully:', summary);
      return summary;

    } catch (error) {
      console.error('Migration failed:', error);
      throw error;
    }
  }

  /**
   * Backup patrols.json before migration
   */
  async backupPatrols() {
    const source = path.join(this.dataDir, 'patrols.json');
    const backup = path.join(this.dataDir, 'patrols.backup.json');

    try {
      await fs.copyFile(source, backup);
      console.log('✓ Backed up patrols.json');
    } catch (error) {
      throw new Error(`Failed to backup patrols.json: ${error.message}`);
    }
  }

  /**
   * Load patrols.json
   */
  async loadPatrols() {
    const filePath = path.join(this.dataDir, 'patrols.json');
    const data = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(data);
  }

  /**
   * Load config file
   */
  async loadConfig() {
    try {
      const data = await fs.readFile(this.configPath, 'utf-8');
      const config = {};

      // Parse config file (key=value format)
      data.split('\n').forEach(line => {
        const match = line.match(/^([A-Z_0-9]+)=(.+)$/);
        if (match) {
          config[match[1]] = match[2].replace(/^["']|["']$/g, ''); // Remove quotes
        }
      });

      return config;
    } catch (error) {
      console.warn('Could not load config file, using defaults:', error.message);
      return {};
    }
  }

  /**
   * Extract locations from config
   */
  extractLocations(config) {
    const locations = [];

    // Define camera mappings
    const cameras = [
      { id: 'loc-001', channel: '101', num: 1 },
      { id: 'loc-002', channel: '201', num: 2 },
      { id: 'loc-003', channel: '301', num: 3 },
      { id: 'loc-004', channel: '401', num: 4 }
    ];

    cameras.forEach(({ id, channel, num }) => {
      const nameKey = `CAMERA_${num}_NAME`;
      const rtspKey = `CAMERA_${num}_RTSP`;
      const httpKey = `CAMERA_${num}_HTTP`;

      locations.push({
        id,
        name: config[nameKey] || `Camera ${num}`,
        type: 'camera',
        channel,
        rtspUrl: config[rtspKey] || '',
        httpUrl: config[httpKey] || '',
        enabled: true,
        description: `Camera ${num} - ${config[nameKey] || 'Unknown Location'}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    });

    console.log(`✓ Extracted ${locations.length} locations`);
    return locations;
  }

  /**
   * Extract unique checklists from patrols
   */
  extractChecklists(patrols) {
    const checklistMap = new Map();

    patrols.forEach(patrol => {
      if (patrol.checklist && patrol.checklist.length > 0) {
        // Group checklist items by camera
        const cameraGroups = {};

        patrol.checklist.forEach(item => {
          const cameraKey = `camera_${item.cameraId || 'unknown'}`;
          if (!cameraGroups[cameraKey]) {
            cameraGroups[cameraKey] = [];
          }
          cameraGroups[cameraKey].push(item);
        });

        // Create checklist template for each camera group
        Object.entries(cameraGroups).forEach(([cameraKey, items]) => {
          const checklistId = `chk-${patrol.id.slice(0, 8)}-${cameraKey}`;

          if (!checklistMap.has(checklistId)) {
            const cameraId = items[0].cameraId || 1;
            const locationId = `loc-00${cameraId}`;

            checklistMap.set(checklistId, {
              id: checklistId,
              name: `${patrol.name} - ${items[0].cameraName || `Camera ${cameraId}`}`,
              description: `Checklist for ${items[0].cameraName || `Camera ${cameraId}`} from patrol "${patrol.name}"`,
              locationId,
              items: items.map(item => ({
                id: item.id,
                text: item.item,
                category: item.category || 'general',
                priority: item.priority || 'medium'
              })),
              createdAt: patrol.created || new Date().toISOString(),
              updatedAt: new Date().toISOString()
            });
          }
        });
      }
    });

    const checklists = Array.from(checklistMap.values());
    console.log(`✓ Extracted ${checklists.length} unique checklists`);
    return checklists;
  }

  /**
   * Transform patrols to routes
   */
  transformPatrolsToRoutes(patrols, locations, checklists) {
    const routes = [];

    patrols.forEach(patrol => {
      // Build patrol points from snapshots
      const patrolPoints = [];

      if (patrol.snapshots && patrol.snapshots.length > 0) {
        patrol.snapshots.forEach((snapshot, index) => {
          const locationId = `loc-00${snapshot.cameraId}`;

          // Find matching checklist for this location
          const matchingChecklist = checklists.find(c =>
            c.locationId === locationId &&
            c.name.includes(patrol.name)
          );

          patrolPoints.push({
            ordinal: index + 1,
            locationId,
            checklistId: matchingChecklist ? matchingChecklist.id : null,
            notes: ''
          });
        });
      } else {
        // No snapshots, create points for all locations
        locations.forEach((loc, index) => {
          patrolPoints.push({
            ordinal: index + 1,
            locationId: loc.id,
            checklistId: null,
            notes: ''
          });
        });
      }

      routes.push({
        id: patrol.id, // Preserve original patrol ID
        name: patrol.name,
        description: patrol.description || '',
        patrolPoints,
        enabled: true,
        createdAt: patrol.created || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    });

    console.log(`✓ Transformed ${routes.length} patrols to routes`);
    return routes;
  }

  /**
   * Extract execution history from patrols
   */
  extractExecutions(patrols, routes) {
    const executions = [];

    patrols.forEach(patrol => {
      // Only create execution if patrol has been analyzed
      if (patrol.status === 'analyzed' && patrol.analysis) {
        const route = routes.find(r => r.id === patrol.id);

        if (route) {
          const executionId = `exec-${patrol.id}`;

          // Build point results
          const pointResults = [];

          if (patrol.analysis.patrolPoints) {
            patrol.analysis.patrolPoints.forEach((point, index) => {
              pointResults.push({
                ordinal: index + 1,
                locationId: `loc-00${point.cameraId}`,
                snapshotUrl: point.snapshotUrl || '',
                checklistVerification: point.checklistVerification || null,
                aiAnalysis: point.aiAnalysis || '',
                status: point.checklistVerification?.overallStatus || 'unknown',
                timestamp: point.timestamp || patrol.created
              });
            });
          }

          executions.push({
            id: executionId,
            routeId: route.id,
            scheduleId: null, // No schedule (manual execution)
            startTime: patrol.created,
            endTime: patrol.updated || patrol.created,
            status: patrol.analysis.overallStatus || 'completed',
            pointResults,
            summary: {
              totalPoints: pointResults.length,
              passedChecks: patrol.analysis.summary?.passedChecks || 0,
              failedChecks: patrol.analysis.summary?.failedChecks || 0,
              overallStatus: patrol.analysis.overallStatus || 'completed'
            },
            createdAt: patrol.created,
            updatedAt: patrol.updated || patrol.created
          });
        }
      }
    });

    console.log(`✓ Extracted ${executions.length} execution records`);
    return executions;
  }

  /**
   * Generate incidents from failed execution checks
   */
  generateIncidents(executions) {
    const incidents = [];

    executions.forEach(execution => {
      if (execution.pointResults) {
        execution.pointResults.forEach(point => {
          if (point.checklistVerification?.items) {
            point.checklistVerification.items.forEach(item => {
              if (item.status === 'fail') {
                const incidentId = `icd-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

                incidents.push({
                  id: incidentId,
                  title: item.checklistItem || 'Checklist item failed',
                  description: item.aiReasoning || 'No details provided',
                  status: 'Draft', // Auto-created incidents start as Draft
                  priority: item.priority || 'medium',
                  locationId: point.locationId,
                  executionId: execution.id,
                  snapshotUrl: point.snapshotUrl,
                  category: item.category || 'security',
                  notes: [],
                  createdAt: point.timestamp || execution.startTime,
                  updatedAt: point.timestamp || execution.startTime
                });
              }
            });
          }
        });
      }
    });

    console.log(`✓ Generated ${incidents.length} incidents from failed checks`);
    return incidents;
  }

  /**
   * Validate migrated data
   */
  validateData(locations, checklists, routes, executions, incidents) {
    const errors = [];

    // Check all location IDs in routes exist
    routes.forEach(route => {
      route.patrolPoints.forEach(point => {
        if (!locations.find(l => l.id === point.locationId)) {
          errors.push(`Route ${route.id} references non-existent location ${point.locationId}`);
        }
      });
    });

    // Check all checklist IDs in routes exist
    routes.forEach(route => {
      route.patrolPoints.forEach(point => {
        if (point.checklistId && !checklists.find(c => c.id === point.checklistId)) {
          errors.push(`Route ${route.id} references non-existent checklist ${point.checklistId}`);
        }
      });
    });

    // Check all route IDs in executions exist
    executions.forEach(exec => {
      if (!routes.find(r => r.id === exec.routeId)) {
        errors.push(`Execution ${exec.id} references non-existent route ${exec.routeId}`);
      }
    });

    // Check all execution IDs in incidents exist
    incidents.forEach(inc => {
      if (inc.executionId && !executions.find(e => e.id === inc.executionId)) {
        errors.push(`Incident ${inc.id} references non-existent execution ${inc.executionId}`);
      }
    });

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Write new data files
   */
  async writeNewDataFiles(locations, checklists, routes, executions, incidents) {
    await this.dataManager.writeAll('locations', locations);
    console.log('✓ Wrote locations.json');

    await this.dataManager.writeAll('checklists', checklists);
    console.log('✓ Wrote checklists.json');

    await this.dataManager.writeAll('routes', routes);
    console.log('✓ Wrote routes.json');

    await this.dataManager.writeAll('executions', executions);
    console.log('✓ Wrote executions.json');

    await this.dataManager.writeAll('incidents', incidents);
    console.log('✓ Wrote incidents.json');

    // Initialize schedules.json as empty array
    await this.dataManager.writeAll('schedules', []);
    console.log('✓ Wrote schedules.json (empty)');
  }
}

module.exports = MigrationService;
