import { useState, useEffect, useCallback, useRef } from 'react';
import socketService from '../services/socketService';
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from '../utils/constants';

/**
 * Custom hook for managing socket connection and communication
 */
export const useSocket = () => {
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionError, setConnectionError] = useState(null);
  const [lastActivity, setLastActivity] = useState(null);
  const reconnectTimeoutRef = useRef(null);

  // Initialize connection on mount
  useEffect(() => {
    let mounted = true;

    const initializeConnection = async () => {
      if (!mounted) return;
      
      setIsConnecting(true);
      setConnectionError(null);

      try {
        await socketService.connect();
        if (mounted) {
          setIsConnected(true);
          setIsConnecting(false);
          setLastActivity(new Date());
        }
      } catch (error) {
        if (mounted) {
          setConnectionError(error.message || ERROR_MESSAGES.CONNECTION_FAILED);
          setIsConnecting(false);
        }
      }
    };

    initializeConnection();

    return () => {
      mounted = false;
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, []);

  // Setup event listeners
  useEffect(() => {
    const handleConnectionStatus = ({ connected, reason, reconnected }) => {
      setIsConnected(connected);
      setIsConnecting(false);
      
      if (connected) {
        setConnectionError(null);
        setLastActivity(new Date());
        
        if (reconnected) {
          console.log(SUCCESS_MESSAGES.CONVERSATION_STARTED);
        }
      } else {
        console.warn('Connection lost:', reason);
      }
    };

    const handleConnectionFailed = ({ error, attempts }) => {
      setConnectionError(error);
      setIsConnecting(false);
      setIsConnected(false);
      console.error(`Connection failed after ${attempts} attempts`);
    };

    const handleError = ({ message, code }) => {
      setConnectionError(message);
      console.error('Socket error:', message, code);
    };

    const handleSessionTimeout = ({ message }) => {
      setConnectionError(message);
      setIsConnected(false);
      // Auto-reconnect after session timeout
      scheduleReconnect();
    };

    // Register event listeners
    socketService.on('connectionStatus', handleConnectionStatus);
    socketService.on('connectionFailed', handleConnectionFailed);
    socketService.on('error', handleError);
    socketService.on('sessionTimeout', handleSessionTimeout);

    return () => {
      socketService.off('connectionStatus', handleConnectionStatus);
      socketService.off('connectionFailed', handleConnectionFailed);
      socketService.off('error', handleError);
      socketService.off('sessionTimeout', handleSessionTimeout);
    };
  }, []);

  // Schedule reconnection attempt
  const scheduleReconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }

    reconnectTimeoutRef.current = setTimeout(() => {
      if (!isConnected) {
        setIsConnecting(true);
        setConnectionError(null);
        socketService.reconnect();
      }
    }, 5000); // Retry after 5 seconds
  }, [isConnected]);

  // Send message with error handling
  const sendMessage = useCallback(async (message, messageType = 'text') => {
    if (!isConnected) {
      throw new Error(ERROR_MESSAGES.CONNECTION_FAILED);
    }

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      throw new Error('Message cannot be empty');
    }

    try {
      setLastActivity(new Date());
      const response = await socketService.sendMessage(message.trim(), messageType);
      return response;
    } catch (error) {
      console.error('Failed to send message:', error);
      throw new Error(error.message || ERROR_MESSAGES.MESSAGE_SEND_FAILED);
    }
  }, [isConnected]);

  // Send voice input
  const sendVoiceInput = useCallback((audioData, duration) => {
    if (!isConnected) {
      console.warn('Cannot send voice input: not connected');
      return false;
    }

    try {
      socketService.sendVoiceInput(audioData, duration);
      setLastActivity(new Date());
      return true;
    } catch (error) {
      console.error('Failed to send voice input:', error);
      return false;
    }
  }, [isConnected]);

  // Update severity rating
  const updateSeverity = useCallback((symptomId, severity) => {
    if (!isConnected) {
      console.warn('Cannot update severity: not connected');
      return false;
    }

    try {
      socketService.updateSeverity(symptomId, severity);
      setLastActivity(new Date());
      return true;
    } catch (error) {
      console.error('Failed to update severity:', error);
      return false;
    }
  }, [isConnected]);

  // Manual reconnect
  const reconnect = useCallback(() => {
    setIsConnecting(true);
    setConnectionError(null);
    socketService.reconnect();
  }, []);

  // Disconnect
  const disconnect = useCallback(() => {
    socketService.disconnect();
    setIsConnected(false);
    setIsConnecting(false);
    setConnectionError(null);
    
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }
  }, []);

  // Get connection info
  const getConnectionInfo = useCallback(() => {
    return {
      ...socketService.getConnectionStatus(),
      lastActivity,
      hasError: !!connectionError
    };
  }, [lastActivity, connectionError]);

  return {
    // Connection state
    isConnected,
    isConnecting,
    connectionError,
    lastActivity,
    
    // Actions
    sendMessage,
    sendVoiceInput,
    updateSeverity,
    reconnect,
    disconnect,
    
    // Utilities
    getConnectionInfo,
    socket: socketService.getSocket()
  };
};
