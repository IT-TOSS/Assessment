/**
 * OCR Client Library
 * 
 * Client-side utilities for interacting with the OCR API
 */

import { WebSocketClient } from './websocketClient';

/**
 * Extract text from a PDF or image file using OCR with WebSocket support and HTTP fallback
 * 
 * @param {File} file - The PDF or image file to extract text from
 * @param {Object} options - Options for OCR extraction
 * @param {Function} options.onProgress - Progress callback
 * @param {Function} options.onError - Error callback
 * @param {Function} options.onSuccess - Success callback
 * @param {string} options.wsUrl - WebSocket URL (default: from env or ws://192.168.1.5:5003/ws/ocr)
 * @param {string} options.httpUrl - HTTP URL (default: /api/ocr/student-answer)
 * @param {boolean} options.useWebSocket - Whether to use WebSocket (default: false for HTTP fallback)
 * @returns {Promise<Object>} OCR response with raw text (preserving original format)
 * @throws {Error} if OCR fails
 */
export async function extractTextFromPDF(file, options = {}) {
  const {
    onProgress,
    onError,
    onSuccess,
    wsUrl = (typeof window !== 'undefined' ? (process.env.NEXT_PUBLIC_API_BASE_URL?.replace('http', 'ws') || 'ws://192.168.1.5:5003') : 'ws://192.168.1.5:5003') + '/ws/ocr',
    httpUrl = '/api/ocr/student-answer',
    useWebSocket = true, // Use WebSocket for async processing (with HTTP fallback)
  } = options;

  return new Promise(async (resolve, reject) => {
    // Try WebSocket first if enabled
    if (useWebSocket && typeof WebSocket !== 'undefined') {
      let wsClient = null;
      let wsTimeout = null;
      let wsConnected = false;
      let wsResolved = false;
      
      const cleanup = () => {
        if (wsTimeout) clearTimeout(wsTimeout);
        if (wsClient) wsClient.disconnect();
      };
      
      const fallbackToHTTP = () => {
        if (wsResolved) return;
        cleanup();
        console.log("🔄 OCR WebSocket failed, falling back to HTTP...");
        if (onProgress) onProgress({ status: 'fallback', message: 'Using HTTP instead...' });
        extractTextFromPDFWithHTTP(file, { onProgress, onError, onSuccess, httpUrl })
          .then((result) => {
            if (!wsResolved) {
              wsResolved = true;
              resolve(result);
            }
          })
          .catch((error) => {
            if (!wsResolved) {
              wsResolved = true;
              reject(error);
            }
          });
      };
      
      try {
        // Convert file to base64 for WebSocket transmission
        const fileBase64 = await fileToBase64(file);
        
        wsClient = new WebSocketClient(wsUrl, {
          maxReconnectAttempts: 0, // Don't auto-reconnect, fallback instead
        });
        
        // Quick connection timeout (5 seconds)
        wsTimeout = setTimeout(() => {
          if (!wsConnected) {
            console.log("⏱️ OCR WebSocket connection timeout, falling back to HTTP");
            fallbackToHTTP();
          }
        }, 5000);
        
        wsClient.onOpen(() => {
          wsConnected = true;
          if (wsTimeout) clearTimeout(wsTimeout);
          console.log("✅ OCR WebSocket connected, sending file...");
          if (onProgress) onProgress({ status: 'connected', message: 'WebSocket connected' });
          
          try {
            // Send OCR request with file data
            wsClient.send(JSON.stringify({
              type: 'ocr',
              file_name: file.name,
              file_type: file.type,
              file_data: fileBase64,
            }));
            if (onProgress) onProgress({ status: 'processing', message: 'Processing OCR...' });
            
            // Set timeout for response (3 hours for large PDFs)
            wsTimeout = setTimeout(() => {
              if (!wsResolved) {
                console.log("⏱️ OCR WebSocket response timeout, falling back to HTTP");
                fallbackToHTTP();
              }
            }, 10800000); // 3 hours = 10800000ms (180 minutes)
          } catch (sendError) {
            console.error("❌ Error sending OCR WebSocket message:", sendError);
            fallbackToHTTP();
          }
        });

        wsClient.onMessage((data) => {
          if (wsResolved) return;
          
          console.log("📥 OCR WebSocket response:", data);
          
          // Handle different message types
          if (data.type === 'progress' || data.status === 'processing' || data.status === 'connected') {
            if (onProgress) onProgress(data);
          } else if (data.type === 'error' || data.error) {
            const error = new Error(data.message || data.error || 'OCR WebSocket error');
            if (onError) onError(error);
            cleanup();
            if (!wsResolved) {
              wsResolved = true;
              fallbackToHTTP();
            }
          } else if (data.type === 'success' || data.status === 'success' || data.raw_text) {
            // Success response
            cleanup();
            if (!wsResolved) {
              wsResolved = true;
              const result = {
                status: 'success',
                source: data.source || 'ocr-websocket',
                raw_text: data.raw_text || data.text || '',
              };
              if (onSuccess) onSuccess(result);
              resolve(result);
            }
          }
        });

        wsClient.onError((error) => {
          console.error("❌ OCR WebSocket error:", error);
          if (onError) onError(error);
          if (!wsResolved) {
            fallbackToHTTP();
          }
        });

        wsClient.onClose(() => {
          console.log("🔌 OCR WebSocket closed");
          if (!wsResolved && !wsConnected) {
            fallbackToHTTP();
          }
        });

        wsClient.connect();
      } catch (wsError) {
        console.error("❌ OCR WebSocket setup error:", wsError);
        fallbackToHTTP();
      }
    } else {
      // Use HTTP directly
      extractTextFromPDFWithHTTP(file, { onProgress, onError, onSuccess, httpUrl })
        .then(resolve)
        .catch(reject);
    }
  });
}

/**
 * Extract text from PDF using HTTP (fallback method)
 */
async function extractTextFromPDFWithHTTP(file, options = {}) {
  const { onProgress, onError, onSuccess, httpUrl } = options;

  try {
    if (onProgress) onProgress({ status: 'uploading', message: 'Uploading file...' });

    const formData = new FormData();
    formData.append("file", file);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      controller.abort();
    }, 10800000); // 3 hours timeout for large PDFs (180 minutes)

    try {
      const response = await fetch(httpUrl, {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });
      
      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ message: `HTTP ${response.status}` }));
        throw new Error(errorData.message || "OCR extraction failed");
      }

      if (onProgress) onProgress({ status: 'success', message: 'OCR completed' });
      
      const result = await response.json();
      
      if (onSuccess) onSuccess(result);
      return result;
    } catch (fetchError) {
      clearTimeout(timeoutId);
      if (fetchError.name === 'AbortError') {
        throw new Error('OCR request timeout - The server took too long to respond. Please try again.');
      }
      throw fetchError;
    }
  } catch (error) {
    if (onError) onError(error);
    throw error;
  }
}

/**
 * Convert File to Base64 string
 */
function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const base64String = reader.result.split(',')[1]; // Remove data:type;base64, prefix
      resolve(base64String);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
