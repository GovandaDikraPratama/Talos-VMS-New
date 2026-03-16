/**
 * API Client Utility
 * Provides reusable fetch wrapper functions for API calls
 */

class APIClient {
  /**
   * Make a GET request
   * @param {string} url - API endpoint
   * @returns {Promise<Object>}
   */
  static async get(url) {
    try {
      console.log(`🌐 API GET: ${url}`);

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      });

      console.log(`📡 Response status: ${response.status} ${response.statusText}`);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      console.log(`✅ Response data:`, data);

      return data;
    } catch (error) {
      console.error(`❌ GET ${url} failed:`, error);
      console.error('Error details:', {
        name: error.name,
        message: error.message,
        stack: error.stack
      });
      throw error;
    }
  }

  /**
   * Make a POST request
   * @param {string} url - API endpoint
   * @param {Object} data - Request body
   * @returns {Promise<Object>}
   */
  static async post(url, data = {}) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
      });

      return await response.json();
    } catch (error) {
      console.error(`POST ${url} failed:`, error);
      throw error;
    }
  }

  /**
   * Make a PUT request
   * @param {string} url - API endpoint
   * @param {Object} data - Request body
   * @returns {Promise<Object>}
   */
  static async put(url, data = {}) {
    try {
      const response = await fetch(url, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
      });

      return await response.json();
    } catch (error) {
      console.error(`PUT ${url} failed:`, error);
      throw error;
    }
  }

  /**
   * Make a DELETE request
   * @param {string} url - API endpoint
   * @returns {Promise<Object>}
   */
  static async delete(url) {
    try {
      const response = await fetch(url, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json'
        }
      });

      return await response.json();
    } catch (error) {
      console.error(`DELETE ${url} failed:`, error);
      throw error;
    }
  }

  /**
   * Upload file with progress tracking
   * @param {string} url - API endpoint
   * @param {FormData} formData - Form data with file
   * @param {Function} onProgress - Progress callback (percentage)
   * @returns {Promise<Object>}
   */
  static async uploadFile(url, formData, onProgress = null) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();

      // Track upload progress
      if (onProgress) {
        xhr.upload.addEventListener('progress', (e) => {
          if (e.lengthComputable) {
            const percentage = (e.loaded / e.total) * 100;
            onProgress(percentage);
          }
        });
      }

      // Handle response
      xhr.addEventListener('load', () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            resolve(JSON.parse(xhr.responseText));
          } catch (error) {
            reject(new Error('Invalid JSON response'));
          }
        } else {
          reject(new Error(`HTTP ${xhr.status}: ${xhr.statusText}`));
        }
      });

      // Handle errors
      xhr.addEventListener('error', () => {
        reject(new Error('Network error'));
      });

      // Send request
      xhr.open('POST', url);
      xhr.send(formData);
    });
  }

  /**
   * EventSource for SSE streams
   * @param {string} url - SSE endpoint
   * @param {Object} handlers - Event handlers { onMessage, onError, onClose }
   * @returns {EventSource}
   */
  static createEventSource(url, handlers = {}) {
    const eventSource = new EventSource(url);

    if (handlers.onMessage) {
      eventSource.addEventListener('message', handlers.onMessage);
    }

    if (handlers.onError) {
      eventSource.addEventListener('error', handlers.onError);
    }

    // Auto-close on error
    eventSource.addEventListener('error', () => {
      if (handlers.onClose) {
        handlers.onClose();
      }
    });

    // Named event listeners for SSE progress streams
    const namedEvents = [
      'execution_init', 'point_start', 'snapshot_captured',
      'ai_analyzing', 'point_complete', 'point_failed',
      'execution_complete', 'stream_end', 'error'
    ];
    namedEvents.forEach(name => {
      if (handlers[name]) {
        eventSource.addEventListener(name, e => handlers[name](JSON.parse(e.data)));
      }
    });

    return eventSource;
  }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = APIClient;
}

// Create global alias for browser usage
const api = APIClient;
