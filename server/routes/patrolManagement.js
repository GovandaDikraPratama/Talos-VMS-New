const express = require('express');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const snapshotService = require('../services/snapshotService');
const aiService = require('../services/aiService');

const router = express.Router();

// Path to patrols data file
const PATROLS_FILE = path.join(__dirname, '../data/patrols.json');
const SNAPSHOTS_DIR = path.join(__dirname, '../data/snapshots');

// Ensure data directories exist
const DATA_DIR = path.dirname(PATROLS_FILE);
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(SNAPSHOTS_DIR)) {
    fs.mkdirSync(SNAPSHOTS_DIR, { recursive: true });
}

// Helper function to read patrols from file
function readPatrols() {
    try {
        if (!fs.existsSync(PATROLS_FILE)) {
            return [];
        }
        const data = fs.readFileSync(PATROLS_FILE, 'utf8');
        const parsed = JSON.parse(data);

        // Handle both old and new data structures
        if (Array.isArray(parsed)) {
            return parsed;
        } else if (parsed.patrols && Array.isArray(parsed.patrols)) {
            return parsed.patrols;
        } else {
            return [];
        }
    } catch (error) {
        console.error('Error reading patrols file:', error);
        return [];
    }
}

// Helper function to write patrols to file
function writePatrols(patrols) {
    try {
        // Ensure all patrols have required fields
        const sanitizedPatrols = patrols.map(patrol => ({
            id: patrol.id || uuidv4(),
            name: patrol.name || 'Unnamed Patrol',
            description: patrol.description || '',
            created: patrol.created || new Date().toISOString(),
            status: patrol.status || 'draft',
            snapshots: patrol.snapshots || [],
            checklist: patrol.checklist || [],
            analysisResults: patrol.analysisResults || [],
            analyzedAt: patrol.analyzedAt || null,
            lastExecuted: patrol.lastExecuted || null,
            executionData: patrol.executionData || null  // Phase 2.5: Include execution data
        }));

        fs.writeFileSync(PATROLS_FILE, JSON.stringify(sanitizedPatrols, null, 2));
        return true;
    } catch (error) {
        console.error('Error writing patrols file:', error);
        return false;
    }
}

// GET /api/patrols - List all patrols
router.get('/', (req, res) => {
    try {
        const patrols = readPatrols();
        res.json({
            success: true,
            patrols: patrols,
            count: patrols.length
        });
    } catch (error) {
        console.error('Error fetching patrols:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch patrols'
        });
    }
});

// GET /api/patrols/:id - Get specific patrol
router.get('/:id', (req, res) => {
    try {
        const patrols = readPatrols();
        const patrol = patrols.find(p => p.id === req.params.id);

        if (!patrol) {
            return res.status(404).json({
                success: false,
                error: 'Patrol not found'
            });
        }

        res.json({
            success: true,
            patrol: patrol
        });
    } catch (error) {
        console.error('Error fetching patrol:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch patrol'
        });
    }
});

// POST /api/patrols - Create new patrol
router.post('/', (req, res) => {
    try {
        const { name, description } = req.body;

        // Validation
        if (!name || name.trim().length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Patrol name is required'
            });
        }

        if (name.length > 100) {
            return res.status(400).json({
                success: false,
                error: 'Patrol name must be 100 characters or less'
            });
        }

        if (description && description.length > 500) {
            return res.status(400).json({
                success: false,
                error: 'Description must be 500 characters or less'
            });
        }

        const patrols = readPatrols();

        // Check for duplicate names
        const existingPatrol = patrols.find(p => p.name.toLowerCase().trim() === name.toLowerCase().trim());
        if (existingPatrol) {
            return res.status(400).json({
                success: false,
                error: 'A patrol with this name already exists'
            });
        }

        const newPatrol = {
            id: uuidv4(),
            name: name.trim(),
            description: description ? description.trim() : '',
            created: new Date().toISOString(),
            status: 'capturing', // Start with capturing status for Phase 2.2
            snapshots: [],
            checklist: [],
            lastExecuted: null
        };

        patrols.push(newPatrol);

        if (writePatrols(patrols)) {
            res.status(201).json({
                success: true,
                patrol: newPatrol,
                message: 'Patrol created successfully. Starting snapshot capture...'
            });
        } else {
            res.status(500).json({
                success: false,
                error: 'Failed to save patrol'
            });
        }
    } catch (error) {
        console.error('Error creating patrol:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to create patrol'
        });
    }
});

// PUT /api/patrols/:id - Update patrol
router.put('/:id', (req, res) => {
    try {
        const { name, description, status, checklist } = req.body;
        const patrolId = req.params.id;

        // Validation
        if (!name || name.trim().length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Patrol name is required'
            });
        }

        if (name.length > 100) {
            return res.status(400).json({
                success: false,
                error: 'Patrol name must be 100 characters or less'
            });
        }

        if (description && description.length > 500) {
            return res.status(400).json({
                success: false,
                error: 'Description must be 500 characters or less'
            });
        }

        if (status && !['draft', 'capturing', 'captured', 'analyzed', 'ready', 'executed'].includes(status)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid status. Must be draft, capturing, captured, analyzed, ready, or executed'
            });
        }

        const patrols = readPatrols();
        const patrolIndex = patrols.findIndex(p => p.id === patrolId);

        if (patrolIndex === -1) {
            return res.status(404).json({
                success: false,
                error: 'Patrol not found'
            });
        }

        // Check for duplicate names (excluding current patrol)
        const existingPatrol = patrols.find(p => p.id !== patrolId && p.name.toLowerCase().trim() === name.toLowerCase().trim());
        if (existingPatrol) {
            return res.status(400).json({
                success: false,
                error: 'A patrol with this name already exists'
            });
        }

        // Update patrol
        const updatedPatrol = {
            ...patrols[patrolIndex],
            name: name.trim(),
            description: description ? description.trim() : patrols[patrolIndex].description,
            status: status || patrols[patrolIndex].status
        };

        // Update checklist if provided (Phase 2.4)
        if (checklist && Array.isArray(checklist)) {
            updatedPatrol.checklist = checklist;
            console.log(`📋 Updated checklist for patrol "${name}" with ${checklist.length} items`);
        }

        patrols[patrolIndex] = updatedPatrol;

        if (writePatrols(patrols)) {
            res.json({
                success: true,
                patrol: updatedPatrol,
                message: 'Patrol updated successfully'
            });
        } else {
            res.status(500).json({
                success: false,
                error: 'Failed to save patrol changes'
            });
        }
    } catch (error) {
        console.error('Error updating patrol:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to update patrol'
        });
    }
});

// DELETE /api/patrols/:id - Delete patrol
router.delete('/:id', (req, res) => {
    try {
        const patrolId = req.params.id;
        const patrols = readPatrols();
        const patrolIndex = patrols.findIndex(p => p.id === patrolId);

        if (patrolIndex === -1) {
            return res.status(404).json({
                success: false,
                error: 'Patrol not found'
            });
        }

        const deletedPatrol = patrols[patrolIndex];
        patrols.splice(patrolIndex, 1);

        if (writePatrols(patrols)) {
            res.json({
                success: true,
                message: 'Patrol deleted successfully',
                patrol: deletedPatrol
            });
        } else {
            res.status(500).json({
                success: false,
                error: 'Failed to delete patrol'
            });
        }
    } catch (error) {
        console.error('Error deleting patrol:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to delete patrol'
        });
    }
});

// POST /api/patrols/:id/capture-snapshots - Capture snapshots from all cameras
router.post('/:id/capture-snapshots', async (req, res) => {
    try {
        const patrolId = req.params.id;
        const patrols = readPatrols();
        const patrolIndex = patrols.findIndex(p => p.id === patrolId);

        if (patrolIndex === -1) {
            return res.status(404).json({
                success: false,
                error: 'Patrol not found'
            });
        }

        const patrol = patrols[patrolIndex];

        // Ensure snapshots directory exists
        const success = await snapshotService.ensureSnapshotsDirectory(SNAPSHOTS_DIR);
        if (!success) {
            return res.status(500).json({
                success: false,
                error: 'Failed to create snapshots directory'
            });
        }

        console.log(`📸 Starting snapshot capture for patrol: ${patrol.name} (${patrolId})`);

        // Update patrol status to capturing
        patrols[patrolIndex].status = 'capturing';
        writePatrols(patrols);

        // Capture snapshots from all cameras
        const captureResults = await snapshotService.captureAllCameras(patrolId, SNAPSHOTS_DIR);

        // Process results and create snapshot data structure
        const snapshots = captureResults.map(result => {
            const snapshot = {
                cameraId: result.cameraId,
                cameraName: result.cameraName,
                success: result.success,
                timestamp: new Date().toISOString(),
                error: result.error || null
            };

            if (result.success && result.path) {
                // Generate relative path for serving
                const filename = path.basename(result.path);
                snapshot.path = result.path;
                snapshot.url = `/api/snapshots/${filename}`;
                snapshot.filename = filename;
                snapshot.size = result.size;
            }

            return snapshot;
        });

        // Update patrol with snapshots
        patrols[patrolIndex].snapshots = snapshots;

        // Update status based on capture results
        const successfulCaptures = snapshots.filter(s => s.success).length;
        if (successfulCaptures === 4) {
            patrols[patrolIndex].status = 'captured'; // All captures successful, ready for analysis
        } else if (successfulCaptures > 0) {
            patrols[patrolIndex].status = 'partial'; // Some captures successful
        } else {
            patrols[patrolIndex].status = 'failed'; // No captures successful
        }

        // Save updated patrol
        if (writePatrols(patrols)) {
            console.log(`📸 Snapshot capture completed: ${successfulCaptures}/4 successful`);

            res.json({
                success: true,
                message: `Captured ${successfulCaptures}/4 camera snapshots`,
                patrol: patrols[patrolIndex],
                snapshots: snapshots,
                summary: {
                    total: 4,
                    successful: successfulCaptures,
                    failed: 4 - successfulCaptures
                }
            });
        } else {
            res.status(500).json({
                success: false,
                error: 'Failed to save patrol snapshots'
            });
        }

    } catch (error) {
        console.error('Error capturing snapshots:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to capture snapshots: ' + error.message
        });
    }
});

// GET /api/patrols/:id/snapshots - Get patrol snapshots info
router.get('/:id/snapshots', (req, res) => {
    try {
        const patrolId = req.params.id;
        const patrols = readPatrols();
        const patrol = patrols.find(p => p.id === patrolId);

        if (!patrol) {
            return res.status(404).json({
                success: false,
                error: 'Patrol not found'
            });
        }

        res.json({
            success: true,
            snapshots: patrol.snapshots || [],
            summary: {
                total: patrol.snapshots ? patrol.snapshots.length : 0,
                successful: patrol.snapshots ? patrol.snapshots.filter(s => s.success).length : 0,
                failed: patrol.snapshots ? patrol.snapshots.filter(s => !s.success).length : 0
            }
        });

    } catch (error) {
        console.error('Error fetching patrol snapshots:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch patrol snapshots'
        });
    }
});

// POST /api/patrols/:id/analyze-snapshots - Phase 2.3: Sequential AI Image Analysis
router.post('/:id/analyze-snapshots', async (req, res) => {
    try {
        const patrolId = req.params.id;
        const patrols = readPatrols();
        const patrolIndex = patrols.findIndex(p => p.id === patrolId);

        if (patrolIndex === -1) {
            return res.status(404).json({
                success: false,
                error: 'Patrol not found'
            });
        }

        const patrol = patrols[patrolIndex];

        // Check if patrol has snapshots
        if (!patrol.snapshots || patrol.snapshots.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'No snapshots available for analysis. Capture snapshots first.'
            });
        }

        // Filter successful snapshots only
        const successfulSnapshots = patrol.snapshots.filter(s => s.success && s.path);
        if (successfulSnapshots.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'No successful snapshots available for analysis'
            });
        }

        console.log(`🤖 Starting AI analysis for patrol: ${patrol.name} (${patrolId})`);

        // Update patrol status to analyzing
        patrols[patrolIndex].status = 'analyzing';
        writePatrols(patrols);

        // Setup SSE headers
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        res.setHeader('X-Accel-Buffering', 'no');
        res.flushHeaders(); // Important: flush headers immediately

        // Send connected message
        res.write(': connected\n\n');

        // Prepare snapshots with full paths for AI service
        const snapshotsForAnalysis = successfulSnapshots.map(snapshot => ({
            cameraId: snapshot.cameraId,
            cameraName: snapshot.cameraName,
            filename: snapshot.filename,
            fullPath: snapshot.path,
            success: true
        }));

        const allResults = [];

        // Process each camera sequentially and stream results
        for (let i = 0; i < snapshotsForAnalysis.length; i++) {
            const snapshot = snapshotsForAnalysis[i];
            console.log(`📸 Analyzing camera ${snapshot.cameraId}...`);

            try {
                // Analyze this camera
                const result = await aiService.analyzeImage(
                    snapshot.fullPath,
                    `${snapshot.cameraName} (Camera ${snapshot.cameraId})`,
                    null
                );

                // Add camera metadata to result
                const cameraResult = {
                    ...result,
                    cameraId: snapshot.cameraId,
                    cameraName: snapshot.cameraName,
                    filename: snapshot.filename,
                    camera: `${snapshot.cameraName} (Camera ${snapshot.cameraId})`
                };

                allResults.push(cameraResult);

                // Stream this result immediately
                res.write(`data: ${JSON.stringify(cameraResult)}\n\n`);
                console.log(`✅ Camera ${snapshot.cameraId} result streamed`);

            } catch (error) {
                console.error(`❌ Camera ${snapshot.cameraId} analysis error:`, error);

                const errorResult = {
                    success: false,
                    error: `Analysis failed: ${error.message}`,
                    cameraId: snapshot.cameraId,
                    cameraName: snapshot.cameraName,
                    filename: snapshot.filename,
                    camera: `${snapshot.cameraName} (Camera ${snapshot.cameraId})`,
                    timestamp: new Date().toISOString()
                };

                allResults.push(errorResult);
                res.write(`data: ${JSON.stringify(errorResult)}\n\n`);
            }
        }

        // Calculate summary
        const summary = {
            total: allResults.length,
            successful: allResults.filter(r => r.success).length,
            failed: allResults.filter(r => !r.success).length
        };

        // Consolidate all checklists from analysisResults into a single patrol.checklist array
        let consolidatedChecklist = [];
        let checklistIdCounter = 1;

        allResults.forEach(result => {
            if (result.success && result.checklist && Array.isArray(result.checklist)) {
                result.checklist.forEach(item => {
                    consolidatedChecklist.push({
                        id: checklistIdCounter++,
                        item: item.item,
                        category: item.category || 'general',
                        priority: item.priority || 'medium',
                        cameraId: result.cameraId,
                        cameraName: result.cameraName
                    });
                });
            }
        });

        console.log(`📋 Consolidated ${consolidatedChecklist.length} checklist items from ${allResults.length} cameras`);

        // Update patrol with all analysis results and consolidated checklist
        patrols[patrolIndex].analysisResults = allResults;
        patrols[patrolIndex].checklist = consolidatedChecklist;
        patrols[patrolIndex].status = 'analyzed';
        patrols[patrolIndex].analyzedAt = new Date().toISOString();
        writePatrols(patrols);

        console.log(`🎉 AI analysis completed: ${summary.successful}/${summary.total} successful`);

        // Send completion message
        res.write(`data: ${JSON.stringify({ completed: true, summary })}\n\n`);
        res.end();

    } catch (error) {
        console.error('Error during AI analysis:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to analyze snapshots: ' + error.message
        });
    }
});

// POST /api/patrols/:id/save-template - Save analyzed patrol as ready template (Phase 2.4)
router.post('/:id/save-template', (req, res) => {
    try {
        const patrolId = req.params.id;
        const patrols = readPatrols();
        const patrolIndex = patrols.findIndex(p => p.id === patrolId);

        if (patrolIndex === -1) {
            return res.status(404).json({
                success: false,
                error: 'Patrol not found'
            });
        }

        const patrol = patrols[patrolIndex];

        // Validate that patrol has been analyzed
        if (patrol.status !== 'analyzed') {
            return res.status(400).json({
                success: false,
                error: 'Patrol must be analyzed before saving as template'
            });
        }

        // Update status to ready
        patrols[patrolIndex].status = 'ready';

        if (writePatrols(patrols)) {
            console.log(`✅ Patrol "${patrol.name}" saved as template with ${patrol.checklist?.length || 0} checklist items`);

            res.json({
                success: true,
                message: 'Patrol template saved successfully',
                patrol: patrols[patrolIndex]
            });
        } else {
            throw new Error('Failed to write patrol data');
        }
    } catch (error) {
        console.error('Error saving patrol template:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to save patrol template: ' + error.message
        });
    }
});

// POST /api/patrols/:id/capture-execution-snapshots - Phase 2.5: Capture fresh snapshots for patrol execution
router.post('/:id/capture-execution-snapshots', async (req, res) => {
    try {
        const patrolId = req.params.id;
        const patrols = readPatrols();
        const patrolIndex = patrols.findIndex(p => p.id === patrolId);

        if (patrolIndex === -1) {
            return res.status(404).json({
                success: false,
                error: 'Patrol not found'
            });
        }

        const patrol = patrols[patrolIndex];

        console.log(`📸 Capturing execution snapshots for patrol: ${patrol.name} (${patrolId})`);

        // Update patrol status to executing
        patrols[patrolIndex].status = 'executing';
        writePatrols(patrols);

        // Capture fresh snapshots using existing snapshot service
        const captureResults = await snapshotService.captureAllCameras(patrolId, SNAPSHOTS_DIR);

        // Process results and create execution snapshot data structure
        const executionSnapshots = captureResults.map(result => {
            const snapshot = {
                cameraId: result.cameraId,
                cameraName: result.cameraName,
                success: result.success,
                timestamp: new Date().toISOString(),
                error: result.error || null
            };

            if (result.success && result.path) {
                // Generate relative path for serving - use execution prefix
                const filename = path.basename(result.path).replace('patrol-', 'execution-');
                snapshot.path = result.path;
                snapshot.url = `/api/snapshots/${path.basename(result.path)}`;
                snapshot.filename = path.basename(result.path);
                snapshot.size = result.size;
            }

            return snapshot;
        });

        // Store execution snapshots separately from template snapshots
        if (!patrols[patrolIndex].executionData) {
            patrols[patrolIndex].executionData = {};
        }
        patrols[patrolIndex].executionData.executionSnapshots = executionSnapshots;
        patrols[patrolIndex].executionData.capturedAt = new Date().toISOString();

        // Save updated patrol
        const successfulCaptures = executionSnapshots.filter(s => s.success).length;

        if (writePatrols(patrols)) {
            console.log(`📸 Execution snapshot capture completed: ${successfulCaptures}/4 successful`);

            res.json({
                success: true,
                message: `Captured ${successfulCaptures}/4 execution snapshots`,
                snapshots: executionSnapshots,
                summary: {
                    total: 4,
                    successful: successfulCaptures,
                    failed: 4 - successfulCaptures
                }
            });
        } else {
            res.status(500).json({
                success: false,
                error: 'Failed to save execution snapshots'
            });
        }

    } catch (error) {
        console.error('Error capturing execution snapshots:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to capture execution snapshots: ' + error.message
        });
    }
});

// POST /api/patrols/:id/execution-analysis - Phase 2.5: AI analysis with checklist verification
router.post('/:id/execution-analysis', async (req, res) => {
    try {
        const patrolId = req.params.id;
        const patrols = readPatrols();
        const patrolIndex = patrols.findIndex(p => p.id === patrolId);

        if (patrolIndex === -1) {
            return res.status(404).json({
                success: false,
                error: 'Patrol not found'
            });
        }

        const patrol = patrols[patrolIndex];

        // Use execution snapshots if available, otherwise fall back to template snapshots
        const snapshots = patrol.executionData?.executionSnapshots || patrol.snapshots;
        const usingExecutionSnapshots = !!(patrol.executionData?.executionSnapshots);

        if (!snapshots || snapshots.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'No snapshots available for analysis'
            });
        }

        // Filter successful snapshots only
        const successfulSnapshots = snapshots.filter(s => s.success && s.path);
        if (successfulSnapshots.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'No successful snapshots available for analysis'
            });
        }

        console.log(`🤖 Starting execution analysis with checklist verification for patrol: ${patrol.name} (${patrolId})`);
        console.log(`📸 Using ${usingExecutionSnapshots ? 'execution' : 'template'} snapshots for analysis (${successfulSnapshots.length} cameras)`);

        // Setup SSE headers
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        res.setHeader('X-Accel-Buffering', 'no');
        res.flushHeaders();

        // Send connected message
        res.write(': connected\n\n');

        const executionAnalysisResults = [];

        // Process each camera sequentially with checklist context
        for (let i = 0; i < successfulSnapshots.length; i++) {
            const snapshot = successfulSnapshots[i];
            const cameraChecklist = patrol.checklist.filter(item => item.cameraId === snapshot.cameraId);

            console.log(`📸 Analyzing camera ${snapshot.cameraId} with ${cameraChecklist.length} checklist items...`);

            try {
                // Call AI service to analyze snapshot with checklist
                const result = await aiService.analyzeExecutionSnapshot(
                    snapshot.path,
                    `${snapshot.cameraName} (Camera ${snapshot.cameraId})`,
                    cameraChecklist
                );

                // Add camera metadata to result
                const cameraResult = {
                    ...result,
                    cameraId: snapshot.cameraId,
                    cameraName: snapshot.cameraName,
                    filename: snapshot.filename
                };

                executionAnalysisResults.push(cameraResult);

                // Stream this result immediately
                res.write(`data: ${JSON.stringify(cameraResult)}\n\n`);
                console.log(`✅ Camera ${snapshot.cameraId} execution analysis streamed (${result.verifiedItems?.length || 0} items verified)`);

            } catch (error) {
                console.error(`❌ Camera ${snapshot.cameraId} execution analysis error:`, error);

                const errorResult = {
                    success: false,
                    error: `Analysis failed: ${error.message}`,
                    cameraId: snapshot.cameraId,
                    cameraName: snapshot.cameraName,
                    filename: snapshot.filename,
                    verifiedItems: [],
                    timestamp: new Date().toISOString()
                };

                executionAnalysisResults.push(errorResult);
                res.write(`data: ${JSON.stringify(errorResult)}\n\n`);
            }
        }

        // Calculate summary
        const summary = {
            total: executionAnalysisResults.length,
            successful: executionAnalysisResults.filter(r => r.success).length,
            failed: executionAnalysisResults.filter(r => !r.success).length,
            totalVerified: executionAnalysisResults.reduce((sum, r) => sum + (r.verifiedItems?.length || 0), 0)
        };

        // Save execution analysis results
        if (!patrols[patrolIndex].executionData) {
            patrols[patrolIndex].executionData = {};
        }
        patrols[patrolIndex].executionData.executionAnalysis = executionAnalysisResults;
        patrols[patrolIndex].executionData.analyzedAt = new Date().toISOString();
        writePatrols(patrols);

        console.log(`🎉 Execution analysis completed: ${summary.successful}/${summary.total} successful, ${summary.totalVerified} items verified`);

        // Send completion message
        res.write(`data: ${JSON.stringify({ completed: true, summary })}\n\n`);
        res.end();

    } catch (error) {
        console.error('Error during execution analysis:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to analyze execution snapshots: ' + error.message
        });
    }
});

// PUT /api/patrols/:id/complete-execution - Phase 2.5: Complete patrol execution with verification data
router.put('/:id/complete-execution', (req, res) => {
    try {
        const patrolId = req.params.id;
        const { checklistVerification } = req.body;
        const patrols = readPatrols();
        const patrolIndex = patrols.findIndex(p => p.id === patrolId);

        if (patrolIndex === -1) {
            return res.status(404).json({
                success: false,
                error: 'Patrol not found'
            });
        }

        const patrol = patrols[patrolIndex];

        console.log(`💾 Completing patrol execution for: ${patrol.name} (${patrolId})`);

        // Build complete execution data structure
        if (!patrols[patrolIndex].executionData) {
            patrols[patrolIndex].executionData = {};
        }

        // Store checklist verification data
        patrols[patrolIndex].executionData.checklistVerification = checklistVerification;
        patrols[patrolIndex].executionData.completedAt = new Date().toISOString();

        // Update patrol status to executed
        patrols[patrolIndex].status = 'executed';
        patrols[patrolIndex].lastExecuted = new Date().toISOString();

        if (writePatrols(patrols)) {
            const verifiedCount = checklistVerification.filter(item => item.verified).length;
            const aiVerifiedCount = checklistVerification.filter(item => item.aiVerified).length;
            const manualOverrideCount = checklistVerification.filter(item => item.manualOverride).length;

            console.log(`✅ Patrol execution completed: ${verifiedCount}/${checklistVerification.length} items verified (${aiVerifiedCount} AI, ${manualOverrideCount} manual overrides)`);

            res.json({
                success: true,
                message: 'Patrol execution completed successfully',
                patrol: patrols[patrolIndex],
                stats: {
                    totalItems: checklistVerification.length,
                    verified: verifiedCount,
                    aiVerified: aiVerifiedCount,
                    manualOverrides: manualOverrideCount
                }
            });
        } else {
            throw new Error('Failed to write patrol data');
        }
    } catch (error) {
        console.error('Error completing patrol execution:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to complete patrol execution: ' + error.message
        });
    }
});

// GET /api/patrols/:id/analysis-progress - Get current AI analysis progress
router.get('/:id/analysis-progress', (req, res) => {
    try {
        const patrolId = req.params.id;

        // Get progress from AI service
        const progress = aiService.getAnalysisProgress(patrolId);

        if (!progress) {
            return res.json({
                success: false,
                message: 'No analysis in progress for this patrol'
            });
        }

        res.json({
            success: true,
            progress: {
                currentSnapshot: progress.currentSnapshot,
                totalSnapshots: progress.totalSnapshots,
                currentCamera: progress.currentCamera,
                currentStep: progress.currentStep,
                totalSteps: progress.totalSteps,
                status: progress.status,
                elapsedTime: Math.floor(progress.elapsedTime / 1000), // Return seconds
                currentCameraElapsed: Math.floor((progress.currentCameraElapsed || 0) / 1000), // Current camera elapsed time in seconds
                completed: progress.completed
            }
        });

    } catch (error) {
        console.error('Error getting analysis progress:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get analysis progress'
        });
    }
});

module.exports = router;