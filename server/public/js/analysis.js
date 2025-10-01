// Simple AI Analysis Display
// Shows cameras analyzing sequentially one by one

(function() {
    // Get patrol ID from URL
    const params = new URLSearchParams(window.location.search);
    const patrolId = params.get('patrol');

    if (!patrolId) {
        alert('No patrol ID provided');
        return;
    }

    // Start analysis on page load
    window.addEventListener('DOMContentLoaded', () => {
        startAnalysis(patrolId);
    });

    async function startAnalysis(patrolId) {
        console.log('Starting SSE analysis for patrol:', patrolId);

        try {
            // Open SSE connection
            const response = await fetch(`/api/patrols/${patrolId}/analyze-snapshots`, {
                method: 'POST',
                headers: {
                    'Accept': 'text/event-stream'
                }
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            // Read SSE stream
            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';

            while (true) {
                const { done, value } = await reader.read();

                if (done) {
                    console.log('SSE stream ended');
                    break;
                }

                // Decode chunk
                buffer += decoder.decode(value, { stream: true });

                // Split by \n\n to get complete messages
                const lines = buffer.split('\n\n');
                buffer = lines.pop(); // Keep incomplete message in buffer

                for (const line of lines) {
                    if (line.startsWith('data: ')) {
                        const jsonData = line.substring(6); // Remove 'data: ' prefix

                        try {
                            const data = JSON.parse(jsonData);

                            if (data.completed) {
                                // Analysis complete
                                console.log('Analysis completed:', data.summary);
                                document.getElementById('analysis-status').textContent = '✅ All cameras analyzed successfully!';
                                document.getElementById('analysis-status').style.background = '#d1e7dd';
                                document.getElementById('analysis-status').style.color = '#0f5132';
                                document.getElementById('close-btn').style.display = 'block';
                            } else {
                                // Camera result received
                                console.log(`Camera ${data.cameraId} result received`);
                                await displayCamera(data);
                            }
                        } catch (parseError) {
                            console.warn('Failed to parse SSE data:', jsonData, parseError);
                        }
                    }
                }
            }

        } catch (error) {
            console.error('Analysis error:', error);
            document.getElementById('analysis-status').textContent = '❌ Error: ' + error.message;
            document.getElementById('analysis-status').style.background = '#f8d7da';
            document.getElementById('analysis-status').style.color = '#842029';
        }
    }

    async function displayCamera(result) {
        const id = result.cameraId;

        // Update status text
        document.getElementById('analysis-status').textContent = `Analyzing Camera ${id}...`;

        // Show result immediately (no fake delays)
        if (result.success && result.analysis) {
            // Success
            setStatus(id, 'COMPLETE ✓', 'complete');
            document.getElementById(`result-${id}`).innerHTML = result.analysis;

            // Show image if available
            const img = document.getElementById(`img-${id}`);
            if (img && result.url) {
                img.src = result.url;
                img.style.display = 'block';
            }
        } else {
            // Failed
            setStatus(id, 'FAILED ✗', 'failed');
            document.getElementById(`result-${id}`).innerHTML = result.error || 'Analysis failed';
        }
    }

    function setStatus(cameraId, text, className) {
        const el = document.getElementById(`status-${cameraId}`);
        el.textContent = text;
        el.className = `status ${className}`;
    }

    function wait(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
})();
