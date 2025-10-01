/**
 * Simple AI Analysis Handler
 * Displays camera results one by one sequentially
 */

const AIAnalysis = {
    async analyze(patrolId) {
        console.log('Starting analysis for patrol:', patrolId);

        // Reset all cameras to waiting
        for (let i = 1; i <= 4; i++) {
            this.setStatus(i, 'WAITING...', 'waiting');
            this.setPlaceholder(i, '⏳ Waiting...');
        }

        try {
            // Call backend
            const response = await fetch(`/api/patrols/${patrolId}/analyze-snapshots`, {
                method: 'POST'
            });

            const data = await response.json();
            console.log('Got response:', data);

            if (!data.success) {
                alert('Analysis failed: ' + data.error);
                return;
            }

            // Display each camera one by one
            for (const result of data.results) {
                await this.showCamera(result);
            }

            // Done
            document.getElementById('snapshot-modal-title').textContent = '✅ Analysis Complete';
            this.showDoneButton();

        } catch (error) {
            console.error('Error:', error);
            alert('Analysis failed: ' + error.message);
        }
    },

    async showCamera(result) {
        const id = result.cameraId;

        // Show "Analyzing..."
        this.setStatus(id, 'ANALYZING...', 'processing');
        this.setPlaceholder(id, '🔄 Analyzing...');
        await this.wait(800);

        // Show result
        if (result.success && result.analysis) {
            this.setStatus(id, 'COMPLETE ✓', 'success');
            this.setPlaceholder(id, `
                <div style="padding: 15px; background: #f8f9fa; border: 1px solid #e9ecef; border-radius: 8px;">
                    <strong>Analysis:</strong><br>
                    ${result.analysis}
                </div>
            `);
            // Show image
            const img = document.getElementById(`camera-image-${id}`);
            if (img) img.classList.remove('hidden');
        } else {
            this.setStatus(id, 'FAILED ✗', 'error');
            this.setPlaceholder(id, `
                <div style="padding: 15px; background: #f8d7da; border: 1px solid #f5c6cb; border-radius: 8px; color: #dc3545;">
                    ${result.error || 'Analysis failed'}
                </div>
            `);
        }

        await this.wait(600);
    },

    setStatus(cameraId, text, className) {
        const el = document.getElementById(`camera-status-${cameraId}`);
        if (el) {
            el.textContent = text;
            el.className = `camera-status ${className}`;
        }
    },

    setPlaceholder(cameraId, html) {
        const el = document.getElementById(`camera-placeholder-${cameraId}`);
        if (el) {
            el.innerHTML = html;
            el.classList.remove('hidden');
        }
    },

    showDoneButton() {
        const container = document.getElementById('snapshot-buttons');
        if (container) {
            container.classList.remove('hidden');
            container.innerHTML = `
                <div class="form-actions">
                    <button type="button" onclick="PatrolManagement.closeSnapshotModal()" class="patrol-btn primary">
                        ✓ Done
                    </button>
                </div>
            `;
        }
    },

    wait(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
};

window.AIAnalysis = AIAnalysis;
