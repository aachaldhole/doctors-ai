const logger = require('../utils/logger');

const errorHandler = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;

  // Log the error
  logger.error('API Error:', {
    message: err.message,
    stack: err.stack,
    url: req.originalUrl,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    timestamp: new Date().toISOString()
  });

  // Mongoose bad ObjectId
  if (err.name === 'CastError') {
    const message = 'Resource not found';
    error = { message };
    return res.status(404).json({
      success: false,
      error: message,
      code: 'RESOURCE_NOT_FOUND'
    });
  }

  // Mongoose duplicate key error
  if (err.code === 11000) {
    const message = 'Duplicate field value entered';
    error = { message };
    return res.status(400).json({
      success: false,
      error: message,
      code: 'DUPLICATE_FIELD'
    });
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const message = Object.values(err.errors).map(val => val.message).join(', ');
    error = { message };
    return res.status(400).json({
      success: false,
      error: message,
      code: 'VALIDATION_ERROR'
    });
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    const message = 'Invalid token';
    return res.status(401).json({
      success: false,
      error: message,
      code: 'INVALID_TOKEN'
    });
  }

  if (err.name === 'TokenExpiredError') {
    const message = 'Token expired';
    return res.status(401).json({
      success: false,
      error: message,
      code: 'TOKEN_EXPIRED'
    });
  }

  // Medical AI specific errors
  if (err.name === 'MedicalFirewallError') {
    logger.medical.securityAlert('Firewall violation', {
      message: err.message,
      violations: err.violations,
      url: req.originalUrl
    });

    return res.status(400).json({
      success: false,
      error: 'Response sanitized for medical safety',
      code: 'MEDICAL_FIREWALL_VIOLATION',
      sanitized: true
    });
  }

  if (err.name === 'UrgencyProcessingError') {
    return res.status(500).json({
      success: false,
      error: 'Urgency assessment temporarily unavailable',
      code: 'URGENCY_PROCESSING_ERROR'
    });
  }

  if (err.name === 'ConversationStateError') {
    return res.status(400).json({
      success: false,
      error: 'Invalid conversation state transition',
      code: 'INVALID_STATE_TRANSITION'
    });
  }

  // Rate limiting error
  if (err.name === 'RateLimitError') {
    return res.status(429).json({
      success: false,
      error: 'Too many requests, please try again later',
      code: 'RATE_LIMIT_EXCEEDED',
      retryAfter: err.retryAfter || 300
    });
  }

  // Default error response
  res.status(error.statusCode || 500).json({
    success: false,
    error: error.message || 'Internal server error',
    code: error.code || 'INTERNAL_SERVER_ERROR',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
};

module.exports = errorHandler;
