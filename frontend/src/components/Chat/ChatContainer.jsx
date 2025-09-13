import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'react-hot-toast';

// Hooks
import { useSocket } from '../../hooks/useSocket';
import { useConversation } from '../../hooks/useConversation';
import { useVoice } from '../../hooks/useVoice';

// Components
import MessageBubble from './MessageBubble';
import InputBar from './InputBar';
import TypingIndicator from './TypingIndicator';
import ProgressTracker from '../Progress/ProgressTracker';
import UrgencyMeter from '../Progress/UrgencyMeter';
import SymptomTimeline from '../Symptoms/SymptomTimeline';
import VoiceInput from '../Voice/VoiceInput';

// Utils
import { CONVERSATION_PHASES, ERROR_MESSAGES, SUCCESS_MESSAGES } from '../../utils/constants';
import { formatErrorMessage } from '../../utils/formatters';

const ChatContainer = () => {
  // Local state
  const [showCompletionModal, setShowCompletionModal] = useState(true);

  // Socket connection
  const { 
    isConnected, 
    isConnecting, 
    connectionError, 
    sendMessage: socketSendMessage 
  } = useSocket();

  // Conversation management
  const {
    messages,
    conversationState,
    isTyping,
    currentQuestion,
    estimatedTimeRemaining,
    sendMessage,
    getUrgencyInfo,
    getAnalytics,
    clearConversation
  } = useConversation();

  // Voice input
  const {
    isListening,
    transcript,
    finalTranscript,
    isSupported: voiceSupported,
    startListening,
    stopListening,
    clearTranscript,
    error: voiceError
  } = useVoice();

  // Local state
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [showVoiceInput, setShowVoiceInput] = useState(false);
  const [showSymptomTimeline, setShowSymptomTimeline] = useState(false);
  const [lastSeenMessageId, setLastSeenMessageId] = useState(0);
  const [urgencyMeterDismissed, setUrgencyMeterDismissed] = useState(false);

  // Refs
  const messagesEndRef = useRef(null);
  const containerRef = useRef(null);

  // Handle window resize
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ 
      behavior: 'smooth', 
      block: 'end' 
    });
  }, [messages, isTyping]);

  // Handle connection errors
  useEffect(() => {
    if (connectionError) {
      toast.error(formatErrorMessage(connectionError));
    }
  }, [connectionError]);

  // Handle voice transcript
  useEffect(() => {
    if (finalTranscript && finalTranscript.trim()) {
      handleSendMessage(finalTranscript, 'voice');
      clearTranscript();
      setShowVoiceInput(false);
    }
  }, [finalTranscript, clearTranscript]);

  // Show/hide symptom timeline based on conversation phase
  useEffect(() => {
    const showTimeline = conversationState.collectedSymptoms.length > 0 && 
                        (conversationState.phase === CONVERSATION_PHASES.FOLLOW_UP_QUESTIONS ||
                         conversationState.phase === CONVERSATION_PHASES.SUMMARY);
    setShowSymptomTimeline(showTimeline);
  }, [conversationState.phase, conversationState.collectedSymptoms]);

  // Handle sending messages
  const handleSendMessage = async (content, messageType = 'text') => {
    if (!content || content.trim().length === 0) {
      toast.error('Please enter a message');
      return;
    }

    if (!isConnected) {
      toast.error(ERROR_MESSAGES.CONNECTION_FAILED);
      return;
    }

    try {
      await sendMessage(content, messageType);
      
      if (messageType === 'voice') {
        toast.success('Voice message sent');
      }
    } catch (error) {
      console.error('Failed to send message:', error);
      toast.error(formatErrorMessage(error));
    }
  };

  // Handle voice input toggle
  const handleVoiceToggle = () => {
    if (!voiceSupported) {
      toast.error(ERROR_MESSAGES.VOICE_NOT_SUPPORTED);
      return;
    }

    if (isListening) {
      stopListening();
      setShowVoiceInput(false);
    } else {
      const success = startListening();
      if (success) {
        setShowVoiceInput(true);
        toast.success('Voice input activated');
      } else {
        toast.error(voiceError || 'Failed to start voice input');
      }
    }
  };

  // Handle urgency meter dismissal
  const handleUrgencyDismiss = () => {
    setUrgencyMeterDismissed(true);
    toast.success('Urgency alert dismissed. You can continue chatting.');
  };

  // Get urgency information
  const urgencyInfo = getUrgencyInfo();

  // Check if conversation is in progress
  const isConversationActive = messages.length > 0 && !conversationState.isCompleted;

  // Handle modal close
  const handleCloseModal = () => {
    setShowCompletionModal(false);
  };

  // Reset modal visibility when conversation restarts
  useEffect(() => {
    if (!conversationState.isCompleted) {
      setShowCompletionModal(true);
    }
  }, [conversationState.isCompleted]);

  // Get container classes
  const getContainerClasses = () => {
    const baseClasses = "flex flex-col bg-gray-50";
    
    if (isMobile) {
      return `${baseClasses} h-screen fixed inset-0`;
    } else {
      return `${baseClasses} h-[calc(100vh-8rem)] max-w-4xl mx-auto bg-white rounded-lg shadow-lg my-4`;
    }
  };

  return (
    <div ref={containerRef} className={getContainerClasses()}>
      {/* Header with Progress and Urgency */}
      <div className="sticky top-0 bg-white shadow-sm z-10 border-b border-gray-200">
        <div className="flex items-center justify-between px-4 py-2">
          <div className="flex-1">
            <ProgressTracker 
              phase={conversationState.phase}
              progress={conversationState.progress}
              urgencyLevel={urgencyInfo.level.level}
              estimatedTime={estimatedTimeRemaining}
              isConnected={isConnected}
              isConnecting={isConnecting}
            />
          </div>
          
          {/* Clear Conversation Button */}
          {messages.length > 0 && (
            <motion.button
              onClick={() => {
                if (window.confirm('Are you sure you want to start a new conversation? This will clear all current conversation data.')) {
                  clearConversation();
                  setUrgencyMeterDismissed(false); // Reset urgency meter for new conversation
                  toast.success('New conversation started');
                }
              }}
              className="ml-4 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg border border-red-200 transition-colors duration-200 text-sm font-medium"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              title="Start new conversation"
            >
              🗑️ Clear
            </motion.button>
          )}
        </div>
        
        {urgencyInfo.score > 0 && !urgencyMeterDismissed && (
          <UrgencyMeter 
            urgencyScore={urgencyInfo.score}
            urgencyLevel={urgencyInfo.level}
            riskFactors={urgencyInfo.riskFactors}
            requiresAttention={urgencyInfo.requiresImmediateAttention}
            onDismiss={handleUrgencyDismiss}
            dismissible={true}
          />
        )}
      </div>

      {/* Symptom Timeline (when applicable) */}
      <AnimatePresence>
        {showSymptomTimeline && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
            className="border-b border-gray-200"
          >
            <SymptomTimeline 
              symptoms={conversationState.collectedSymptoms}
              isCompact={true}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        <div className="px-4 py-6 space-y-4 min-h-full">
          
          {/* Welcome message for new conversations */}
          {messages.length === 0 && !isConnecting && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center py-12"
            >
              <div className="max-w-md mx-auto">
                <div className="w-16 h-16 bg-medical-blue rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="text-2xl">🩺</span>
                </div>
                <h2 className="text-xl font-semibold text-gray-900 mb-2">
                  Welcome to PulseAI
                </h2>
                <p className="text-gray-600 mb-6">
                  I'll help collect information about your symptoms for the cardiologist. 
                  This conversation is confidential and will help prepare for your consultation.
                </p>
                {!isConnected && (
                  <div className="text-medical-orange font-medium">
                    Connecting to assistant...
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* Connection Status */}
          {!isConnected && messages.length > 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-4"
            >
              <div className="inline-flex items-center space-x-2 bg-yellow-100 text-yellow-800 px-4 py-2 rounded-full text-sm">
                <div className="w-2 h-2 bg-yellow-600 rounded-full animate-pulse"></div>
                <span>Reconnecting...</span>
              </div>
            </motion.div>
          )}

          {/* Messages */}
          <AnimatePresence>
            {messages.map((message, index) => (
              <motion.div
                key={message.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <MessageBubble 
                  message={message}
                  urgencyLevel={urgencyInfo.level.level}
                  isLatest={index === messages.length - 1}
                  showTimestamp={true}
                />
              </motion.div>
            ))}
          </AnimatePresence>

          {/* Typing Indicator */}
          {isTyping && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
            >
              <TypingIndicator urgencyLevel={urgencyInfo.level.level} />
            </motion.div>
          )}

          {/* Scroll anchor */}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Voice Input Overlay */}
      <AnimatePresence>
        {showVoiceInput && (
          <VoiceInput
            isListening={isListening}
            transcript={transcript}
            onStop={handleVoiceToggle}
            error={voiceError}
          />
        )}
      </AnimatePresence>

      {/* Input Area */}
      <div className="sticky bottom-0 bg-white border-t border-gray-200 p-4">
        <InputBar 
          onSendMessage={handleSendMessage}
          onVoiceToggle={handleVoiceToggle}
          isListening={isListening}
          voiceSupported={voiceSupported}
          disabled={!isConnected || conversationState.isCompleted}
          placeholder={getInputPlaceholder()}
          isConnected={isConnected}
        />

        {/* Connection status indicator */}
        {!isConnected && (
          <div className="mt-2 text-center">
            <span className="text-xs text-red-600 bg-red-50 px-2 py-1 rounded">
              Not connected - messages will be queued
            </span>
          </div>
        )}
      </div>

      {/* Completion overlay */}
      {conversationState.isCompleted && showCompletionModal && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-xl p-8 m-4 max-w-md text-center shadow-2xl relative"
          >
            {/* Close button */}
            <button
              onClick={handleCloseModal}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors"
              aria-label="Close modal"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
            
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="text-2xl">✅</span>
            </div>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">
              Assessment Complete
            </h3>
            <p className="text-gray-600 mb-6">
              Thank you for providing detailed information. The cardiologist has been 
              notified and will contact you soon with next steps.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="bg-medical-blue text-white px-6 py-2 rounded-lg font-medium hover:bg-blue-700 transition-colors"
            >
              Start New Assessment
            </button>
          </motion.div>
        </motion.div>
      )}
    </div>
  );

  // Helper function to get input placeholder
  function getInputPlaceholder() {
    if (!isConnected) return 'Connecting...';
    if (conversationState.isCompleted) return 'Assessment completed';
    
    switch (conversationState.phase) {
      case CONVERSATION_PHASES.GREETING:
        return 'Type your response or click the microphone to speak...';
      case CONVERSATION_PHASES.BASIC_INFO:
        return 'Please provide the requested information...';
      case CONVERSATION_PHASES.SYMPTOM_COLLECTION:
        return 'Describe your symptoms...';
      case CONVERSATION_PHASES.FOLLOW_UP_QUESTIONS:
        return 'Answer the question about your symptoms...';
      default:
        return 'Type your message...';
    }
  }
};

export default ChatContainer;
