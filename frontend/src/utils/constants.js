// Conversation phases and states
export const CONVERSATION_PHASES = {
  GREETING: 'GREETING',
  BASIC_INFO: 'BASIC_INFO', 
  SYMPTOM_COLLECTION: 'SYMPTOM_COLLECTION',
  FOLLOW_UP_QUESTIONS: 'FOLLOW_UP_QUESTIONS',
  URGENCY_ASSESSMENT: 'URGENCY_ASSESSMENT',
  SUMMARY: 'SUMMARY',
  COMPLETED: 'COMPLETED'
};

// Message categories with associated colors
export const MESSAGE_CATEGORIES = {
  GREETING: {
    color: 'bg-blue-500',
    lightColor: 'bg-blue-100',
    textColor: 'text-blue-800',
    icon: '👋'
  },
  BASIC_INFO: {
    color: 'bg-blue-500',
    lightColor: 'bg-blue-100', 
    textColor: 'text-blue-800',
    icon: '📋'
  },
  SYMPTOMS: {
    color: 'bg-orange-500',
    lightColor: 'bg-orange-100',
    textColor: 'text-orange-800',
    icon: '🩺'
  },
  MEDICAL_HISTORY: {
    color: 'bg-purple-500',
    lightColor: 'bg-purple-100',
    textColor: 'text-purple-800',
    icon: '📜'
  },
  RED_FLAGS: {
    color: 'bg-red-600',
    lightColor: 'bg-red-100',
    textColor: 'text-red-800',
    icon: '🚨'
  },
  VITAL_SIGNS: {
    color: 'bg-green-500',
    lightColor: 'bg-green-100',
    textColor: 'text-green-800',
    icon: '❤️'
  },
  FOLLOW_UP: {
    color: 'bg-indigo-500',
    lightColor: 'bg-indigo-100',
    textColor: 'text-indigo-800',
    icon: '❓'
  },
  SUMMARY: {
    color: 'bg-gray-600',
    lightColor: 'bg-gray-100',
    textColor: 'text-gray-800',
    icon: '📄'
  }
};

// Urgency levels
export const URGENCY_LEVELS = {
  LOW: {
    level: 'low',
    color: 'green',
    bgColor: 'bg-green-100',
    textColor: 'text-green-800',
    borderColor: 'border-green-500',
    icon: '✅',
    message: 'Normal Priority',
    description: 'Routine follow-up recommended'
  },
  MEDIUM: {
    level: 'medium', 
    color: 'yellow',
    bgColor: 'bg-yellow-100',
    textColor: 'text-yellow-800',
    borderColor: 'border-yellow-500',
    icon: '⚠️',
    message: 'Moderate Priority',
    description: 'Schedule appointment soon'
  },
  HIGH: {
    level: 'high',
    color: 'red',
    bgColor: 'bg-red-100',
    textColor: 'text-red-800', 
    borderColor: 'border-red-500',
    icon: '🚨',
    message: 'High Priority',
    description: 'Immediate attention recommended'
  }
};

// Severity scale configuration
export const SEVERITY_SCALE = {
  MIN: 1,
  MAX: 10,
  MILD_THRESHOLD: 3,
  MODERATE_THRESHOLD: 6,
  SEVERE_THRESHOLD: 8,
  LABELS: {
    MILD: 'Mild discomfort',
    MODERATE: 'Moderate concern', 
    SIGNIFICANT: 'Significant distress',
    SEVERE: 'Severe - requires immediate attention'
  },
  COLORS: {
    MILD: 'bg-green-500',
    MODERATE: 'bg-yellow-500',
    SEVERE: 'bg-red-500'
  }
};

// Common medical symptoms for autocomplete
export const COMMON_SYMPTOMS = [
  'chest pain',
  'shortness of breath',
  'heart palpitations',
  'dizziness',
  'fatigue',
  'leg swelling',
  'high blood pressure',
  'irregular heartbeat',
  'rapid heartbeat',
  'slow heartbeat',
  'chest tightness',
  'chest pressure',
  'difficulty breathing',
  'lightheadedness',
  'fainting',
  'weakness',
  'nausea',
  'sweating',
  'ankle swelling',
  'foot swelling'
];

// Animation durations
export const ANIMATION = {
  FAST: 150,
  NORMAL: 300,
  SLOW: 500,
  MESSAGE_DELAY: 1000,
  TYPING_DELAY: 2000
};

// Socket events
export const SOCKET_EVENTS = {
  // Client to Server
  JOIN_CONVERSATION: 'join_conversation',
  SEND_MESSAGE: 'send_message',
  VOICE_INPUT: 'voice_input',
  UPDATE_SEVERITY: 'update_severity',
  CLEAR_CONVERSATION: 'clear_conversation',
  PING: 'ping',
  
  // Server to Client
  AI_MESSAGE: 'ai_message',
  CONVERSATION_STATE: 'conversation_state',
  URGENCY_UPDATE: 'urgency_update',
  AI_TYPING: 'ai_typing',
  VOICE_TRANSCRIPT: 'voice_transcript',
  CONVERSATION_CLEARED: 'conversation_cleared',
  ERROR: 'error',
  PONG: 'pong',
  SESSION_TIMEOUT: 'session_timeout',
  CONVERSATION_COMPLETED: 'conversation_completed'
};

// API endpoints
export const API_ENDPOINTS = {
  HEALTH: '/api/health',
  CONVERSATIONS: '/api/conversations',
  SYMPTOMS: '/api/symptoms',
  ANALYTICS: '/api/analytics'
};

// Local storage keys
export const STORAGE_KEYS = {
  SESSION_ID: 'medical_assistant_session_id',
  USER_PREFERENCES: 'medical_assistant_preferences',
  CONVERSATION_HISTORY: 'medical_assistant_history'
};

// Voice recognition configuration
export const VOICE_CONFIG = {
  LANGUAGE: 'en-US',
  CONTINUOUS: true,
  INTERIM_RESULTS: true,
  MAX_ALTERNATIVES: 1,
  CONFIDENCE_THRESHOLD: 0.8
};

// Accessibility configuration
export const A11Y_CONFIG = {
  ANNOUNCE_MESSAGES: true,
  HIGH_CONTRAST_SUPPORT: true,
  KEYBOARD_NAVIGATION: true,
  SCREEN_READER_SUPPORT: true
};

// Error messages
export const ERROR_MESSAGES = {
  CONNECTION_FAILED: 'Unable to connect to the medical assistant. Please check your internet connection.',
  MESSAGE_SEND_FAILED: 'Failed to send message. Please try again.',
  VOICE_NOT_SUPPORTED: 'Voice input is not supported in your browser.',
  VOICE_PERMISSION_DENIED: 'Microphone permission is required for voice input.',
  SESSION_EXPIRED: 'Your session has expired. Please refresh the page to start a new conversation.',
  GENERIC_ERROR: 'Something went wrong. Please try again or refresh the page.'
};

// Success messages
export const SUCCESS_MESSAGES = {
  CONVERSATION_STARTED: 'Connected to medical assistant successfully.',
  MESSAGE_SENT: 'Message sent successfully.',
  VOICE_ACTIVATED: 'Voice input activated.',
  CONVERSATION_COMPLETED: 'Assessment completed. Doctor will be notified.'
};

// Progress calculation weights
export const PROGRESS_WEIGHTS = {
  GREETING: 0.1,
  BASIC_INFO: 0.2,
  SYMPTOM_COLLECTION: 0.3,
  FOLLOW_UP_QUESTIONS: 0.7,
  URGENCY_ASSESSMENT: 0.9,
  SUMMARY: 0.95,
  COMPLETED: 1.0
};

// Question types and priorities
export const QUESTION_TYPES = {
  RED_FLAGS: {
    priority: 1,
    urgencyWeight: 5,
    category: 'red_flags'
  },
  VITAL_SIGNS: {
    priority: 2,
    urgencyWeight: 3,
    category: 'vital_signs'
  },
  SYMPTOM_DETAILS: {
    priority: 3,
    urgencyWeight: 2,
    category: 'symptom_details'
  },
  MEDICAL_HISTORY: {
    priority: 4,
    urgencyWeight: 2,
    category: 'medical_history'
  },
  LIFESTYLE: {
    priority: 5,
    urgencyWeight: 1,
    category: 'lifestyle_risk_factors'
  }
};

// Responsive breakpoints
export const BREAKPOINTS = {
  SM: '640px',
  MD: '768px', 
  LG: '1024px',
  XL: '1280px',
  '2XL': '1536px'
};
