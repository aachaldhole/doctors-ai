/**
 * Validation utilities for medical assistant application
 */

/**
 * Validate email address
 */
export const isValidEmail = (email) => {
  if (!email || typeof email !== 'string') return false;
  
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email.trim());
};

/**
 * Validate phone number
 */
export const isValidPhoneNumber = (phone) => {
  if (!phone || typeof phone !== 'string') return false;
  
  // Remove all non-digit characters
  const cleaned = phone.replace(/\D/g, '');
  
  // Check if it's a valid US phone number (10 digits)
  return cleaned.length === 10;
};

/**
 * Validate name
 */
export const isValidName = (name) => {
  if (!name || typeof name !== 'string') return false;
  
  // Check if name has at least 2 characters and only contains letters, spaces, hyphens, and apostrophes
  const nameRegex = /^[a-zA-Z\s\-']{2,50}$/;
  return nameRegex.test(name.trim());
};

/**
 * Validate age
 */
export const isValidAge = (age) => {
  const numAge = parseInt(age);
  return !isNaN(numAge) && numAge >= 0 && numAge <= 150;
};

/**
 * Validate severity score (1-10)
 */
export const isValidSeverity = (severity) => {
  const numSeverity = parseInt(severity);
  return !isNaN(numSeverity) && numSeverity >= 1 && numSeverity <= 10;
};

/**
 * Validate urgency score (0-10)
 */
export const isValidUrgencyScore = (score) => {
  const numScore = parseFloat(score);
  return !isNaN(numScore) && numScore >= 0 && numScore <= 10;
};

/**
 * Validate message content
 */
export const isValidMessage = (message) => {
  if (!message || typeof message !== 'string') return false;
  
  const trimmed = message.trim();
  
  // Check minimum and maximum length
  if (trimmed.length < 1 || trimmed.length > 1000) return false;
  
  // Check for potentially harmful content
  const dangerousPatterns = [
    /<script/i,
    /<iframe/i,
    /javascript:/i,
    /data:text\/html/i,
    /vbscript:/i
  ];
  
  return !dangerousPatterns.some(pattern => pattern.test(message));
};

/**
 * Validate symptom description
 */
export const isValidSymptomDescription = (description) => {
  if (!description || typeof description !== 'string') return false;
  
  const trimmed = description.trim();
  
  // Check minimum length for meaningful description
  if (trimmed.length < 3 || trimmed.length > 500) return false;
  
  // Check for valid characters (letters, numbers, basic punctuation, spaces)
  const validPattern = /^[a-zA-Z0-9\s\.,!?;:()\-'"/]+$/;
  return validPattern.test(trimmed);
};

/**
 * Validate duration format (e.g., "2 days", "1 week", "3 hours")
 */
export const isValidDuration = (duration) => {
  if (!duration || typeof duration !== 'string') return false;
  
  const trimmed = duration.trim().toLowerCase();
  
  // Common duration patterns
  const durationPatterns = [
    /^\d+\s*(minute|minutes|min|mins)$/,
    /^\d+\s*(hour|hours|hr|hrs)$/,
    /^\d+\s*(day|days)$/,
    /^\d+\s*(week|weeks|wk|wks)$/,
    /^\d+\s*(month|months|mo|mos)$/,
    /^\d+\s*(year|years|yr|yrs)$/,
    /^(just now|ongoing|constant|intermittent)$/
  ];
  
  return durationPatterns.some(pattern => pattern.test(trimmed));
};

/**
 * Validate gender input
 */
export const isValidGender = (gender) => {
  if (!gender || typeof gender !== 'string') return false;
  
  const validGenders = ['male', 'female', 'other', 'prefer not to say'];
  return validGenders.includes(gender.toLowerCase().trim());
};

/**
 * Validate session ID format
 */
export const isValidSessionId = (sessionId) => {
  if (!sessionId || typeof sessionId !== 'string') return false;
  
  // Check for valid UUID or socket ID format
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const socketIdPattern = /^[a-zA-Z0-9_-]{10,}$/;
  
  return uuidPattern.test(sessionId) || socketIdPattern.test(sessionId);
};

/**
 * Validate conversation state
 */
export const isValidConversationState = (state) => {
  const validStates = [
    'greeting',
    'basic_info',
    'symptom_collection',
    'follow_up_questions',
    'urgency_assessment',
    'summary',
    'completed'
  ];
  
  return validStates.includes(state);
};

/**
 * Validate medical category
 */
export const isValidMedicalCategory = (category) => {
  const validCategories = [
    'red_flags',
    'vital_signs',
    'symptom_details',
    'medical_history',
    'past_medical_history',
    'lifestyle_risk_factors',
    'psychosocial',
    'basic_info',
    'symptoms',
    'follow_up'
  ];
  
  return validCategories.includes(category);
};

/**
 * Validate patient data object
 */
export const validatePatientData = (patientData) => {
  const errors = {};
  
  if (!patientData || typeof patientData !== 'object') {
    return { isValid: false, errors: { general: 'Invalid patient data format' } };
  }
  
  // Validate name
  if (patientData.name && !isValidName(patientData.name)) {
    errors.name = 'Please enter a valid name (2-50 characters, letters only)';
  }
  
  // Validate email
  if (patientData.email && !isValidEmail(patientData.email)) {
    errors.email = 'Please enter a valid email address';
  }
  
  // Validate phone (optional)
  if (patientData.phone && !isValidPhoneNumber(patientData.phone)) {
    errors.phone = 'Please enter a valid 10-digit phone number';
  }
  
  // Validate age (optional)
  if (patientData.age && !isValidAge(patientData.age)) {
    errors.age = 'Please enter a valid age (0-150)';
  }
  
  // Validate gender (optional)
  if (patientData.gender && !isValidGender(patientData.gender)) {
    errors.gender = 'Please select a valid gender option';
  }
  
  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
};

/**
 * Validate symptom data object
 */
export const validateSymptomData = (symptomData) => {
  const errors = {};
  
  if (!symptomData || typeof symptomData !== 'object') {
    return { isValid: false, errors: { general: 'Invalid symptom data format' } };
  }
  
  // Validate symptom name/description
  if (!symptomData.name || !isValidSymptomDescription(symptomData.name)) {
    errors.name = 'Please provide a valid symptom description (3-500 characters)';
  }
  
  // Validate severity (optional)
  if (symptomData.severity && !isValidSeverity(symptomData.severity)) {
    errors.severity = 'Please rate severity between 1 and 10';
  }
  
  // Validate duration (optional)
  if (symptomData.duration && !isValidDuration(symptomData.duration)) {
    errors.duration = 'Please provide a valid duration (e.g., "2 days", "1 week")';
  }
  
  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
};

/**
 * Validate voice input configuration
 */
export const validateVoiceConfig = (config) => {
  if (!config || typeof config !== 'object') return false;
  
  // Check for required Web Speech API support
  if (!window.webkitSpeechRecognition && !window.SpeechRecognition) {
    return false;
  }
  
  return true;
};

/**
 * Validate API response structure
 */
export const validateApiResponse = (response, expectedFields = []) => {
  if (!response || typeof response !== 'object') {
    return { isValid: false, error: 'Invalid response format' };
  }
  
  // Check for error in response
  if (response.error) {
    return { isValid: false, error: response.error };
  }
  
  // Check for expected fields
  const missingFields = expectedFields.filter(field => !(field in response));
  if (missingFields.length > 0) {
    return { 
      isValid: false, 
      error: `Missing required fields: ${missingFields.join(', ')}` 
    };
  }
  
  return { isValid: true };
};

/**
 * Sanitize and validate user input for safety
 */
export const sanitizeAndValidate = (input, type = 'message') => {
  if (!input || typeof input !== 'string') {
    return { isValid: false, value: '', error: 'Input is required' };
  }
  
  // Basic sanitization
  let sanitized = input
    .trim()
    .replace(/\s+/g, ' ') // Replace multiple spaces with single space
    .slice(0, 1000); // Limit length
  
  // Type-specific validation
  let isValid = false;
  let error = '';
  
  switch (type) {
    case 'message':
      isValid = isValidMessage(sanitized);
      error = isValid ? '' : 'Please enter a valid message';
      break;
      
    case 'symptom':
      isValid = isValidSymptomDescription(sanitized);
      error = isValid ? '' : 'Please provide a valid symptom description';
      break;
      
    case 'name':
      isValid = isValidName(sanitized);
      error = isValid ? '' : 'Please enter a valid name';
      break;
      
    case 'email':
      isValid = isValidEmail(sanitized);
      error = isValid ? '' : 'Please enter a valid email address';
      break;
      
    default:
      isValid = sanitized.length > 0;
      error = isValid ? '' : 'Input is required';
  }
  
  return {
    isValid,
    value: sanitized,
    error
  };
};

/**
 * Check if browser supports required features
 */
export const validateBrowserSupport = () => {
  const support = {
    webSocket: 'WebSocket' in window,
    speechRecognition: 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window,
    localStorage: 'localStorage' in window,
    sessionStorage: 'sessionStorage' in window,
    fetch: 'fetch' in window,
    promise: 'Promise' in window
  };
  
  const unsupported = Object.keys(support).filter(feature => !support[feature]);
  
  return {
    isSupported: unsupported.length === 0,
    support,
    unsupported
  };
};
