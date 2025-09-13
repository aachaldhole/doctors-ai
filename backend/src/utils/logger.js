const winston = require('winston');
const path = require('path');

// Define log levels
const logLevels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4
};

// Define colors for each log level
const logColors = {
  error: 'red',
  warn: 'yellow',
  info: 'cyan',
  http: 'magenta',
  debug: 'white'
};

// Add colors to winston
winston.addColors(logColors);

// Define log format
const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.json(),
  winston.format.prettyPrint()
);

// Console format for development
const consoleFormat = winston.format.combine(
  winston.format.colorize({ all: true }),
  winston.format.timestamp({ format: 'HH:mm:ss' }),
  winston.format.printf(({ timestamp, level, message, ...metadata }) => {
    let msg = `${timestamp} [${level}]: ${message}`;
    
    // Add metadata if present
    if (Object.keys(metadata).length > 0) {
      msg += ' ' + JSON.stringify(metadata, null, 2);
    }
    
    return msg;
  })
);

// Create transports array
const transports = [];

// Console transport for all environments
transports.push(
  new winston.transports.Console({
    level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
    format: process.env.NODE_ENV === 'production' ? logFormat : consoleFormat,
    handleExceptions: true,
    handleRejections: true
  })
);

// File transports for production
if (process.env.NODE_ENV === 'production') {
  const logDir = process.env.LOG_DIR || path.join(__dirname, '../../logs');
  
  // Ensure logs directory exists
  require('fs').mkdirSync(logDir, { recursive: true });
  
  // Error log file
  transports.push(
    new winston.transports.File({
      filename: path.join(logDir, 'error.log'),
      level: 'error',
      format: logFormat,
      maxsize: 5242880, // 5MB
      maxFiles: 5,
      handleExceptions: true
    })
  );
  
  // Combined log file
  transports.push(
    new winston.transports.File({
      filename: path.join(logDir, 'combined.log'),
      level: 'info',
      format: logFormat,
      maxsize: 5242880, // 5MB
      maxFiles: 10
    })
  );
  
  // HTTP access log file
  transports.push(
    new winston.transports.File({
      filename: path.join(logDir, 'access.log'),
      level: 'http',
      format: logFormat,
      maxsize: 5242880, // 5MB
      maxFiles: 10
    })
  );
}

// Create the logger
const logger = winston.createLogger({
  levels: logLevels,
  level: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
  format: logFormat,
  transports,
  exitOnError: false
});

// Create stream for Morgan HTTP logging
logger.stream = {
  write: (message) => {
    logger.http(message.trim());
  }
};

// Add custom methods for medical logging
logger.medical = {
  patientAction: (action, data) => {
    logger.info(`[MEDICAL] Patient action: ${action}`, {
      ...data,
      category: 'patient_action',
      timestamp: new Date().toISOString()
    });
  },
  
  urgencyAlert: (sessionId, urgencyScore, data) => {
    logger.warn(`[URGENCY] High urgency detected: ${urgencyScore}/10`, {
      sessionId,
      urgencyScore,
      ...data,
      category: 'urgency_alert',
      timestamp: new Date().toISOString()
    });
  },
  
  doctorNotification: (type, data) => {
    logger.info(`[NOTIFICATION] Doctor notification: ${type}`, {
      ...data,
      category: 'doctor_notification',
      timestamp: new Date().toISOString()
    });
  },
  
  aiResponse: (sessionId, processingTime, data) => {
    logger.info('[AI] Response generated', {
      sessionId,
      processingTime,
      ...data,
      category: 'ai_response',
      timestamp: new Date().toISOString()
    });
  },
  
  securityAlert: (event, data) => {
    logger.error(`[SECURITY] Security alert: ${event}`, {
      ...data,
      category: 'security_alert',
      timestamp: new Date().toISOString()
    });
  },
  
  performanceMetric: (metric, value, data) => {
    logger.info(`[PERFORMANCE] ${metric}: ${value}`, {
      metric,
      value,
      ...data,
      category: 'performance',
      timestamp: new Date().toISOString()
    });
  }
};

// Add request tracing
logger.trace = (requestId, message, data = {}) => {
  logger.debug(`[${requestId}] ${message}`, {
    ...data,
    requestId,
    category: 'trace'
  });
};

// Health check logging
logger.health = {
  system: (component, status, data) => {
    const level = status === 'healthy' ? 'info' : 'warn';
    logger[level](`[HEALTH] ${component}: ${status}`, {
      component,
      status,
      ...data,
      category: 'health_check',
      timestamp: new Date().toISOString()
    });
  }
};

// Database logging
logger.db = {
  connection: (database, status, data) => {
    const level = status === 'connected' ? 'info' : 'error';
    logger[level](`[DATABASE] ${database}: ${status}`, {
      database,
      status,
      ...data,
      category: 'database',
      timestamp: new Date().toISOString()
    });
  },
  
  query: (operation, collection, duration, data) => {
    logger.debug(`[DB_QUERY] ${operation} on ${collection}`, {
      operation,
      collection,
      duration,
      ...data,
      category: 'db_query'
    });
  }
};

// WebSocket logging
logger.socket = {
  connection: (socketId, action, data) => {
    logger.info(`[SOCKET] ${action}`, {
      socketId,
      action,
      ...data,
      category: 'socket',
      timestamp: new Date().toISOString()
    });
  },
  
  message: (socketId, event, data) => {
    logger.debug(`[SOCKET] Message: ${event}`, {
      socketId,
      event,
      ...data,
      category: 'socket_message'
    });
  }
};

// Error handling for uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

// Log startup information
if (process.env.NODE_ENV !== 'test') {
  logger.info('PulseAI Logger initialized', {
    environment: process.env.NODE_ENV || 'development',
    logLevel: logger.level,
    transports: transports.map(t => t.constructor.name),
    version: process.env.npm_package_version || '1.0.0'
  });
}

module.exports = logger;
