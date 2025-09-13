import { useState, useEffect, useCallback, useRef } from 'react';
import socketService from '../services/socketService';
import { 
  CONVERSATION_PHASES, 
  MESSAGE_CATEGORIES, 
  PROGRESS_WEIGHTS,
  ANIMATION,
  STORAGE_KEYS 
} from '../utils/constants';
import { getUrgencyLevel, formatMessageTime } from '../utils/formatters';

/**
 * Custom hook for managing conversation state and flow
 */
export const useConversation = () => {
  // Core conversation state
  const [messages, setMessages] = useState([]);
  const [conversationState, setConversationState] = useState({
    phase: CONVERSATION_PHASES.GREETING,
    progress: 0,
    urgencyScore: 0,
    patientData: {},
    collectedSymptoms: [],
    riskFactors: [],
    isCompleted: false
  });
  
  // UI state
  const [isTyping, setIsTyping] = useState(false);
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [estimatedTimeRemaining, setEstimatedTimeRemaining] = useState(null);
  
  // Refs for managing state
  const messagesRef = useRef([]);
  const lastMessageIdRef = useRef(0);

  // Initialize conversation from localStorage if available
  useEffect(() => {
    const savedConversation = localStorage.getItem(STORAGE_KEYS.CONVERSATION_HISTORY);
    if (savedConversation) {
      try {
        const parsed = JSON.parse(savedConversation);
        if (parsed.messages) {
          setMessages(parsed.messages);
          messagesRef.current = parsed.messages;
          lastMessageIdRef.current = Math.max(0, ...parsed.messages.map(m => m.id));
        }
        if (parsed.state) {
          setConversationState(prev => ({ ...prev, ...parsed.state }));
        }
      } catch (error) {
        console.warn('Failed to restore conversation from localStorage:', error);
      }
    }
  }, []);

  // Save conversation to localStorage
  const saveConversation = useCallback(() => {
    try {
      const conversationData = {
        messages: messagesRef.current,
        state: conversationState,
        timestamp: new Date().toISOString()
      };
      localStorage.setItem(STORAGE_KEYS.CONVERSATION_HISTORY, JSON.stringify(conversationData));
    } catch (error) {
      console.warn('Failed to save conversation to localStorage:', error);
    }
  }, [conversationState]);

  // Setup socket event listeners
  useEffect(() => {
    const handleAiMessage = (data) => {
      const newMessage = {
        id: ++lastMessageIdRef.current,
        type: 'ai',
        content: data.message,
        timestamp: new Date(data.timestamp || Date.now()),
        category: data.category || 'general',
        metadata: data.metadata || {}
      };

      setMessages(prev => {
        const updated = [...prev, newMessage];
        messagesRef.current = updated;
        return updated;
      });

      setIsTyping(false);
      setCurrentQuestion(data.nextQuestion || null);
    };

    const handleConversationState = (data) => {
      setConversationState(prev => {
        const updated = {
          ...prev,
          phase: data.state || prev.phase,
          progress: data.progress || calculateProgress(data.state),
          urgencyScore: data.urgencyScore || prev.urgencyScore,
          patientData: { ...prev.patientData, ...data.patientData },
          collectedSymptoms: data.collectedSymptoms || prev.collectedSymptoms,
          isCompleted: data.state === CONVERSATION_PHASES.COMPLETED
        };
        return updated;
      });

      setEstimatedTimeRemaining(data.estimatedTimeRemaining || null);
    };

    const handleUrgencyUpdate = (data) => {
      setConversationState(prev => ({
        ...prev,
        urgencyScore: data.urgencyScore || data.score || prev.urgencyScore,
        riskFactors: data.riskFactors || prev.riskFactors
      }));
    };

    const handleAiTyping = ({ isTyping: typing }) => {
      setIsTyping(typing);
    };

    const handleConversationCompleted = (data) => {
      setConversationState(prev => ({
        ...prev,
        isCompleted: true,
        completionData: data
      }));

      // Add completion message
      const completionMessage = {
        id: ++lastMessageIdRef.current,
        type: 'system',
        content: 'Assessment completed! The doctor has been notified and will contact you soon.',
        timestamp: new Date(),
        category: 'summary',
        metadata: { isCompletion: true, ...data }
      };

      setMessages(prev => {
        const updated = [...prev, completionMessage];
        messagesRef.current = updated;
        return updated;
      });
    };

    // Register event listeners
    socketService.on('aiMessage', handleAiMessage);
    socketService.on('conversationState', handleConversationState);
    socketService.on('urgencyUpdate', handleUrgencyUpdate);
    socketService.on('aiTyping', handleAiTyping);
    socketService.on('conversationCompleted', handleConversationCompleted);

    return () => {
      socketService.off('aiMessage', handleAiMessage);
      socketService.off('conversationState', handleConversationState);
      socketService.off('urgencyUpdate', handleUrgencyUpdate);
      socketService.off('aiTyping', handleAiTyping);
      socketService.off('conversationCompleted', handleConversationCompleted);
    };
  }, []);

  // Save conversation when state changes
  useEffect(() => {
    saveConversation();
  }, [saveConversation]);

  // Calculate progress based on conversation phase
  const calculateProgress = useCallback((phase) => {
    return PROGRESS_WEIGHTS[phase?.toUpperCase()] || 0;
  }, []);

  // Add user message
  const addUserMessage = useCallback((content, messageType = 'text') => {
    const userMessage = {
      id: ++lastMessageIdRef.current,
      type: 'user',
      content,
      timestamp: new Date(),
      messageType,
      category: getCategoryFromPhase(conversationState.phase)
    };

    setMessages(prev => {
      const updated = [...prev, userMessage];
      messagesRef.current = updated;
      return updated;
    });

    return userMessage;
  }, [conversationState.phase]);

  // Send message through socket
  const sendMessage = useCallback(async (content, messageType = 'text') => {
    if (!content || typeof content !== 'string' || content.trim().length === 0) {
      throw new Error('Message content is required');
    }

    // Add user message to conversation
    const userMessage = addUserMessage(content.trim(), messageType);
    
    // Show typing indicator
    setIsTyping(true);

    try {
      // Send through socket
      const response = await socketService.sendMessage(content.trim(), messageType);
      return { userMessage, response };
    } catch (error) {
      // Remove typing indicator on error
      setIsTyping(false);
      throw error;
    }
  }, [addUserMessage]);

  // Update patient data
  const updatePatientData = useCallback((data) => {
    setConversationState(prev => ({
      ...prev,
      patientData: { ...prev.patientData, ...data }
    }));
  }, []);

  // Add symptom
  const addSymptom = useCallback((symptom) => {
    setConversationState(prev => ({
      ...prev,
      collectedSymptoms: [...prev.collectedSymptoms, {
        ...symptom,
        id: Date.now(),
        addedAt: new Date()
      }]
    }));
  }, []);

  // Update symptom severity
  const updateSymptomSeverity = useCallback((symptomId, severity) => {
    setConversationState(prev => ({
      ...prev,
      collectedSymptoms: prev.collectedSymptoms.map(symptom =>
        symptom.id === symptomId ? { ...symptom, severity } : symptom
      )
    }));

    // Send update through socket
    socketService.updateSeverity(symptomId, severity);
  }, []);

  // Get conversation analytics
  const getAnalytics = useCallback(() => {
    const totalMessages = messagesRef.current.length;
    const userMessages = messagesRef.current.filter(m => m.type === 'user');
    const aiMessages = messagesRef.current.filter(m => m.type === 'ai');
    
    const startTime = messagesRef.current[0]?.timestamp;
    const endTime = messagesRef.current[messagesRef.current.length - 1]?.timestamp;
    const duration = startTime && endTime ? new Date(endTime) - new Date(startTime) : 0;

    return {
      totalMessages,
      userMessages: userMessages.length,
      aiMessages: aiMessages.length,
      duration: Math.floor(duration / 1000), // in seconds
      averageResponseTime: aiMessages.length > 0 ? duration / aiMessages.length : 0,
      symptomsCollected: conversationState.collectedSymptoms.length,
      urgencyLevel: getUrgencyLevel(conversationState.urgencyScore),
      completionRate: conversationState.progress,
      isCompleted: conversationState.isCompleted
    };
  }, [conversationState]);

  // Clear conversation
  const clearConversation = useCallback(async () => {
    try {
      // Clear backend conversation via socket
      await socketService.clearConversation();
    } catch (error) {
      console.warn('Failed to clear conversation on backend:', error);
      // Continue with frontend clearing even if backend fails
    }

    // Clear frontend state
    setMessages([]);
    setConversationState({
      phase: CONVERSATION_PHASES.GREETING,
      progress: 0,
      urgencyScore: 0,
      patientData: {},
      collectedSymptoms: [],
      riskFactors: [],
      isCompleted: false
    });
    messagesRef.current = [];
    lastMessageIdRef.current = 0;
    setIsTyping(false);
    setCurrentQuestion(null);
    setEstimatedTimeRemaining(null);
    
    // Clear localStorage
    localStorage.removeItem(STORAGE_KEYS.CONVERSATION_HISTORY);
  }, []);

  // Get message category from conversation phase
  const getCategoryFromPhase = (phase) => {
    const categoryMap = {
      [CONVERSATION_PHASES.GREETING]: 'greeting',
      [CONVERSATION_PHASES.BASIC_INFO]: 'basic_info',
      [CONVERSATION_PHASES.SYMPTOM_COLLECTION]: 'symptoms',
      [CONVERSATION_PHASES.FOLLOW_UP_QUESTIONS]: 'follow_up',
      [CONVERSATION_PHASES.URGENCY_ASSESSMENT]: 'red_flags',
      [CONVERSATION_PHASES.SUMMARY]: 'summary'
    };
    return categoryMap[phase] || 'general';
  };

  // Get urgency info
  const getUrgencyInfo = useCallback(() => {
    return {
      score: conversationState.urgencyScore,
      level: getUrgencyLevel(conversationState.urgencyScore),
      riskFactors: conversationState.riskFactors || [],
      requiresImmediateAttention: conversationState.urgencyScore >= 7
    };
  }, [conversationState.urgencyScore, conversationState.riskFactors]);

  return {
    // State
    messages,
    conversationState,
    isTyping,
    currentQuestion,
    estimatedTimeRemaining,
    
    // Actions
    sendMessage,
    addUserMessage,
    updatePatientData,
    addSymptom,
    updateSymptomSeverity,
    clearConversation,
    
    // Utilities
    getAnalytics,
    getUrgencyInfo,
    calculateProgress
  };
};
