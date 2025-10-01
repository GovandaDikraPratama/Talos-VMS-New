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

        // Security-focused prompt for patrol analysis with checklist generation
        this.SECURITY_ANALYSIS_PROMPT = `Analyze this security camera image for potential security concerns, suspicious activities, or safety issues.

Respond in JSON format with:
{
  "analysis": "Your security analysis text here",
  "checklist": [
    {"id": 1, "item": "Ensure door is closed and locked", "category": "access_control", "priority": "high"},
    {"id": 2, "item": "Verify fire extinguisher is visible", "category": "fire_safety", "priority": "medium"}
  ]
}

For the checklist, identify 2-5 physical security elements visible in this image that should be verified:
- Doors/gates (verify closed, locked, proper position)
- Fire safety equipment (extinguishers, alarms, exit signs)
- Emergency exits (verify clear, unobstructed)
- Safety hazards (obstructions, trip hazards)
- Security equipment (cameras, locks, barriers)
- Lighting (adequate illumination)
- Access control (unauthorized access, proper positioning)`;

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
     * Analyze a single image with AI and generate JSON checklist (Phase 2.3 - Optimized)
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
            uploadStart: Date.now(),
            uploadEnd: null,
            llmRequestStart: null,
            llmResponseEnd: null,
            totalTime: null
        };

        try {
            console.log(`🔍 Starting optimized AI analysis for ${cameraName}: ${imagePath}`);

            // Report progress: Step 1 - Image preparation
            if (progressCallback) {
                progressCallback({
                    step: 1,
                    totalSteps: 3,
                    status: 'Preparing image for upload...',
                    elapsedTime: Date.now() - timings.startTime
                });
                // Add delay for UI visibility
                await new Promise(resolve => setTimeout(resolve, 500));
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

            console.log(`📸 Image prepared for AI analysis (${Math.round(base64Image.length / 1024)}KB base64)`);

            // Mark upload completion
            timings.uploadEnd = Date.now();

            // Report progress: Step 2 - Sending to LLM
            if (progressCallback) {
                progressCallback({
                    step: 2,
                    totalSteps: 3,
                    status: 'Waiting for LLM response...',
                    elapsedTime: Date.now() - timings.startTime
                });
            }

            // Set up timeout control like ai-test.html
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), this.REQUEST_TIMEOUT);

            timings.llmRequestStart = Date.now();

            try {
                // Debug API URL
                console.log(`🌐 API URL: ${this.API_URL}`);
                const apiUrl = `${this.API_URL}/chat/completions`;
                console.log(`🌐 Full API URL: ${apiUrl}`);
                
                // Send request using optimized method matching chat.html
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
                                content: [
                                    {
                                        type: "text",
                                        text: this.SECURITY_ANALYSIS_PROMPT
                                    },
                                    {
                                        type: "image_url",
                                        image_url: {
                                            url: `data:image/jpeg;base64,${base64Image}`
                                        }
                                    }
                                ]
                            }
                        ],
                        max_tokens: 1000,
                        temperature: 0.1
                    })
                });

                clearTimeout(timeoutId);
                timings.llmResponseEnd = Date.now();

                // Report progress: Step 3 - Processing response
                if (progressCallback) {
                    progressCallback({
                        step: 3,
                        totalSteps: 3,
                        status: 'Processing AI response...',
                        elapsedTime: Date.now() - timings.startTime
                    });
                }

                if (!aiResponse.ok) {
                    const errorText = await aiResponse.text();
                    throw new Error(`AI API Error: ${aiResponse.status} ${aiResponse.statusText}\nResponse: ${errorText}`);
                }

                const data = await aiResponse.json();

                if (data.choices && data.choices[0] && data.choices[0].message) {
                    let responseContent = data.choices[0].message.content;

                    // Try to parse as JSON, fallback to plain text
                    let analysisText = '';
                    let checklist = [];

                    try {
                        // Strip markdown code blocks if present (```json ... ``` or ``` ... ```)
                        let jsonContent = responseContent;

                        // Remove ```json ... ``` or ``` ... ```
                        const codeBlockMatch = jsonContent.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
                        if (codeBlockMatch) {
                            jsonContent = codeBlockMatch[1];
                        }

                        const parsed = JSON.parse(jsonContent.trim());
                        analysisText = parsed.analysis || responseContent;
                        checklist = parsed.checklist || [];
                    } catch (e) {
                        // If not valid JSON, treat entire response as analysis text
                        analysisText = responseContent;
                        checklist = [];
                        console.warn(`⚠️ Could not parse JSON response for ${cameraName}:`, e.message);
                    }

                    console.log(`🤖 AI analysis completed for ${cameraName} with ${checklist.length} checklist items`);

                    // Calculate final timings
                    timings.totalTime = Date.now() - timings.startTime;

                    // Report completion
                    if (progressCallback) {
                        progressCallback({
                            step: 3,
                            totalSteps: 3,
                            status: 'Analysis complete!',
                            elapsedTime: timings.totalTime,
                            completed: true
                        });
                        // Add delay for UI visibility before moving to next camera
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
                            uploadTime: timings.uploadEnd - timings.uploadStart,
                            llmResponseTime: timings.llmResponseEnd - timings.llmRequestStart,
                            totalTime: timings.totalTime
                        },
                        performance: {
                            originalSize: compressedImageInfo.originalSize,
                            processedSize: compressedImageInfo.size,
                            compressed: compressedImageInfo.compressed,
                            compressionRatio: compressedImageInfo.compressionRatio
                        }
                    };
                } else {
                    throw new Error('Invalid response format from AI service');
                }

            } catch (fetchError) {
                clearTimeout(timeoutId);
                throw fetchError;
            }

        } catch (error) {
            let errorMessage = error.message;
            if (error.name === 'AbortError') {
                errorMessage = `AI analysis timed out after ${this.REQUEST_TIMEOUT / 1000} seconds. The model might be loading or processing slowly.`;
            }

            console.error(`❌ AI analysis failed for ${cameraName}:`, errorMessage);

            // Calculate partial timing if available
            const partialTimings = {};
            if (timings.uploadEnd) {
                partialTimings.uploadTime = timings.uploadEnd - timings.uploadStart;
            }
            if (timings.llmResponseEnd) {
                partialTimings.llmResponseTime = timings.llmResponseEnd - timings.llmRequestStart;
            }
            partialTimings.totalTime = Date.now() - timings.startTime;

            return {
                success: false,
                camera: cameraName,
                error: errorMessage,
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