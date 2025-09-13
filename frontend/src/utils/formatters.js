import { format, formatDistanceToNow, isToday, isYesterday } from 'date-fns';
import { URGENCY_LEVELS, SEVERITY_SCALE } from './constants';

/**
 * Format timestamp for message display
 */
export const formatMessageTime = (timestamp) => {
  const date = new Date(timestamp);
  
  if (isToday(date)) {
    return format(date, 'HH:mm');
  } else if (isYesterday(date)) {
    return `Yesterday ${format(date, 'HH:mm')}`;
  } else {
    return format(date, 'MMM dd, HH:mm');
  }
};

/**
 * Format duration for display
 */
export const formatDuration = (seconds) => {
  if (seconds < 60) {
    return `${seconds}s`;
  } else if (seconds < 3600) {
    return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  } else {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${hours}h ${minutes}m`;
  }
};

/**
 * Format relative time (e.g., "2 minutes ago")
 */
export const formatRelativeTime = (timestamp) => {
  return formatDistanceToNow(new Date(timestamp), { addSuffix: true });
};

/**
 * Get urgency level configuration based on score
 */
export const getUrgencyLevel = (urgencyScore) => {
  if (urgencyScore >= 7) return URGENCY_LEVELS.HIGH;
  if (urgencyScore >= 4) return URGENCY_LEVELS.MEDIUM;
  return URGENCY_LEVELS.LOW;
};

/**
 * Get severity description based on rating
 */
export const getSeverityDescription = (severity) => {
  if (severity <= SEVERITY_SCALE.MILD_THRESHOLD) {
    return SEVERITY_SCALE.LABELS.MILD;
  } else if (severity <= SEVERITY_SCALE.MODERATE_THRESHOLD) {
    return SEVERITY_SCALE.LABELS.MODERATE;
  } else if (severity <= SEVERITY_SCALE.SEVERE_THRESHOLD) {
    return SEVERITY_SCALE.LABELS.SIGNIFICANT;
  } else {
    return SEVERITY_SCALE.LABELS.SEVERE;
  }
};

/**
 * Get severity color based on rating
 */
export const getSeverityColor = (severity) => {
  if (severity <= SEVERITY_SCALE.MILD_THRESHOLD) {
    return SEVERITY_SCALE.COLORS.MILD;
  } else if (severity <= SEVERITY_SCALE.MODERATE_THRESHOLD) {
    return SEVERITY_SCALE.COLORS.MODERATE;
  } else {
    return SEVERITY_SCALE.COLORS.SEVERE;
  }
};

/**
 * Format progress percentage
 */
export const formatProgress = (progress) => {
  return `${Math.round(progress * 100)}%`;
};

/**
 * Format estimated time remaining
 */
export const formatEstimatedTime = (minutes) => {
  if (minutes < 1) {
    return 'Less than 1 minute';
  } else if (minutes < 60) {
    return `${Math.round(minutes)} minute${minutes !== 1 ? 's' : ''}`;
  } else {
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = Math.round(minutes % 60);
    return `${hours}h ${remainingMinutes}m`;
  }
};

/**
 * Truncate text with ellipsis
 */
export const truncateText = (text, maxLength = 100) => {
  if (!text || text.length <= maxLength) return text;
  return text.substring(0, maxLength).trim() + '...';
};

/**
 * Capitalize first letter of each word
 */
export const capitalizeWords = (text) => {
  if (!text) return '';
  return text.replace(/\b\w/g, (char) => char.toUpperCase());
};

/**
 * Format phone number
 */
export const formatPhoneNumber = (phoneNumber) => {
  if (!phoneNumber) return '';
  
  // Remove all non-digit characters
  const cleaned = phoneNumber.replace(/\D/g, '');
  
  // Format as (XXX) XXX-XXXX
  if (cleaned.length === 10) {
    return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
  }
  
  return phoneNumber;
};

/**
 * Format email for display
 */
export const formatEmail = (email) => {
  if (!email) return '';
  return email.toLowerCase().trim();
};

/**
 * Get initials from name
 */
export const getInitials = (name) => {
  if (!name) return '';
  
  return name
    .split(' ')
    .map(word => word.charAt(0).toUpperCase())
    .slice(0, 2)
    .join('');
};

/**
 * Format conversation analytics
 */
export const formatAnalytics = (analytics) => {
  return {
    duration: formatDuration(analytics.duration || 0),
    messagesCount: analytics.messagesCount || 0,
    symptomsCount: analytics.symptomsCount || 0,
    urgencyLevel: getUrgencyLevel(analytics.urgencyScore || 0),
    completionRate: formatProgress(analytics.completionRate || 0),
    averageResponseTime: formatDuration(analytics.averageResponseTime || 0)
  };
};

/**
 * Format symptom for display
 */
export const formatSymptom = (symptom) => {
  return {
    ...symptom,
    name: capitalizeWords(symptom.name),
    severity: symptom.severity || 0,
    severityDescription: getSeverityDescription(symptom.severity || 0),
    severityColor: getSeverityColor(symptom.severity || 0),
    duration: symptom.duration || 'Unknown duration',
    formattedOnset: symptom.onset ? formatRelativeTime(symptom.onset) : null
  };
};

/**
 * Format patient data for display
 */
export const formatPatientData = (patientData) => {
  return {
    ...patientData,
    name: capitalizeWords(patientData.name || ''),
    email: formatEmail(patientData.email || ''),
    phone: formatPhoneNumber(patientData.phone || ''),
    initials: getInitials(patientData.name || ''),
    gender: capitalizeWords(patientData.gender || '')
  };
};

/**
 * Format risk factors for display
 */
export const formatRiskFactors = (riskFactors) => {
  if (!Array.isArray(riskFactors)) return [];
  
  return riskFactors.map(factor => ({
    ...factor,
    description: capitalizeWords(factor.description || factor.keyword || ''),
    category: capitalizeWords(factor.category || ''),
    weight: factor.weight || 1,
    formattedWeight: factor.weight > 3 ? 'High' : factor.weight > 1 ? 'Medium' : 'Low'
  }));
};

/**
 * Format notification time
 */
export const formatNotificationTime = (timestamp) => {
  const date = new Date(timestamp);
  
  if (isToday(date)) {
    return `Today at ${format(date, 'HH:mm')}`;
  } else if (isYesterday(date)) {
    return `Yesterday at ${format(date, 'HH:mm')}`;
  } else {
    return format(date, 'MMM dd at HH:mm');
  }
};

/**
 * Format conversation summary
 */
export const formatConversationSummary = (conversation) => {
  const {
    patientData,
    collectedSymptoms,
    responses,
    urgencyScore,
    metadata
  } = conversation;

  return {
    patient: formatPatientData(patientData),
    symptoms: collectedSymptoms?.map(formatSymptom) || [],
    urgency: getUrgencyLevel(urgencyScore || 0),
    duration: formatDuration((metadata?.duration || 0) / 1000),
    messageCount: responses?.length || 0,
    completedAt: metadata?.completedAt ? formatMessageTime(metadata.completedAt) : null
  };
};

/**
 * Sanitize user input
 */
export const sanitizeInput = (input) => {
  if (!input || typeof input !== 'string') return '';
  
  // Remove potentially dangerous characters but keep medical terms
  return input
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/javascript:/gi, '')
    .trim();
};

/**
 * Format error message for user display
 */
export const formatErrorMessage = (error) => {
  if (typeof error === 'string') return error;
  
  if (error?.message) return error.message;
  
  return 'An unexpected error occurred. Please try again.';
};
