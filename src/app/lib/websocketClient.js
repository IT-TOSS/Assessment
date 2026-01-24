/**
 * WebSocket Client for Real-time Communication with Flask Backend
 */

export class WebSocketClient {
  constructor(url, options = {}) {
    this.url = url;
    this.ws = null;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = options.maxReconnectAttempts || 5;
    this.reconnectDelay = options.reconnectDelay || 3000;
    this.onMessageCallbacks = [];
    this.onErrorCallbacks = [];
    this.onOpenCallbacks = [];
    this.onCloseCallbacks = [];
    this.isConnecting = false;
    this.isConnected = false;
  }

  connect() {
    if (this.isConnecting || this.isConnected) {
      console.log("⚠️ WebSocket already connecting or connected");
      return;
    }

    this.isConnecting = true;
    console.log(`🔄 Connecting to WebSocket: ${this.url}`);

    try {
      // Convert HTTP URL to WebSocket URL
      const wsUrl = this.url.replace(/^http/, 'ws');
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = (event) => {
        console.log("✅ WebSocket connected");
        this.isConnecting = false;
        this.isConnected = true;
        this.reconnectAttempts = 0;
        this.onOpenCallbacks.forEach(callback => callback(event));
      };

      this.ws.onmessage = (event) => {
        try {
          let data;
          if (typeof event.data === 'string') {
            data = JSON.parse(event.data);
          } else {
            data = event.data;
          }
          console.log("📥 WebSocket message received:", data);
          this.onMessageCallbacks.forEach(callback => callback(data));
        } catch (error) {
          console.error("❌ Error parsing WebSocket message:", error);
          // Try to handle as plain text or raw data
          this.onMessageCallbacks.forEach(callback => {
            try {
              callback({ type: 'message', data: event.data });
            } catch (cbError) {
              console.error("❌ Error in callback:", cbError);
            }
          });
        }
      };

      this.ws.onerror = (error) => {
        console.error("❌ WebSocket error:", error);
        this.isConnecting = false;
        this.onErrorCallbacks.forEach(callback => callback(error));
      };

      this.ws.onclose = (event) => {
        console.log("🔌 WebSocket closed:", event.code, event.reason);
        this.isConnecting = false;
        this.isConnected = false;
        this.onCloseCallbacks.forEach(callback => callback(event));
        
        // Attempt to reconnect if not a normal closure
        if (event.code !== 1000 && this.reconnectAttempts < this.maxReconnectAttempts) {
          this.reconnectAttempts++;
          console.log(`🔄 Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);
          setTimeout(() => this.connect(), this.reconnectDelay);
        }
      };
    } catch (error) {
      console.error("❌ Error creating WebSocket:", error);
      this.isConnecting = false;
      this.onErrorCallbacks.forEach(callback => callback(error));
    }
  }

  send(data) {
    if (!this.isConnected || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
      console.error("❌ WebSocket not connected. Cannot send message.");
      throw new Error("WebSocket not connected");
    }

    const message = typeof data === 'string' ? data : JSON.stringify(data);
    console.log("📤 Sending WebSocket message:", message.substring(0, 100));
    this.ws.send(message);
  }

  onMessage(callback) {
    this.onMessageCallbacks.push(callback);
  }

  onError(callback) {
    this.onErrorCallbacks.push(callback);
  }

  onOpen(callback) {
    this.onOpenCallbacks.push(callback);
  }

  onClose(callback) {
    this.onCloseCallbacks.push(callback);
  }

  removeCallback(callback) {
    this.onMessageCallbacks = this.onMessageCallbacks.filter(cb => cb !== callback);
    this.onErrorCallbacks = this.onErrorCallbacks.filter(cb => cb !== callback);
    this.onOpenCallbacks = this.onOpenCallbacks.filter(cb => cb !== callback);
    this.onCloseCallbacks = this.onCloseCallbacks.filter(cb => cb !== callback);
  }

  disconnect() {
    if (this.ws) {
      this.ws.close(1000, "Client disconnect");
      this.ws = null;
    }
    this.isConnected = false;
    this.isConnecting = false;
  }

  getReadyState() {
    if (!this.ws) return WebSocket.CONNECTING;
    return this.ws.readyState;
  }
}

/**
 * Extract answers using WebSocket with fallback to HTTP
 */
export async function extractAnswersWithWebSocket(text, options = {}) {
  const {
    onProgress,
    onError,
    onSuccess,
    wsUrl = (typeof window !== 'undefined' ? (process.env.NEXT_PUBLIC_API_BASE_URL?.replace('http', 'ws') || 'ws://192.168.1.5:5003') : 'ws://192.168.1.5:5003') + '/ws/extract-answers',
    httpUrl = (typeof window !== 'undefined' ? (process.env.NEXT_PUBLIC_API_BASE_URL || 'http://192.168.1.5:5003') : (process.env.API_BASE_URL || 'http://192.168.1.5:5003')) + '/api/extract-answers',
    useWebSocket = true,
  } = options;

  return new Promise(async (resolve, reject) => {
    // Try WebSocket first if enabled, but with quick timeout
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
        console.log("🔄 Falling back to HTTP...");
        if (onProgress) onProgress({ status: 'fallback', message: 'Using HTTP instead...' });
        extractAnswersWithHTTP(text, { onProgress, onError, onSuccess, httpUrl })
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
        wsClient = new WebSocketClient(wsUrl, {
          maxReconnectAttempts: 0, // Don't auto-reconnect, fallback instead
        });
        
        // Quick connection timeout (5 seconds)
        wsTimeout = setTimeout(() => {
          if (!wsConnected) {
            console.log("⏱️ WebSocket connection timeout, falling back to HTTP");
            fallbackToHTTP();
          }
        }, 5000);
        
        wsClient.onOpen(() => {
          wsConnected = true;
          if (wsTimeout) clearTimeout(wsTimeout);
          console.log("✅ WebSocket connected, sending text...");
          if (onProgress) onProgress({ status: 'connected', message: 'WebSocket connected' });
          
          try {
            // Send extraction request
            wsClient.send(JSON.stringify({ text }));
            if (onProgress) onProgress({ status: 'processing', message: 'Processing text...' });
            
            // Set timeout for response (3 hours for large texts)
            wsTimeout = setTimeout(() => {
              if (!wsResolved) {
                console.log("⏱️ WebSocket response timeout, falling back to HTTP");
                fallbackToHTTP();
              }
            }, 10800000); // 3 hours = 10800000ms (180 minutes)
          } catch (sendError) {
            console.error("❌ Error sending WebSocket message:", sendError);
            fallbackToHTTP();
          }
        });

        wsClient.onMessage((data) => {
          if (wsResolved) return;
          
          console.log("📥 WebSocket response:", data);
          
          // Handle different message types
          if (data.type === 'progress' || data.status === 'processing' || data.status === 'connected') {
            if (onProgress) onProgress(data);
          } else if (data.type === 'error' || data.error) {
            const error = new Error(data.message || data.error || 'WebSocket error');
            if (onError) onError(error);
            cleanup();
            if (!wsResolved) {
              wsResolved = true;
              // Fallback to HTTP on error
              fallbackToHTTP();
            }
          } else if (data.type === 'result' || data.answers || (Array.isArray(data) && data.length > 0)) {
            // Success response - normalize format
            const result = data.type === 'result' ? data : { answers: data.answers || data };
            cleanup();
            if (!wsResolved) {
              wsResolved = true;
              if (onSuccess) onSuccess(result);
              resolve(result);
            }
          } else if (typeof data === 'object' && data !== null) {
            // Check if it looks like a result object (has Q keys or answers)
            const keys = Object.keys(data);
            if (keys.some(k => k.startsWith('Q')) || keys.includes('answers')) {
              const result = { answers: data.answers || data };
              cleanup();
              if (!wsResolved) {
                wsResolved = true;
                if (onSuccess) onSuccess(result);
                resolve(result);
              }
            }
          }
        });

        wsClient.onError((error) => {
          console.error("❌ WebSocket error:", error);
          if (!wsConnected && !wsResolved) {
            // Connection error, fallback immediately
            fallbackToHTTP();
          }
        });

        wsClient.onClose((event) => {
          if (event.code !== 1000 && !wsResolved) {
            console.log("🔌 WebSocket closed unexpectedly");
            fallbackToHTTP();
          }
        });

        // Connect WebSocket
        wsClient.connect();
        
      } catch (error) {
        console.error("❌ WebSocket setup error:", error);
        cleanup();
        fallbackToHTTP();
      }
    } else {
      // Use HTTP directly
      extractAnswersWithHTTP(text, { onProgress, onError, onSuccess, httpUrl })
        .then(resolve)
        .catch(reject);
    }
  });
}

/**
 * Extract answers using HTTP (fallback method)
 */
async function extractAnswersWithHTTP(text, options = {}) {
  const { onProgress, onError, onSuccess, httpUrl } = options;

  try {
    if (onProgress) onProgress({ status: 'connecting', message: 'Connecting to API...' });
    
    // Use AbortController for better timeout control
    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      controller.abort();
    }, 10800000); // 3 hours timeout for large texts (180 minutes)
    
    try {
      const response = await fetch(httpUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ text }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (onProgress) onProgress({ status: 'processing', message: 'Processing response...' });

      if (!response.ok) {
        const errorText = await response.text();
        const error = new Error(`API returned ${response.status}: ${errorText}`);
        if (onError) onError(error);
        throw error;
      }

      const data = await response.json();
      if (onSuccess) onSuccess(data);
      return data;
    } catch (fetchError) {
      clearTimeout(timeoutId);
      
      if (fetchError.name === 'AbortError') {
        const error = new Error('Request timeout - The server took too long to respond. Please try again.');
        if (onError) onError(error);
        throw error;
      }
      throw fetchError;
    }
  } catch (error) {
    if (onError) onError(error);
    throw error;
  }
}
