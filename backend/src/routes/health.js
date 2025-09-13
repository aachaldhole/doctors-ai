const express = require('express');
const database = require('../config/database');
const MedicalDataService = require('../services/data/MedicalDataService');
const logger = require('../utils/logger');

const router = express.Router();

// Health check endpoint
router.get('/', async (req, res) => {
  try {
    const healthCheck = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || 'development',
      version: process.env.npm_package_version || '1.0.0',
      services: {}
    };

    // Check Medical Data Service
    try {
      const medicalDataService = new MedicalDataService();
      const stats = medicalDataService.getDatasetStats();
      
      healthCheck.services.medicalData = {
        status: stats.totalSymptoms > 0 ? 'loaded' : 'empty',
        totalSymptoms: stats.totalSymptoms,
        totalQuestions: stats.totalQuestions,
        dataSource: 'JSON file',
        message: 'Medical dataset operational'
      };
    } catch (error) {
      healthCheck.services.medicalData = {
        status: 'error',
        error: error.message
      };
      healthCheck.status = 'degraded';
    }

    // Check cache system (in-memory)
    try {
      // Test cache functionality
      await database.cacheSet('health_test', 'ok', 5);
      const testValue = await database.cacheGet('health_test');
      
      healthCheck.services.cache = {
        status: testValue === 'ok' ? 'healthy' : 'degraded',
        type: 'memory',
        message: 'In-memory cache operational'
      };
      
      await database.cacheDel('health_test');
    } catch (error) {
      healthCheck.services.cache = {
        status: 'error',
        error: error.message
      };
      healthCheck.status = 'degraded';
    }

    // Check memory usage
    const memoryUsage = process.memoryUsage();
    healthCheck.system = {
      memory: {
        rss: `${Math.round(memoryUsage.rss / 1024 / 1024)} MB`,
        heapTotal: `${Math.round(memoryUsage.heapTotal / 1024 / 1024)} MB`,
        heapUsed: `${Math.round(memoryUsage.heapUsed / 1024 / 1024)} MB`,
        external: `${Math.round(memoryUsage.external / 1024 / 1024)} MB`
      },
      uptime: `${Math.round(process.uptime())} seconds`,
      pid: process.pid,
      platform: process.platform,
      nodeVersion: process.version
    };

    // Determine overall status
    const hasErrors = Object.values(healthCheck.services).some(
      service => service.status === 'error'
    );

    if (hasErrors) {
      healthCheck.status = 'unhealthy';
    }

    const statusCode = healthCheck.status === 'healthy' ? 200 : 
                      healthCheck.status === 'degraded' ? 200 : 503;

    // Log health check
    logger.health.system('api', healthCheck.status, {
      services: Object.keys(healthCheck.services),
      uptime: healthCheck.uptime
    });

    res.status(statusCode).json(healthCheck);

  } catch (error) {
    logger.error('Health check error:', error);
    
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: 'Health check failed',
      message: error.message
    });
  }
});

// Detailed health check for monitoring systems
router.get('/detailed', async (req, res) => {
  try {
    const detailed = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      checks: {}
    };

    // Database connectivity
    detailed.checks.database = await checkDatabase();
    
    // Cache connectivity  
    detailed.checks.cache = await checkCache();
    
    // External services
    detailed.checks.services = await checkExternalServices();
    
    // System resources
    detailed.checks.system = checkSystemResources();

    // Determine overall status
    const allChecks = Object.values(detailed.checks);
    if (allChecks.some(check => check.status === 'unhealthy')) {
      detailed.status = 'unhealthy';
    } else if (allChecks.some(check => check.status === 'degraded')) {
      detailed.status = 'degraded';
    }

    const statusCode = detailed.status === 'healthy' ? 200 : 503;
    res.status(statusCode).json(detailed);

  } catch (error) {
    logger.error('Detailed health check error:', error);
    res.status(503).json({
      status: 'unhealthy',
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Readiness probe for Kubernetes
router.get('/ready', async (req, res) => {
  try {
    // Check if application is ready to serve traffic
    const mongoReady = mongoose.connection.readyState === 1;
    
    if (mongoReady) {
      res.status(200).json({
        ready: true,
        timestamp: new Date().toISOString()
      });
    } else {
      res.status(503).json({
        ready: false,
        reason: 'Database not connected',
        timestamp: new Date().toISOString()
      });
    }
  } catch (error) {
    res.status(503).json({
      ready: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Liveness probe for Kubernetes
router.get('/live', (req, res) => {
  res.status(200).json({
    alive: true,
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Helper functions
async function checkDatabase() {
  try {
    const state = mongoose.connection.readyState;
    if (state === 1) {
      // Test with a simple query
      await mongoose.connection.db.admin().ping();
      return {
        status: 'healthy',
        connection: 'connected',
        latency: 'low'
      };
    } else {
      return {
        status: 'unhealthy',
        connection: 'disconnected',
        readyState: state
      };
    }
  } catch (error) {
    return {
      status: 'unhealthy',
      error: error.message
    };
  }
}

async function checkCache() {
  try {
    const start = Date.now();
    
    // Test cache operations
    await database.cacheSet('cache_test', { test: true }, 5);
    const testResult = await database.cacheGet('cache_test');
    await database.cacheDel('cache_test');
    
    const latency = Date.now() - start;

    return {
      status: testResult?.test === true ? 'healthy' : 'degraded',
      type: 'in-memory',
      latency: `${latency}ms`,
      message: 'Memory cache operational'
    };
  } catch (error) {
    return {
      status: 'unhealthy',
      error: error.message
    };
  }
}

async function checkExternalServices() {
  const services = {
    telegram: checkTelegramService(),
    email: checkEmailService(),
    calendar: checkCalendarService(),
    sms: checkSMSService()
  };

  return services;
}

function checkTelegramService() {
  return {
    status: process.env.TELEGRAM_BOT_TOKEN ? 'configured' : 'not_configured',
    simulated: !process.env.TELEGRAM_BOT_TOKEN
  };
}

function checkEmailService() {
  return {
    status: process.env.SMTP_USER && process.env.SMTP_PASS ? 'configured' : 'not_configured',
    simulated: !(process.env.SMTP_USER && process.env.SMTP_PASS)
  };
}

function checkCalendarService() {
  return {
    status: process.env.GOOGLE_CALENDAR_CREDENTIALS ? 'configured' : 'not_configured',
    simulated: !process.env.GOOGLE_CALENDAR_CREDENTIALS
  };
}

function checkSMSService() {
  return {
    status: process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN ? 'configured' : 'not_configured',
    simulated: !(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN)
  };
}

function checkSystemResources() {
  const memoryUsage = process.memoryUsage();
  const memoryUsedMB = memoryUsage.heapUsed / 1024 / 1024;
  const memoryTotalMB = memoryUsage.heapTotal / 1024 / 1024;
  const memoryPercentage = (memoryUsedMB / memoryTotalMB) * 100;

  return {
    status: memoryPercentage > 90 ? 'degraded' : 'healthy',
    memory: {
      used: `${Math.round(memoryUsedMB)} MB`,
      total: `${Math.round(memoryTotalMB)} MB`,
      percentage: `${Math.round(memoryPercentage)}%`
    },
    uptime: `${Math.round(process.uptime())} seconds`,
    cpu: {
      loadAverage: process.platform !== 'win32' ? require('os').loadavg() : null,
      platform: process.platform,
      nodeVersion: process.version
    }
  };
}

module.exports = router;
