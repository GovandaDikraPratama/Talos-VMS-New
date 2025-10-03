const fs = require('fs');
const sharp = require('sharp');
const path = require('path');

// Import fetch for Node.js (available in Node 18+, or use node-fetch for older versions)
const fetch = globalThis.fetch || require('node-fetch');

/**
 * AI Service for Phase 2.3: Sequential AI Image Analysis
 * Optimized version with image compression and performance enhancements
 */
class AIService {
    constructor() {
        // Use exact configuration from working ai-test.html and chat.html
        this.API_URL = 'https://gpt.alvamitra.com/api';
        this.API_KEY = 'sk-d88c28a392384b459d1144c0eec32be2';
        this.AI_MODEL = 'gemma3:latest';

        // Performance configuration
        this.REQUEST_TIMEOUT = 120000; // 2 minutes timeout
        this.MAX_IMAGE_WIDTH = 1920;   // Max width for compression
        this.MAX_IMAGE_HEIGHT = 1080;  // Max height for compression
        this.JPEG_QUALITY = 80;        // Compression quality
        this.MAX_FILE_SIZE_MB = 10;    // Maximum file size before compression

        // STAGE 1: Security analysis prompt (returns plain text)
        this.SECURITY_ANALYSIS_PROMPT = `Analyze this security camera image and provide a detailed assessment covering:

1. **Security Concerns**: Any suspicious activities, unauthorized access, or security vulnerabilities
2. **Facility Maintenance**: Equipment condition, infrastructure issues, wear and tear
3. **Cleaning & Housekeeping**: Cleanliness, clutter, organization, hygiene
4. **Safety Issues**: Fire hazards, obstructions, emergency exit accessibility, trip hazards
5. **Compliance**: Visibility of safety equipment, proper signage, emergency lighting

Provide a comprehensive analysis in plain text format.`;

        // STAGE 2: Checklist generation prompt (returns JSON array)
        this.CHECKLIST_GENERATION_PROMPT = `Based on the security analysis provided below, generate a practical verification checklist for security personnel to physically check during patrol.

SECURITY ANALYSIS:
{ANALYSIS_TEXT}

Generate a JSON array of 3-7 SPECIFIC, OBSERVABLE, ACTIONABLE checklist items that patrol personnel can physically verify by looking at this exact location.

IMPORTANT GUIDELINES:
✓ GOOD items are specific and observable:
  - "Verify main entrance door is fully closed and lock engaged"
  - "Confirm fire extinguisher mounted on wall and pressure gauge in green zone"
  - "Check emergency exit sign is illuminated and visible"
  - "Ensure hallway floor is clear of obstructions and debris"

✗ BAD items are vague and generic:
  - "Check security" (too vague)
  - "Monitor the area" (not actionable)
  - "Ensure safety" (not specific)
  - "Review access" (not observable)

Each item MUST:
- Reference specific physical elements visible in the analyzed image
- Use action verbs: "Verify", "Confirm", "Check", "Ensure", "Inspect"
- Be completable in 30 seconds by looking at the scene
- Have clear pass/fail criteria

Respond ONLY with a JSON array in this exact format:
[
  {"id": 1, "item": "Verify main entrance door is fully closed with deadbolt engaged", "category": "access_control", "priority": "high"},
  {"id": 2, "item": "Confirm fire extinguisher is mounted, visible, and pressure gauge shows green", "category": "fire_safety", "priority": "high"},
  {"id": 3, "item": "Check hallway is clear of obstructions, debris, and trip hazards", "category": "safety_hazards", "priority": "medium"}
]

Available categories: access_control, fire_safety, emergency_exits, safety_hazards, security_equipment, lighting, housekeeping, maintenance
Available priorities: high, medium, low`;

        // Progress tracking for current analysis session
        this.currentAnalysis = null;

        console.log('🤖 AI Service initialized for Phase 2.3 Sequential Analysis (Optimized)');
    }

    /**
     * Phase 2.3: Analyze snapshots sequentially for patrol management (all 4 cameras)
     * @param {Array} snapshots - Array of snapshot objects with {cameraId, filename, fullPath, cameraName}
     * @param {string} patrolId - Patrol ID for progress tracking
     * @returns {Promise<Array>} Array of analysis results
     */
    async analyzeSnapshotsSequentially(snapshots, patrolId) {
        const results = [];

        console.log(`🚀 Starting Phase 2.3 sequential AI analysis for all cameras (${snapshots.length} snapshots)`);

        if (snapshots.length === 0) {
            console.warn('⚠️ No snapshots found for analysis');
            return [];
        }

        // Initialize progress tracking for this analysis session
        this.currentAnalysis = {
            patrolId: patrolId,
            totalSnapshots: snapshots.length,
            currentSnapshot: 0,
            currentCamera: 0,
            currentStep: 1,
            totalSteps: 3,
            status: 'Starting analysis...',
            startTime: Date.now(),
            elapsedTime: 0,
            completed: false,
            cameraTimings: {}
        };

        for (let i = 0; i < snapshots.length; i++) {
            const snapshot = snapshots[i];
            const cameraName = `${snapshot.cameraName} (Camera ${snapshot.cameraId})`;

            console.log(`📋 Processing ${i + 1}/${snapshots.length}: ${cameraName}`);

            // Update progress tracking for current camera
            this.currentAnalysis.currentSnapshot = i + 1;
            this.currentAnalysis.currentCamera = snapshot.cameraId;
            this.currentAnalysis.elapsedTime = Date.now() - this.currentAnalysis.startTime;
            this.currentAnalysis.cameraTimings[snapshot.cameraId] = { startTime: Date.now() };

            if (!snapshot.success) {
                // Handle failed snapshot - record camera timing even for failures
                this.currentAnalysis.cameraTimings[snapshot.cameraId].endTime = Date.now();
                this.currentAnalysis.cameraTimings[snapshot.cameraId].duration =
                    this.currentAnalysis.cameraTimings[snapshot.cameraId].endTime -
                    this.currentAnalysis.cameraTimings[snapshot.cameraId].startTime;

                results.push({
                    cameraId: snapshot.cameraId,
                    cameraName: snapshot.cameraName,
                    success: false,
                    error: 'Snapshot capture failed',
                    step: i + 1,
                    totalSteps: snapshots.length,
                    timestamp: new Date().toISOString()
                });
                console.warn(`⚠️ Skipping Camera ${snapshot.cameraId} due to failed snapshot capture`);
                continue;
            }

            // Create progress callback for this specific image analysis
            const progressCallback = (progress) => {
                this.currentAnalysis.currentStep = progress.step;
                this.currentAnalysis.status = progress.status;
                this.currentAnalysis.elapsedTime = Date.now() - this.currentAnalysis.startTime;
                if (progress.completed) {
                    this.currentAnalysis.completed = progress.completed;
                }
            };

            try {
                const result = await this.analyzeImage(snapshot.fullPath, cameraName, progressCallback);

                // Record camera timing
                this.currentAnalysis.cameraTimings[snapshot.cameraId].endTime = Date.now();
                this.currentAnalysis.cameraTimings[snapshot.cameraId].duration =
                    this.currentAnalysis.cameraTimings[snapshot.cameraId].endTime -
                    this.currentAnalysis.cameraTimings[snapshot.cameraId].startTime;

                results.push({
                    ...result,
                    cameraId: snapshot.cameraId,
                    cameraName: snapshot.cameraName,
                    filename: snapshot.filename,
                    step: i + 1,
                    totalSteps: snapshots.length
                });

                if (result.success) {
                    console.log(`✅ Camera ${snapshot.cameraId} analyzed successfully`);
                } else {
                    console.warn(`⚠️ Camera ${snapshot.cameraId} analysis failed: ${result.error}`);
                }

            } catch (analysisError) {
                // Handle individual camera analysis failure
                console.error(`❌ Camera ${snapshot.cameraId} analysis error:`, analysisError);

                // Record camera timing for failed analysis
                this.currentAnalysis.cameraTimings[snapshot.cameraId].endTime = Date.now();
                this.currentAnalysis.cameraTimings[snapshot.cameraId].duration =
                    this.currentAnalysis.cameraTimings[snapshot.cameraId].endTime -
                    this.currentAnalysis.cameraTimings[snapshot.cameraId].startTime;

                results.push({
                    success: false,
                    error: `Analysis failed: ${analysisError.message}`,
                    cameraId: snapshot.cameraId,
                    cameraName: snapshot.cameraName,
                    filename: snapshot.filename,
                    step: i + 1,
                    totalSteps: snapshots.length,
                    timestamp: new Date().toISOString()
                });
            }

            // Add delay between cameras for UI visibility
            if (i < snapshots.length - 1) {
                await new Promise(resolve => setTimeout(resolve, 1000));
            }
        }

        // Mark analysis session as completed
        this.currentAnalysis.completed = true;
        this.currentAnalysis.status = 'Analysis completed!';
        this.currentAnalysis.elapsedTime = Date.now() - this.currentAnalysis.startTime;

        console.log(`🎉 Phase 2.3 sequential AI analysis completed for all cameras (${results.length} results)`);
        return results;
    }

    /**
     * Get current analysis progress
     * @param {string} patrolId - Patrol ID to check progress for
     * @returns {Object|null} Progress information or null if no analysis running
     */
    getAnalysisProgress(patrolId) {
        if (!this.currentAnalysis || this.currentAnalysis.patrolId !== patrolId) {
            return null;
        }
        return {
            ...this.currentAnalysis,
            elapsedTime: Date.now() - this.currentAnalysis.startTime,
            currentCameraElapsed: this.currentAnalysis.currentCamera && this.currentAnalysis.cameraTimings[this.currentAnalysis.currentCamera]
                ? Date.now() - this.currentAnalysis.cameraTimings[this.currentAnalysis.currentCamera].startTime
                : 0
        };
    }

    /**
     * Compress image for faster AI processing
     * @param {string} imagePath - Original image path
     * @returns {Promise<Object>} Compressed image info {path, size, originalSize}
     */
    async compressImage(imagePath) {
        try {
            const originalStats = fs.statSync(imagePath);
            const originalSizeMB = originalStats.size / (1024 * 1024);
            
            console.log(`📏 Original image size: ${originalSizeMB.toFixed(2)}MB`);
            
            // Skip compression if image is already small
            if (originalSizeMB <= 2) {
                console.log('🔄 Image already optimized, skipping compression');
                return {
                    path: imagePath,
                    size: originalStats.size,
                    originalSize: originalStats.size,
                    compressed: false
                };
            }
            
            // Create compressed image path
            const parsedPath = path.parse(imagePath);
            const compressedPath = path.join(parsedPath.dir, `${parsedPath.name}.compressed${parsedPath.ext}`);
            
            // Compress image using sharp
            await sharp(imagePath)
                .resize(this.MAX_IMAGE_WIDTH, this.MAX_IMAGE_HEIGHT, {
                    fit: 'inside',
                    withoutEnlargement: true
                })
                .jpeg({
                    quality: this.JPEG_QUALITY,
                    progressive: true
                })
                .toFile(compressedPath);
            
            const compressedStats = fs.statSync(compressedPath);
            const compressedSizeMB = compressedStats.size / (1024 * 1024);
            const compressionRatio = ((originalStats.size - compressedStats.size) / originalStats.size * 100).toFixed(1);
            
            console.log(`�� Image compressed: ${originalSizeMB.toFixed(2)}MB → ${compressedSizeMB.toFixed(2)}MB (${compressionRatio}% reduction)`);
            
            return {
                path: compressedPath,
                size: compressedStats.size,
                originalSize: originalStats.size,
                compressed: true,
                compressionRatio
            };
            
        } catch (error) {
            console.warn(`⚠️ Image compression failed, using original: ${error.message}`);
            const originalStats = fs.statSync(imagePath);
            return {
                path: imagePath,
                size: originalStats.size,
                originalSize: originalStats.size,
                compressed: false,
                error: error.message
            };
        }
    }

    /**
     * TWO-STAGE ANALYSIS: Analyze image then generate checklist
     * Stage 1: Image analysis (security, maintenance, cleaning, safety)
     * Stage 2: Checklist generation based on analysis
     *
     * @param {string} imagePath - Path to the image file
     * @param {string} cameraName - Name of the camera for context
     * @param {Object} progressCallback - Optional callback for progress updates
     * @returns {Promise<Object>} Analysis result with JSON checklist
     */
    async analyzeImage(imagePath, cameraName, progressCallback = null) {
        let compressedImageInfo = null;

        // Initialize timing tracking
        const timings = {
            startTime: Date.now(),
            stage1Start: null,
            stage1End: null,
            stage2Start: null,
            stage2End: null,
            totalTime: null
        };

        try {
            console.log(`🔍 Starting TWO-STAGE AI analysis for ${cameraName}: ${imagePath}`);

            // Report progress: Step 1 - Image preparation
            if (progressCallback) {
                progressCallback({
                    step: 1,
                    totalSteps: 4,
                    status: 'Preparing image...',
                    elapsedTime: Date.now() - timings.startTime
                });
                await new Promise(resolve => setTimeout(resolve, 300));
            }

            // Check if image file exists
            if (!fs.existsSync(imagePath)) {
                throw new Error(`Image file not found: ${imagePath}`);
            }

            // Check file size and compress if needed
            const originalStats = fs.statSync(imagePath);
            const fileSizeMB = originalStats.size / (1024 * 1024);

            if (fileSizeMB > this.MAX_FILE_SIZE_MB) {
                throw new Error(`Image file too large: ${fileSizeMB.toFixed(2)}MB (max: ${this.MAX_FILE_SIZE_MB}MB)`);
            }

            // Compress image for faster processing
            compressedImageInfo = await this.compressImage(imagePath);

            // Read and convert compressed image to base64
            const imageBuffer = fs.readFileSync(compressedImageInfo.path);
            const base64Image = imageBuffer.toString('base64');

            console.log(`📸 Image prepared (${Math.round(base64Image.length / 1024)}KB base64)`);

            // ========== STAGE 1: SECURITY ANALYSIS ==========
            if (progressCallback) {
                progressCallback({
                    step: 2,
                    totalSteps: 4,
                    status: 'Analyzing security & safety...',
                    elapsedTime: Date.now() - timings.startTime
                });
            }

            timings.stage1Start = Date.now();
            const analysisText = await this.callAI(base64Image, this.SECURITY_ANALYSIS_PROMPT, 'Stage 1: Security Analysis');
            timings.stage1End = Date.now();

            console.log(`✅ Stage 1 complete: Analysis received (${analysisText.length} chars)`);

            // ========== STAGE 2: CHECKLIST GENERATION ==========
            if (progressCallback) {
                progressCallback({
                    step: 3,
                    totalSteps: 4,
                    status: 'Generating checklist...',
                    elapsedTime: Date.now() - timings.startTime
                });
            }

            timings.stage2Start = Date.now();
            const checklistPrompt = this.CHECKLIST_GENERATION_PROMPT.replace('{ANALYSIS_TEXT}', analysisText);
            const checklistResponse = await this.callAI(null, checklistPrompt, 'Stage 2: Checklist Generation');
            timings.stage2End = Date.now();

            // Parse checklist JSON
            let checklist = [];
            try {
                // Strip markdown code blocks if present
                let jsonContent = checklistResponse;
                const codeBlockMatch = jsonContent.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
                if (codeBlockMatch) {
                    jsonContent = codeBlockMatch[1];
                }

                checklist = JSON.parse(jsonContent.trim());
                console.log(`✅ Stage 2 complete: ${checklist.length} checklist items generated`);
            } catch (e) {
                console.warn(`⚠️ Could not parse checklist JSON for ${cameraName}:`, e.message);
                console.warn(`Raw response: ${checklistResponse.substring(0, 200)}...`);
                checklist = [];
            }

            // Report completion
            timings.totalTime = Date.now() - timings.startTime;

            if (progressCallback) {
                progressCallback({
                    step: 4,
                    totalSteps: 4,
                    status: 'Analysis complete!',
                    elapsedTime: timings.totalTime,
                    completed: true
                });
                await new Promise(resolve => setTimeout(resolve, 300));
            }

            return {
                success: true,
                camera: cameraName,
                analysis: analysisText.trim(),
                checklist: checklist,
                timestamp: new Date().toISOString(),
                modelUsed: this.AI_MODEL,
                timings: {
                    stage1Time: timings.stage1End - timings.stage1Start,
                    stage2Time: timings.stage2End - timings.stage2Start,
                    totalTime: timings.totalTime
                },
                performance: {
                    originalSize: compressedImageInfo.originalSize,
                    processedSize: compressedImageInfo.size,
                    compressed: compressedImageInfo.compressed,
                    compressionRatio: compressedImageInfo.compressionRatio
                }
            };

        } catch (error) {
            console.error(`❌ AI analysis failed for ${cameraName}:`, error.message);

            // Calculate partial timing if available
            const partialTimings = {
                totalTime: Date.now() - timings.startTime
            };
            if (timings.stage1End) {
                partialTimings.stage1Time = timings.stage1End - timings.stage1Start;
            }
            if (timings.stage2End) {
                partialTimings.stage2Time = timings.stage2End - timings.stage2Start;
            }

            return {
                success: false,
                camera: cameraName,
                error: error.message,
                timestamp: new Date().toISOString(),
                timings: partialTimings,
                performance: compressedImageInfo ? {
                    originalSize: compressedImageInfo.originalSize,
                    processedSize: compressedImageInfo.size,
                    compressed: compressedImageInfo.compressed
                } : null
            };
        } finally {
            // Clean up compressed file if created
            if (compressedImageInfo && compressedImageInfo.compressed && compressedImageInfo.path !== imagePath) {
                try {
                    fs.unlinkSync(compressedImageInfo.path);
                    console.log('🗑️ Cleaned up compressed image file');
                } catch (cleanupError) {
                    console.warn('⚠️ Failed to cleanup compressed image:', cleanupError.message);
                }
            }
        }
    }

    /**
     * Helper method to call AI API
     * @param {string|null} base64Image - Base64 encoded image (null for text-only)
     * @param {string} promptText - Text prompt
     * @param {string} stageName - Stage name for logging
     * @returns {Promise<string>} AI response text
     */
    async callAI(base64Image, promptText, stageName) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.REQUEST_TIMEOUT);

        try {
            console.log(`🌐 ${stageName}: Calling AI API...`);

            const apiUrl = `${this.API_URL}/chat/completions`;

            // Build message content
            const messageContent = [];
            messageContent.push({
                type: "text",
                text: promptText
            });

            // Add image if provided
            if (base64Image) {
                messageContent.push({
                    type: "image_url",
                    image_url: {
                        url: `data:image/jpeg;base64,${base64Image}`
                    }
                });
            }

            const aiResponse = await fetch(apiUrl, {
                method: 'POST',
                signal: controller.signal,
                headers: {
                    'Authorization': `Bearer ${this.API_KEY}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    model: this.AI_MODEL,
                    messages: [
                        {
                            role: 'user',
                            content: messageContent
                        }
                    ],
                    max_tokens: base64Image ? 1000 : 500, // Less tokens for checklist generation
                    temperature: 0.1
                })
            });

            clearTimeout(timeoutId);

            if (!aiResponse.ok) {
                const errorText = await aiResponse.text();
                throw new Error(`AI API Error (${stageName}): ${aiResponse.status} ${aiResponse.statusText}\nResponse: ${errorText}`);
            }

            const data = await aiResponse.json();

            if (data.choices && data.choices[0] && data.choices[0].message) {
                return data.choices[0].message.content;
            } else {
                throw new Error(`Invalid response format from AI service (${stageName})`);
            }

        } catch (error) {
            clearTimeout(timeoutId);
            if (error.name === 'AbortError') {
                throw new Error(`${stageName} timed out after ${this.REQUEST_TIMEOUT / 1000} seconds`);
            }
            throw error;
        }
    }

    /**
     * Phase 2.5: Analyze execution snapshot with checklist verification
     * This method analyzes a snapshot and determines which checklist items are satisfied
     *
     * @param {string} imagePath - Path to the image file
     * @param {string} cameraName - Name of the camera for context
     * @param {Array} checklist - Array of checklist items to verify {id, item, category, priority}
     * @returns {Promise<Object>} Analysis result with verified checklist item IDs
     */
    async analyzeExecutionSnapshot(imagePath, cameraName, checklist) {
        let compressedImageInfo = null;

        try {
            console.log(`🔍 Starting execution analysis with checklist verification for ${cameraName}`);
            console.log(`📋 Checklist items to verify: ${checklist.length}`);

            // Check if image file exists
            if (!fs.existsSync(imagePath)) {
                throw new Error(`Image file not found: ${imagePath}`);
            }

            // Compress image for faster processing
            compressedImageInfo = await this.compressImage(imagePath);

            // Read and convert compressed image to base64
            const imageBuffer = fs.readFileSync(compressedImageInfo.path);
            const base64Image = imageBuffer.toString('base64');

            console.log(`📸 Image prepared for execution analysis (${Math.round(base64Image.length / 1024)}KB base64)`);

            // Build checklist context for AI prompt with sequential IDs
            let checklistContext = '';
            const idMapping = {};  // Maps sequential ID (1,2,3...) → actual checklist item ID

            if (checklist && checklist.length > 0) {
                checklistContext = '\n\nCHECKLIST ITEMS TO VERIFY:\n';
                checklist.forEach((item, index) => {
                    const sequentialId = index + 1;  // 1, 2, 3, 4...
                    idMapping[sequentialId] = item.id;  // Store mapping for later
                    checklistContext += `[ID: ${sequentialId}] ${item.item} (Priority: ${item.priority})\n`;
                });
            } else {
                checklistContext = '\n\nNo specific checklist items to verify.';
            }

            console.log(`🗺️ Created ID mapping for ${Object.keys(idMapping).length} items:`, idMapping);

            // Execution analysis prompt with checklist verification
            const executionPrompt = `You are analyzing a security camera image for patrol execution verification.

CAMERA: ${cameraName}
${checklistContext}

TASK:
1. Provide a brief security analysis of what you see in the image (2-3 sentences)
2. For EACH checklist item above, determine if there is CLEAR VISUAL EVIDENCE in the image that the item is satisfied/verified

IMPORTANT VERIFICATION RULES:
- Only mark an item as verified if you can SEE clear evidence in the image
- If you cannot see the specific element mentioned (door, lock, equipment, etc.), do NOT verify it
- Be conservative - when in doubt, do NOT verify
- You must be able to explain what you see that satisfies the item

RESPONSE FORMAT (JSON):
{
  "analysis": "Brief 2-3 sentence security analysis of the image",
  "verifiedItems": [1, 3, 5],
  "reasoning": {
    "1": "Verified because I can see the main door is fully closed with deadbolt engaged",
    "3": "Verified because the hallway floor is clearly visible and free of obstructions",
    "5": "Verified because the equipment is mounted properly on the wall"
  }
}

NOTE: Use the sequential IDs (1, 2, 3, etc.) shown in the checklist above, NOT any other numbering system.

CRITICAL REQUIREMENT: The "verifiedItems" array MUST contain the EXACT SAME item IDs as the keys in the "reasoning" object.
- If you provide reasoning for item 1, item 1 MUST be in the verifiedItems array.
- If item 3 is in verifiedItems, there MUST be a "3" key in the reasoning object.
- These two fields MUST always be perfectly synchronized.

Respond ONLY with valid JSON.`;

            // Call AI API
            const aiResponse = await this.callAI(base64Image, executionPrompt, 'Execution Analysis with Checklist Verification');

            // Parse AI response
            let analysisData;
            try {
                // Log raw AI response for debugging
                console.log(`📋 Raw AI response for ${cameraName}:`, aiResponse.substring(0, 500));

                // Strip markdown code blocks if present
                let jsonContent = aiResponse;
                const codeBlockMatch = jsonContent.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
                if (codeBlockMatch) {
                    jsonContent = codeBlockMatch[1];
                }

                analysisData = JSON.parse(jsonContent.trim());

                // Log parsed structure for debugging
                console.log(`📊 Parsed analysis data:`, {
                    hasVerifiedItems: !!analysisData.verifiedItems,
                    verifiedItemsLength: analysisData.verifiedItems?.length || 0,
                    hasReasoning: !!analysisData.reasoning,
                    reasoningKeys: analysisData.reasoning ? Object.keys(analysisData.reasoning) : []
                });

                // CRITICAL FIX: If verifiedItems is empty but reasoning exists, extract from reasoning keys
                if ((!analysisData.verifiedItems || analysisData.verifiedItems.length === 0) && analysisData.reasoning) {
                    console.log(`⚠️ verifiedItems array is empty, extracting from reasoning keys`);
                    analysisData.verifiedItems = Object.keys(analysisData.reasoning).map(key => parseInt(key, 10));
                    console.log(`✅ Extracted ${analysisData.verifiedItems.length} items from reasoning:`, analysisData.verifiedItems);
                }

                console.log(`✅ Execution analysis parsed: ${analysisData.verifiedItems?.length || 0} items verified`);

                // Map sequential IDs from AI response back to actual checklist IDs
                if (analysisData.verifiedItems && analysisData.verifiedItems.length > 0) {
                    const originalIds = [...analysisData.verifiedItems];
                    analysisData.verifiedItems = analysisData.verifiedItems.map(seqId => {
                        const actualId = idMapping[seqId];
                        if (!actualId) {
                            console.warn(`⚠️ Sequential ID ${seqId} not found in mapping`);
                            return seqId;
                        }
                        return actualId;
                    });
                    console.log(`📍 Mapped AI sequential IDs ${JSON.stringify(originalIds)} → actual IDs ${JSON.stringify(analysisData.verifiedItems)}`);
                }

                // Also map reasoning keys to actual IDs
                if (analysisData.reasoning) {
                    const mappedReasoning = {};
                    Object.entries(analysisData.reasoning).forEach(([seqId, reason]) => {
                        const actualId = idMapping[parseInt(seqId, 10)];
                        if (actualId) {
                            mappedReasoning[actualId] = reason;
                        } else {
                            console.warn(`⚠️ Reasoning key ${seqId} not found in mapping`);
                        }
                    });
                    analysisData.reasoning = mappedReasoning;
                    console.log(`📍 Mapped ${Object.keys(mappedReasoning).length} reasoning keys to actual checklist IDs`);
                }
            } catch (e) {
                console.warn(`⚠️ Could not parse execution analysis JSON for ${cameraName}:`, e.message);
                console.warn(`Raw response: ${aiResponse.substring(0, 300)}...`);

                // Fallback: extract any analysis text and assume no items verified
                analysisData = {
                    analysis: aiResponse.substring(0, 500),
                    verifiedItems: [],
                    reasoning: {}
                };
            }

            // Final validation: Ensure all mapped IDs exist in the actual checklist
            const validChecklist = checklist.map(item => item.id);
            const validVerifiedItems = (analysisData.verifiedItems || []).filter(id => validChecklist.includes(id));

            if (validVerifiedItems.length !== (analysisData.verifiedItems || []).length) {
                const invalidIds = (analysisData.verifiedItems || []).filter(id => !validChecklist.includes(id));
                console.warn(`⚠️ Some mapped IDs not found in checklist (invalid: ${JSON.stringify(invalidIds)}), filtered to valid IDs`);
            }

            console.log(`✅ Final verification: ${validVerifiedItems.length}/${checklist.length} checklist items verified`);

            return {
                success: true,
                camera: cameraName,
                analysis: analysisData.analysis || 'No analysis provided',
                verifiedItems: validVerifiedItems,
                reasoning: analysisData.reasoning || {},
                timestamp: new Date().toISOString(),
                modelUsed: this.AI_MODEL,
                checklistTotal: checklist.length,
                verifiedCount: validVerifiedItems.length,
                performance: {
                    originalSize: compressedImageInfo.originalSize,
                    processedSize: compressedImageInfo.size,
                    compressed: compressedImageInfo.compressed,
                    compressionRatio: compressedImageInfo.compressionRatio
                }
            };

        } catch (error) {
            console.error(`❌ Execution analysis failed for ${cameraName}:`, error.message);

            return {
                success: false,
                camera: cameraName,
                error: error.message,
                verifiedItems: [],
                timestamp: new Date().toISOString(),
                performance: compressedImageInfo ? {
                    originalSize: compressedImageInfo.originalSize,
                    processedSize: compressedImageInfo.size,
                    compressed: compressedImageInfo.compressed
                } : null
            };
        } finally {
            // Clean up compressed file if created
            if (compressedImageInfo && compressedImageInfo.compressed && compressedImageInfo.path !== imagePath) {
                try {
                    fs.unlinkSync(compressedImageInfo.path);
                    console.log('🗑️ Cleaned up compressed image file');
                } catch (cleanupError) {
                    console.warn('⚠️ Failed to cleanup compressed image:', cleanupError.message);
                }
            }
        }
    }

    /**
     * Get camera location name
     * @param {number} cameraId - Camera ID (1-4)
     * @returns {string} Camera location name
     */
    getCameraLocation(cameraId) {
        const locations = {
            1: 'Main Entrance',
            2: 'Parking Lot',
            3: 'Back Exit',
            4: 'Office Area'
        };
        return locations[cameraId] || `Camera ${cameraId}`;
    }
}

// Create singleton instance
const aiService = new AIService();

module.exports = aiService;