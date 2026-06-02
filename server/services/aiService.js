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
        this.API_URL = process.env.AI_URL || 'https://gpt.alvamitra.com/api';
        this.API_KEY = process.env.API_KEY || 'sk-d88c28a392384b459d1144c0eec32be2';
        this.ANALYSIS_MODEL = process.env.CHECKLIST_GENERATION_MODEL || 'gemma3:27b-cloud';
        this.EXECUTION_MODEL = process.env.PATROL_EXECUTION_MODEL || 'gemma3:27b';
        this.VISION_MODEL = process.env.VISION_MODEL || this.EXECUTION_MODEL;

        // Performance configuration
        this.REQUEST_TIMEOUT = 120000; // 2 minutes timeout
        this.MAX_IMAGE_WIDTH = 1920;   // Max width for compression
        this.MAX_IMAGE_HEIGHT = 1080;  // Max height for compression
        this.JPEG_QUALITY = 80;        // Compression quality
        this.MAX_FILE_SIZE_MB = 10;    // Maximum file size before compression

        // STAGE 1: Security analysis prompt (returns plain text)
        this.SECURITY_ANALYSIS_PROMPT = `Analisis gambar kamera keamanan ini dan berikan penilaian mendetail yang mencakup:

1. **Masalah Keamanan**: Aktivitas mencurigakan, akses tidak sah, atau kerentanan keamanan
2. **Perawatan Fasilitas**: Kondisi peralatan, masalah infrastruktur, keausan
3. **Kebersihan & Kerapian**: Kebersihan, kekacauan, organisasi, higienitas
4. **Masalah Keselamatan**: Bahaya kebakaran, hambatan, aksesibilitas pintu darurat, bahaya tersandung
5. **Kepatuhan**: Visibilitas peralatan keselamatan, rambu yang tepat, pencahayaan darurat

Berikan analisis komprehensif dalam format teks biasa menggunakan Bahasa Indonesia.`;

        // STAGE 2: Checklist generation prompt (returns JSON array)
        this.CHECKLIST_GENERATION_PROMPT = `Berdasarkan analisis keamanan yang diberikan di bawah ini, buatlah daftar periksa verifikasi praktis untuk petugas keamanan yang akan diperiksa secara fisik saat patroli.

ANALISIS KEAMANAN:
{ANALYSIS_TEXT}

Buatlah JSON array berisi 3-7 item daftar periksa yang SPESIFIK, DAPAT DIAMATI, dan DAPAT DILAKUKAN yang dapat diverifikasi secara fisik oleh petugas patroli dengan melihat lokasi ini.

PANDUAN PENTING:
✓ Item BAIK bersifat spesifik dan dapat diamati:
  - "Pastikan pintu masuk utama tertutup rapat dan kunci terpasang"
  - "Periksa tabung pemadam kebakaran terpasang di dinding dan indikator tekanan di zona hijau"
  - "Cek tanda pintu darurat menyala dan terlihat jelas"
  - "Pastikan lantai koridor bebas dari hambatan dan kotoran"

✗ Item BURUK bersifat samar dan umum:
  - "Periksa keamanan" (terlalu samar)
  - "Pantau area" (tidak dapat dilakukan)
  - "Pastikan keselamatan" (tidak spesifik)

Setiap item HARUS:
- Merujuk pada elemen fisik spesifik yang terlihat dalam gambar yang dianalisis
- Menggunakan kata kerja tindakan: "Pastikan", "Periksa", "Konfirmasi", "Verifikasi", "Inspeksi"
- Dapat diselesaikan dalam 30 detik dengan melihat lokasi
- Memiliki kriteria lulus/gagal yang jelas
- Ditulis dalam Bahasa Indonesia

Respons HANYA dengan JSON array dalam format ini:
[
  {"id": 1, "item": "Pastikan pintu masuk utama tertutup rapat dengan kunci ganda terpasang", "category": "access_control", "priority": "high"},
  {"id": 2, "item": "Periksa tabung pemadam kebakaran terpasang, terlihat, dan indikator tekanan menunjukkan hijau", "category": "fire_safety", "priority": "high"},
  {"id": 3, "item": "Pastikan koridor bebas dari hambatan, kotoran, dan bahaya tersandung", "category": "safety_hazards", "priority": "medium"}
]

Kategori yang tersedia: access_control, fire_safety, emergency_exits, safety_hazards, security_equipment, lighting, housekeeping, maintenance
Prioritas yang tersedia: high, medium, low`;

        // Progress tracking for current analysis session
        this.currentAnalysis = null;

        console.log(`🤖 AI Service initialized — Vision: ${this.VISION_MODEL} | Analysis: ${this.ANALYSIS_MODEL} | Execution: ${this.EXECUTION_MODEL}`);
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
            const analysisText = await this.callAI(base64Image, this.SECURITY_ANALYSIS_PROMPT, 'Stage 1: Security Analysis', this.VISION_MODEL);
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
            const checklistResponse = await this.callAI(null, checklistPrompt, 'Stage 2: Checklist Generation', this.ANALYSIS_MODEL);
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
                modelUsed: this.ANALYSIS_MODEL,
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
    async callAI(base64Image, promptText, stageName, model = this.ANALYSIS_MODEL) {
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
                    model: model,
                    messages: [
                        {
                            role: 'user',
                            content: messageContent
                        }
                    ],
                    max_tokens: base64Image ? 4000 : 2000, // Reasoning model needs extra tokens for chain-of-thought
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
            const executionPrompt = `Anda menganalisis gambar kamera keamanan untuk verifikasi eksekusi patroli.

KAMERA: ${cameraName}
${checklistContext}

TUGAS:
1. Berikan analisis keamanan singkat tentang apa yang Anda lihat dalam gambar (2-3 kalimat) dalam Bahasa Indonesia
2. Untuk SETIAP item daftar periksa di atas, tentukan apakah ada BUKTI VISUAL YANG JELAS dalam gambar bahwa item tersebut terpenuhi/terverifikasi

ATURAN VERIFIKASI PENTING:
- Tandai item sebagai terverifikasi HANYA jika Anda dapat MELIHAT bukti nyata dalam gambar
- Jika Anda tidak dapat melihat elemen spesifik yang disebutkan (pintu, kunci, peralatan, dll.), JANGAN verifikasi
- Bersikap konservatif - jika ragu, JANGAN verifikasi
- Anda harus dapat menjelaskan apa yang Anda lihat yang memenuhi item tersebut
- Semua teks "reasoning" harus dalam Bahasa Indonesia

FORMAT RESPONS (JSON):
{
  "analysis": "Analisis keamanan singkat 2-3 kalimat tentang gambar dalam Bahasa Indonesia",
  "verifiedItems": [1, 3, 5],
  "reasoning": {
    "1": "Terverifikasi karena terlihat pintu utama tertutup rapat dengan kunci terpasang",
    "3": "Terverifikasi karena lantai koridor terlihat jelas dan bebas dari hambatan",
    "5": "Terverifikasi karena peralatan terpasang dengan benar di dinding"
  }
}

CATATAN: Gunakan ID sekuensial (1, 2, 3, dst.) yang ditampilkan dalam daftar periksa di atas, BUKAN sistem penomoran lainnya.

PERSYARATAN KRITIS: Array "verifiedItems" HARUS berisi ID item yang SAMA PERSIS dengan kunci dalam objek "reasoning".
- Jika Anda memberikan reasoning untuk item 1, item 1 HARUS ada dalam array verifiedItems.
- Jika item 3 ada di verifiedItems, HARUS ada kunci "3" dalam objek reasoning.
- Kedua field ini HARUS selalu tersinkronisasi dengan sempurna.

Respons HANYA dengan JSON yang valid.`;

            // Call AI API
            const aiResponse = await this.callAI(base64Image, executionPrompt, 'Execution Analysis with Checklist Verification', this.EXECUTION_MODEL);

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
                modelUsed: this.EXECUTION_MODEL,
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