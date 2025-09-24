const fs = require('fs');

/**
 * AI Service for Phase 2.3: Sequential AI Image Analysis
 * Uses the working method from ai-test.html for sequential image analysis
 */
class AIService {
    constructor() {
        // Use exact configuration from working ai-test.html
        // Use exact configuration from working chat.html
        this.API_URL = 'https://gpt.alvamitra.com/api';
        this.API_KEY = 'sk-d88c28a392384b459d1144c0eec32be2';
        this.AI_MODEL = 'gemma3:latest';
        // Security-focused prompt for patrol analysis
        this.SECURITY_ANALYSIS_PROMPT = 'Analyze this security camera image for potential security concerns, suspicious activities, or safety issues. Provide a brief security assessment.';

        console.log('🤖 AI Service initialized for Phase 2.3 Sequential Analysis');
    }

    /**
     * Phase 2.3: Analyze snapshots sequentially for patrol management (testing with Camera 1 only)
     * @param {Array} snapshots - Array of snapshot objects with {cameraId, filename, fullPath, cameraName}
     * @returns {Promise<Array>} Array of analysis results
     */
    async analyzeSnapshotsSequentially(snapshots) {
        const results = [];

        // For testing Phase 2.3, filter to Camera 1 only
        const camera1Snapshots = snapshots.filter(snapshot => snapshot.cameraId === 1);

        console.log(`🚀 Starting Phase 2.3 sequential AI analysis for Camera 1 only (${camera1Snapshots.length} of ${snapshots.length} snapshots)`);

        if (camera1Snapshots.length === 0) {
            console.warn('⚠️ No Camera 1 snapshots found for testing');
            return [];
        }

        for (let i = 0; i < camera1Snapshots.length; i++) {
            const snapshot = camera1Snapshots[i];
            const cameraName = `${snapshot.cameraName} (Camera ${snapshot.cameraId})`;

            console.log(`📋 Processing ${i + 1}/${camera1Snapshots.length}: ${cameraName}`);

            if (!snapshot.success) {
                // Handle failed snapshot
                results.push({
                    cameraId: snapshot.cameraId,
                    cameraName: snapshot.cameraName,
                    success: false,
                    error: 'Snapshot capture failed',
                    step: i + 1,
                    totalSteps: camera1Snapshots.length,
                    timestamp: new Date().toISOString()
                });
                continue;
            }

            const result = await this.analyzeImage(snapshot.fullPath, cameraName);
            results.push({
                ...result,
                cameraId: snapshot.cameraId,
                cameraName: snapshot.cameraName,
                filename: snapshot.filename,
                step: i + 1,
                totalSteps: camera1Snapshots.length
            });

            // No delay - process as fast as possible like chat.html
        }

        console.log(`🎉 Phase 2.3 sequential AI analysis completed for Channel 1 (${results.length} results)`);
        return results;
    }

    /**
     * Analyze a single image with AI and generate JSON checklist (Phase 2.3)
     * @param {string} imagePath - Path to the image file
     * @param {string} cameraName - Name of the camera for context
     * @returns {Promise<Object>} Analysis result with JSON checklist
     */
    async analyzeImage(imagePath, cameraName) {
        try {
            console.log(`🔍 Starting AI checklist generation for ${cameraName}: ${imagePath}`);

            // Check if image file exists
            if (!fs.existsSync(imagePath)) {
                throw new Error(`Image file not found: ${imagePath}`);
            }

            // Read and convert image to base64
            const imageBuffer = fs.readFileSync(imagePath);
            const base64Image = imageBuffer.toString('base64');

            console.log(`📸 Image loaded and converted to base64 (${Math.round(base64Image.length / 1024)}KB)`);

            // No timeout - let it run as fast as chat.html

            // Send request using EXACT same method as chat.html
            const aiResponse = await fetch(`${this.AI_URL}/chat/completions`, {
                method: 'POST',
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
                    ]
                })
            });


            const data = await aiResponse.json();

            if (data.choices && data.choices[0] && data.choices[0].message) {
                const analysisText = data.choices[0].message.content;
                console.log(`🤖 Raw AI response for ${cameraName}:`, analysisText);

                console.log(`✅ AI image analysis completed for ${cameraName}`);

                return {
                    success: true,
                    camera: cameraName,
                    analysis: analysisText.trim(),
                    timestamp: new Date().toISOString(),
                    modelUsed: this.AI_MODEL
                };
            } else {
                throw new Error('Invalid response format from AI service');
            }

        } catch (error) {
            let errorMessage = error.message;
            if (error.name === 'AbortError') {
                errorMessage = 'AI checklist generation timed out after 5 minutes. The model might be loading or processing slowly.';
            }

            console.error(`❌ AI checklist generation failed for ${cameraName}:`, errorMessage);

            return {
                success: false,
                camera: cameraName,
                error: errorMessage,
                timestamp: new Date().toISOString()
            };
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