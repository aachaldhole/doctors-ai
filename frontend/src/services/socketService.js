import io from 'socket.io-client';
import { SOCKET_EVENTS, ERROR_MESSAGES, SUCCESS_MESSAGES } from '../utils/constants';

class SocketService {
  constructor() {
    this.socket = null;
    this.isConnected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 1000; // Start with 1 second
    this.eventListeners = new Map();
    this.messageQueue = [];
    this.connectionPromise = null;
    
    // 🔧 FIX: Create persistent session ID that survives reconnections
    this.persistentSessionId = this.generatePersistentSessionId();
  }

  /**
   * Generate persistent session ID that survives WebSocket reconnections
   */
  generatePersistentSessionId() {
    // Check if we already have a session ID in localStorage
    let sessionId = localStorage.getItem('pulseai_session_id');
    
    if (!sessionId) {
      // Generate new UUID-like session ID
      sessionId = 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
      localStorage.setItem('pulseai_session_id', sessionId);
      console.log('🆔 Generated new persistent session ID:', sessionId);
    } else {
      console.log('🔄 Using existing session ID:', sessionId);
    }
    
    return sessionId;
  }

  /**
   * Clear current session and generate new one (for starting fresh conversation)
   */
  clearSession() {
    localStorage.removeItem('pulseai_session_id');
    this.persistentSessionId = this.generatePersistentSessionId();
    console.log('🗑️ Session cleared, new session ID:', this.persistentSessionId);
  }

  /**
   * Initialize socket connection
   */
  connect(serverUrl = null) {
    if (this.connectionPromise) {
      return this.connectionPromise;
    }

    this.connectionPromise = new Promise((resolve, reject) => {
      try {
        const url = serverUrl || process.env.REACT_APP_BACKEND_URL || 'http://localhost:5000';
        
        this.socket = io(url, {
          transports: ['websocket', 'polling'],
          timeout: 20000,
          forceNew: true,
          reconnection: true,
          reconnectionAttempts: this.maxReconnectAttempts,
          reconnectionDelay: this.reconnectDelay,
          upgrade: true
        });

        this.setupEventHandlers(resolve, reject);
      } catch (error) {
        reject(error);
      }
    });

    return this.connectionPromise;
  }

  /**
   * Setup socket event handlers
   */
  setupEventHandlers(resolve, reject) {
    // Connection events
    this.socket.on('connect', () => {
      console.log('Connected to medical assistant server');
      this.isConnected = true;
      this.reconnectAttempts = 0;
      this.reconnectDelay = 1000;
      
      // Process queued messages
      this.processMessageQueue();
      
      // Join conversation
      this.joinConversation();
      
      resolve(this.socket);
    });

    this.socket.on('disconnect', (reason) => {
      console.log('Disconnected from server:', reason);
      this.isConnected = false;
      this.triggerEvent('connectionStatus', { connected: false, reason });
    });

    this.socket.on('connect_error', (error) => {
      console.error('Connection error:', error);
      this.isConnected = false;
      this.reconnectAttempts++;
      
      if (this.reconnectAttempts >= this.maxReconnectAttempts) {
        this.triggerEvent('connectionFailed', { 
          error: ERROR_MESSAGES.CONNECTION_FAILED,
          attempts: this.reconnectAttempts
        });
        reject(error);
      } else {
        // Exponential backoff
        this.reconnectDelay = Math.min(this.reconnectDelay * 2, 10000);
      }
    });

    this.socket.on('reconnect', (attemptNumber) => {
      console.log('Reconnected to server after', attemptNumber, 'attempts');
      this.isConnected = true;
      this.triggerEvent('connectionStatus', { connected: true, reconnected: true });
    });

    // Medical assistant specific events
    this.socket.on(SOCKET_EVENTS.AI_MESSAGE, (data) => {
      this.triggerEvent('aiMessage', data);
    });

    this.socket.on(SOCKET_EVENTS.CONVERSATION_STATE, (data) => {
      this.triggerEvent('conversationState', data);
    });

    this.socket.on(SOCKET_EVENTS.URGENCY_UPDATE, (data) => {
      this.triggerEvent('urgencyUpdate', data);
    });

    this.socket.on(SOCKET_EVENTS.AI_TYPING, (isTyping) => {
      this.triggerEvent('aiTyping', { isTyping });
    });

    this.socket.on(SOCKET_EVENTS.VOICE_TRANSCRIPT, (data) => {
      this.triggerEvent('voiceTranscript', data);
    });

    this.socket.on(SOCKET_EVENTS.ERROR, (error) => {
      this.triggerEvent('error', { 
        message: error.message || ERROR_MESSAGES.GENERIC_ERROR,
        code: error.code
      });
    });

    this.socket.on(SOCKET_EVENTS.SESSION_TIMEOUT, () => {
      this.triggerEvent('sessionTimeout', { 
        message: ERROR_MESSAGES.SESSION_EXPIRED 
      });
    });

    this.socket.on(SOCKET_EVENTS.CONVERSATION_COMPLETED, (data) => {
      this.triggerEvent('conversationCompleted', data);
    });

    // Heartbeat
    this.socket.on(SOCKET_EVENTS.PONG, () => {
      // Connection is alive
    });

    // Start heartbeat
    this.startHeartbeat();
  }

  /**
   * Join conversation session
   */
  joinConversation(patientInfo = {}) {
    if (!this.isConnected || !this.socket) {
      console.warn('Cannot join conversation: not connected');
      return;
    }

    const sessionData = {
      sessionId: this.persistentSessionId, // 🔧 FIX: Use persistent session ID instead of socket.id
      patientInfo: {
        ...patientInfo,
        timestamp: new Date().toISOString(),
        userAgent: navigator.userAgent,
        language: navigator.language,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        socketId: this.socket.id // Keep socket ID for connection tracking
      }
    };

    this.socket.emit(SOCKET_EVENTS.JOIN_CONVERSATION, sessionData);
  }

  /**
   * Send message to AI assistant
   */
  async sendMessage(message, messageType = 'text') {
    return new Promise((resolve, reject) => {
      if (!this.isConnected || !this.socket) {
        // Queue message for later
        this.messageQueue.push({ message, messageType, resolve, reject });
        console.warn('Message queued: not connected');
        return;
      }

      const messageData = {
        message,
        messageType,
        timestamp: new Date().toISOString(),
        sessionId: this.persistentSessionId // 🔧 FIX: Use persistent session ID, not socket.id
      };

      // Send with acknowledgment
      this.socket.emit(SOCKET_EVENTS.SEND_MESSAGE, messageData, (response) => {
        if (response?.error) {
          reject(new Error(response.error));
        } else {
          resolve(response);
        }
      });

      // Fallback timeout
      setTimeout(() => {
        reject(new Error('Message send timeout'));
      }, 10000);
    });
  }

  /**
   * Send voice input data
   */
  sendVoiceInput(audioData, duration) {
    if (!this.isConnected || !this.socket) {
      console.warn('Cannot send voice input: not connected');
      return;
    }

    this.socket.emit(SOCKET_EVENTS.VOICE_INPUT, {
      audioData,
      duration,
      timestamp: new Date().toISOString(),
      sessionId: this.persistentSessionId // 🔧 FIX: Use persistent session ID
    });
  }

  /**
   * Update severity rating
   */
  updateSeverity(symptomId, severity) {
    if (!this.isConnected || !this.socket) {
      console.warn('Cannot update severity: not connected');
      return;
    }

    this.socket.emit(SOCKET_EVENTS.UPDATE_SEVERITY, {
      symptomId,
      severity,
      timestamp: new Date().toISOString(),
      sessionId: this.persistentSessionId // 🔧 FIX: Use persistent session ID
    });
  }

  /**
   * Process queued messages
   */
  processMessageQueue() {
    while (this.messageQueue.length > 0) {
      const { message, messageType, resolve, reject } = this.messageQueue.shift();
      this.sendMessage(message, messageType)
        .then(resolve)
        .catch(reject);
    }
  }

  /**
   * Start heartbeat to maintain connection
   */
  startHeartbeat() {
    setInterval(() => {
      if (this.isConnected && this.socket) {
        this.socket.emit(SOCKET_EVENTS.PING);
      }
    }, 30000); // Ping every 30 seconds
  }

  /**
   * Add event listener
   */
  on(event, callback) {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, []);
    }
    this.eventListeners.get(event).push(callback);
  }

  /**
   * Remove event listener
   */
  off(event, callback) {
    if (this.eventListeners.has(event)) {
      const listeners = this.eventListeners.get(event);
      const index = listeners.indexOf(callback);
      if (index > -1) {
        listeners.splice(index, 1);
      }
    }
  }

  /**
   * Trigger event to all listeners
   */
  triggerEvent(event, data) {
    if (this.eventListeners.has(event)) {
      this.eventListeners.get(event).forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error('Error in event callback:', error);
        }
      });
    }
  }

  /**
   * Get connection status
   */
  getConnectionStatus() {
    return {
      isConnected: this.isConnected,
      socketId: this.socket?.id || null,
      reconnectAttempts: this.reconnectAttempts,
      readyState: this.socket?.connected ? 'OPEN' : 'CLOSED'
    };
  }

  /**
   * Disconnect from server
   */
  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.isConnected = false;
    this.connectionPromise = null;
    this.eventListeners.clear();
    this.messageQueue = [];
  }

  /**
   * Clear current conversation
   */
  clearConversation() {
    if (!this.isConnected || !this.socket) {
      console.warn('Cannot clear conversation: not connected');
      return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
      this.socket.emit(SOCKET_EVENTS.CLEAR_CONVERSATION, {
        sessionId: this.persistentSessionId // 🔧 FIX: Use persistent session ID
      });

      // Listen for confirmation
      const onCleared = (response) => {
        this.socket.off(SOCKET_EVENTS.CONVERSATION_CLEARED, onCleared);
        if (response.success) {
          resolve(response);
        } else {
          reject(new Error(response.error || 'Failed to clear conversation'));
        }
      };

      this.socket.on(SOCKET_EVENTS.CONVERSATION_CLEARED, onCleared);

      // Timeout after 5 seconds
      setTimeout(() => {
        this.socket.off(SOCKET_EVENTS.CONVERSATION_CLEARED, onCleared);
        reject(new Error('Clear conversation timeout'));
      }, 5000);
    });
  }

  /**
   * Reconnect to server
   */
  reconnect() {
    if (this.socket) {
      this.socket.connect();
    } else {
      this.connect();
    }
  }

  /**
   * Get socket instance (for direct access if needed)
   */
  getSocket() {
    return this.socket;
  }
}

// Create singleton instance
const socketService = new SocketService();

export default socketService;
