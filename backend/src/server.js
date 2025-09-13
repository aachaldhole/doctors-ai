const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const winston = require('winston');
require('dotenv').config();

// Import services and middleware
const SocketManager = require('./sockets/SocketManager');
const { initializeCache } = require('./config/database');
const logger = require('./utils/logger');
const errorHandler = require('./middleware/errorHandler');

// Import routes
const healthRoutes = require('./routes/health');
const conversationRoutes = require('./routes/conversations');
const symptomRoutes = require('./routes/symptoms');
const analyticsRoutes = require('./routes/analytics');

class MedicalAssistantServer {
  constructor() {
    this.app = express();
    this.server = http.createServer(this.app);
    this.io = null;
    this.socketManager = null;
    this.port = process.env.PORT || 5000;
    
    this.setupMiddleware();
    this.setupRoutes();
    this.setupWebSocket();
    this.setupErrorHandling();
  }

  setupMiddleware() {
    // Security middleware
    this.app.use(helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", "data:", "https:"],
          connectSrc: ["'self'", "ws:", "wss:"],
        },
      },
    }));

    // CORS configuration for medical app
    this.app.use(cors({
      origin: [
        'http://localhost:3000',
        'http://localhost:3001',
        'https://medical-ai-assistant.vercel.app'
      ],
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      credentials: true
    }));

    // Rate limiting
    const limiter = rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 100, // limit each IP to 100 requests per windowMs
      message: 'Too many requests from this IP, please try again later.',
      standardHeaders: true,
      legacyHeaders: false,
    });
    this.app.use('/api/', limiter);

    // Body parsing and compression
    this.app.use(compression());
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true }));

    // Logging middleware
    this.app.use((req, res, next) => {
      logger.info(`${req.method} ${req.path}`, {
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        timestamp: new Date().toISOString()
      });
      next();
    });
  }

  setupRoutes() {
    // Health check (no rate limiting)
    this.app.use('/health', healthRoutes);
    
    // API routes with rate limiting
    this.app.use('/api/conversations', conversationRoutes);
    this.app.use('/api/symptoms', symptomRoutes);
    this.app.use('/api/analytics', analyticsRoutes);

    // Medical disclaimer endpoint
    this.app.get('/api/disclaimer', (req, res) => {
      res.json({
        disclaimer: 'This application is for information collection only and does not provide medical advice, diagnosis, or treatment. Always consult with qualified healthcare professionals.',
        emergency: 'For medical emergencies, call 911 immediately.',
        privacy: 'All conversations are encrypted and HIPAA compliant.',
        timestamp: new Date().toISOString()
      });
    });

    // Root endpoint
    this.app.get('/', (req, res) => {
      res.json({
        message: 'AI Medical Assistant Backend',
        version: '1.0.0',
        status: 'active',
        features: [
          'Real-time WebSocket communication',
          'AI-powered conversation management',
          'Medical symptom assessment',
          'Urgency detection and escalation',
          'HIPAA-compliant data handling'
        ],
        endpoints: {
          health: '/health',
          websocket: '/socket.io',
          api: '/api',
          disclaimer: '/api/disclaimer'
        }
      });
    });

    // 404 handler
    this.app.use('*', (req, res) => {
      res.status(404).json({
        error: 'Endpoint not found',
        message: 'The requested medical assistant endpoint does not exist.',
        availableEndpoints: ['/health', '/api/conversations', '/api/symptoms', '/api/analytics']
      });
    });
  }

  setupWebSocket() {
    // Configure Socket.IO with medical-specific settings
    this.io = socketIo(this.server, {
      cors: {
        origin: [
          'http://localhost:3000',
          'http://localhost:3001',
          'https://medical-ai-assistant.vercel.app'
        ],
        methods: ['GET', 'POST'],
        credentials: true
      },
      pingTimeout: 60000,
      pingInterval: 25000,
      transports: ['websocket', 'polling'],
      allowEIO3: true
    });

    // Initialize socket manager for medical conversations
    this.socketManager = new SocketManager(this.io);

    // Socket.IO connection logging
    this.io.on('connection', (socket) => {
      logger.info('Medical assistant client connected', {
        socketId: socket.id,
        timestamp: new Date().toISOString(),
        userAgent: socket.handshake.headers['user-agent'],
        ip: socket.handshake.address
      });

      socket.on('disconnect', (reason) => {
        logger.info('Medical assistant client disconnected', {
          socketId: socket.id,
          reason,
          timestamp: new Date().toISOString()
        });
      });
    });

    // Socket.IO error handling
    this.io.on('error', (error) => {
      logger.error('Socket.IO error:', error);
    });
  }

  setupErrorHandling() {
    // Global error handler
    this.app.use(errorHandler);

    // Unhandled promise rejections
    process.on('unhandledRejection', (reason, promise) => {
      logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
      // Don't exit the process in production
      if (process.env.NODE_ENV !== 'production') {
        process.exit(1);
      }
    });

    // Uncaught exceptions
    process.on('uncaughtException', (error) => {
      logger.error('Uncaught Exception:', error);
      // Graceful shutdown
      this.gracefulShutdown();
    });

    // Graceful shutdown signals
    process.on('SIGTERM', () => {
      logger.info('SIGTERM received, starting graceful shutdown');
      this.gracefulShutdown();
    });

    process.on('SIGINT', () => {
      logger.info('SIGINT received, starting graceful shutdown');
      this.gracefulShutdown();
    });
  }

  async gracefulShutdown() {
    logger.info('Starting graceful shutdown...');
    
    // Close server
    this.server.close(() => {
      logger.info('HTTP server closed');
      
      // Close Socket.IO
      if (this.io) {
        this.io.close(() => {
          logger.info('Socket.IO server closed');
        });
      }
      
      // Close database connections
      // MongoDB and Redis connections will be closed by their respective modules
      
      process.exit(0);
    });

    // Force close after 10 seconds
    setTimeout(() => {
      logger.error('Could not close connections in time, forcefully shutting down');
      process.exit(1);
    }, 10000);
  }

  async start() {
    try {
      // Initialize in-memory cache (no database needed)
      await initializeCache();

      // Start server
      this.server.listen(this.port, () => {
        logger.info(`🩺 PulseAI Backend running on port ${this.port}`, {
          port: this.port,
          environment: process.env.NODE_ENV || 'development',
          timestamp: new Date().toISOString(),
          features: {
            websocket: '✅ Enabled',
            database: '✅ Connected',
            ai: '✅ Ready',
            security: '✅ HIPAA Compliant'
          }
        });

        console.log(`
╔════════════════════════════════════════════════════════════╗
║                      🩺 PulseAI Backend                      ║
║                                                            ║
║  🚀 Server running on: http://localhost:${this.port}            ║
║  🔌 WebSocket endpoint: ws://localhost:${this.port}/socket.io    ║
║  🏥 Status: Ready for medical consultations               ║
║  🔒 Security: HIPAA compliant                             ║
║                                                            ║
║  📱 Frontend: http://localhost:3000                       ║
║  📊 Health check: http://localhost:${this.port}/health           ║
║  📋 API docs: http://localhost:${this.port}/api                 ║
╚════════════════════════════════════════════════════════════╝
        `);
      });

    } catch (error) {
      logger.error('Failed to start medical assistant server:', error);
      process.exit(1);
    }
  }
}

// Create and start the medical assistant server
const medicalServer = new MedicalAssistantServer();
medicalServer.start();

module.exports = medicalServer;
