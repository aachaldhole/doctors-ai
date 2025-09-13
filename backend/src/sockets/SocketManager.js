const ConversationOrchestrator = require('../services/ai/ConversationOrchestrator');
const ConversationManager = require('../services/conversation/ConversationManager');
const TelegramNotificationService = require('../services/notification/TelegramNotificationService');
const UrgencyProcessor = require('../services/ai/UrgencyProcessor');
const logger = require('../utils/logger');

class SocketManager {
  constructor(io) {
    this.io = io;
    this.activeConnections = new Map();
    this.conversationOrchestrator = new ConversationOrchestrator();
    this.conversationManager = new ConversationManager();
    this.notificationOrchestrator = new TelegramNotificationService();
    this.urgencyProcessor = new UrgencyProcessor();
    
    this.setupEventHandlers();
    this.startCleanupTimer();
  }

  setupEventHandlers() {
    this.io.on('connection', (socket) => {
      logger.info(`Medical assistant client connected: ${socket.id}`);
      
      // Join conversation
      socket.on('join_conversation', async (data) => {
        await this.handleJoinConversation(socket, data);
      });

      // Send message
      socket.on('send_message', async (data, callback) => {
        await this.handleMessage(socket, data, callback);
      });

      // Voice input
      socket.on('voice_input', async (data) => {
        await this.handleVoiceInput(socket, data);
      });

      // Update severity
      socket.on('update_severity', async (data) => {
        await this.handleSeverityUpdate(socket, data);
      });

      // Get conversation analytics
      socket.on('get_analytics', async (data) => {
        await this.handleGetAnalytics(socket, data);
      });

      // Clear conversation
      socket.on('clear_conversation', async (data) => {
        await this.handleClearConversation(socket, data);
      });

      // Heartbeat
      socket.on('ping', () => {
        socket.emit('pong');
        this.updateActivity(socket.id);
      });

      // Disconnect handler
      socket.on('disconnect', (reason) => {
        this.handleDisconnection(socket, reason);
      });

      // Error handler
      socket.on('error', (error) => {
        logger.error(`Socket error for ${socket.id}:`, error);
      });
    });
  }

  async handleJoinConversation(socket, { sessionId, patientInfo }) {
    try {
      const effectiveSessionId = sessionId || socket.id;
      
      // Create or get existing conversation
      const conversation = await this.conversationManager.getOrCreateConversation(
        effectiveSessionId,
        {
          ...patientInfo,
          socketId: socket.id,
          connectedAt: new Date(),
          userAgent: socket.handshake.headers['user-agent'],
          ipAddress: socket.handshake.address
        }
      );

      // Join socket room
      socket.join(effectiveSessionId);
      socket.sessionId = effectiveSessionId;

      // Track active connection
      this.activeConnections.set(socket.id, {
        sessionId: effectiveSessionId,
        joinedAt: new Date(),
        lastActivity: new Date(),
        conversation: conversation
      });

      // Send current conversation state
      socket.emit('conversation_state', {
        state: conversation.state,
        progress: this.calculateProgress(conversation),
        urgencyScore: conversation.urgencyScore || 0,
        estimatedTime: conversation.metadata?.estimatedCompletionTime
      });

      // Generate welcome message
      const welcomeResponse = await this.conversationOrchestrator.processConversationTurn(
        effectiveSessionId,
        'initial_greeting',
        conversation,
        { isNewConversation: true }
      );

      // Send welcome message
      socket.emit('ai_message', {
        message: welcomeResponse.message,
        timestamp: new Date(),
        category: 'greeting',
        metadata: welcomeResponse.metadata
      });

      logger.info(`Patient joined conversation: ${effectiveSessionId}`, {
        socketId: socket.id,
        patientInfo: patientInfo
      });

    } catch (error) {
      logger.error('Join conversation error:', error);
      socket.emit('error', { 
        message: 'Failed to join conversation',
        code: 'JOIN_CONVERSATION_ERROR'
      });
    }
  }

  async handleMessage(socket, { message, messageType = 'text', metadata = {} }, callback = null) {
    try {
      const sessionId = socket.sessionId || socket.id;
      
      // Get or create conversation if it doesn't exist
      let conversation = await this.conversationManager.getConversation(sessionId);
      if (!conversation) {
        logger.info('Creating conversation for message (auto-join)', { sessionId, socketId: socket.id });
        
        // Auto-create conversation with basic info
        conversation = await this.conversationManager.getOrCreateConversation(sessionId, {
          socketId: socket.id,
          connectedAt: new Date(),
          userAgent: socket.handshake.headers['user-agent'],
          ipAddress: socket.handshake.address,
          autoCreated: true
        });
        
        // Set session ID on socket
        socket.sessionId = sessionId;
        socket.join(sessionId);
        
        // Track connection
        this.activeConnections.set(socket.id, {
          sessionId,
          connectedAt: new Date(),
          lastActivity: new Date()
        });
      }

      // Update activity
      this.updateActivity(socket.id);

      // Add user message to conversation
      await this.conversationManager.addUserMessage(sessionId, {
        content: message,
        type: messageType,
        timestamp: new Date(),
        metadata
      });

      // Show typing indicator
      socket.emit('ai_typing', true);

      // Process with AI orchestrator
      const response = await this.conversationOrchestrator.processConversationTurn(
        sessionId,
        message,
        conversation,
        { messageType, metadata }
      );

      // Update conversation state if needed
      if (response.stateChange) {
        await this.conversationManager.updateState(sessionId, response.stateChange);
      }

      // Check if basic info was extracted and update patient data
      if (conversation.state === 'BASIC_INFO' && response.nextAction?.type === 'collect_symptoms') {
        // Basic info was just completed, get the updated conversation
        const updatedConversation = await this.conversationManager.getConversation(sessionId);
        logger.info('Basic information collected', {
          sessionId,
          name: updatedConversation.patientData?.name,
          email: updatedConversation.patientData?.email
        });
      }

      // Check if a symptom was identified and add it to collected symptoms
      if (response.nextAction?.type === 'start_follow_up_questions' && response.nextAction?.symptom) {
        await this.conversationManager.addSymptom(sessionId, {
          name: response.nextAction.symptom,
          timestamp: new Date(),
          source: 'patient_input'
        });
        
        logger.info('Symptom identified and added', {
          sessionId,
          symptom: response.nextAction.symptom
        });
      }

      // Process urgency update
      if (response.urgencyUpdate) {
        await this.processUrgencyUpdate(sessionId, response.urgencyUpdate);
        
        // Send urgency update to client
        socket.emit('urgency_update', {
          urgencyScore: response.urgencyUpdate.urgencyScore,
          riskFactors: response.urgencyUpdate.riskFactors,
          escalationRequired: response.urgencyUpdate.escalationRequired
        });
      }

      // Stop typing indicator
      socket.emit('ai_typing', false);

      // Track asked question if there's one in the response
      if (response.nextAction?.question) {
        await this.conversationManager.addAskedQuestion(sessionId, {
          // Store original question for filtering, but keep enhanced for display
          question: response.nextAction.question.originalQuestion || response.nextAction.question.question || response.nextAction.question,
          category: response.nextAction.category || 'general'
        });
      }

      // Send AI response
      socket.emit('ai_message', {
        message: response.message,
        timestamp: new Date(),
        category: response.nextAction?.category || 'general',
        nextQuestion: response.nextAction?.question,
        metadata: response.metadata
      });

      // Update conversation state
      const updatedConversation = await this.conversationManager.getConversation(sessionId);
      socket.emit('conversation_state', {
        state: updatedConversation.state,
        progress: this.calculateProgress(updatedConversation),
        urgencyScore: updatedConversation.urgencyScore || 0,
        estimatedTime: updatedConversation.metadata?.estimatedCompletionTime
      });

      // Check if conversation is completed (COMPLETED state) or finished (SUMMARY state)
      if (updatedConversation.state === 'COMPLETED' || updatedConversation.state === 'SUMMARY') {
        await this.handleCompletedConversation(sessionId, updatedConversation);
        
        // Auto-transition SUMMARY to COMPLETED after sending notifications
        if (updatedConversation.state === 'SUMMARY') {
          updatedConversation.state = 'COMPLETED';
          await this.conversationManager.updateState(sessionId, 'COMPLETED', {
            autoCompleted: true,
            completedAt: new Date()
          });
          
          // Emit the final completion state
          socket.emit('conversation_state', {
            state: 'COMPLETED',
            progress: 1.0,
            urgencyScore: updatedConversation.urgencyScore || 0,
            completed: true
          });
          
          logger.info('Conversation auto-completed after summary', { sessionId });
        }
      }

      logger.info(`Message processed for session: ${sessionId}`, {
        messageLength: message.length,
        responseGenerated: !!response.message,
        urgencyScore: response.urgencyUpdate?.urgencyScore || 0
      });

      // Send acknowledgment to frontend
      if (callback && typeof callback === 'function') {
        callback({
          success: true,
          messageId: Date.now().toString(),
          timestamp: new Date().toISOString(),
          processed: true
        });
      }

    } catch (error) {
      logger.error('Message handling error:', error);
      socket.emit('ai_typing', false);
      socket.emit('error', { 
        message: 'Failed to process message',
        code: 'MESSAGE_PROCESSING_ERROR'
      });

      // Send error acknowledgment to frontend
      if (callback && typeof callback === 'function') {
        callback({
          success: false,
          error: error.message,
          code: 'MESSAGE_PROCESSING_ERROR',
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  async handleVoiceInput(socket, { audioData, duration, confidence }) {
    try {
      const sessionId = socket.sessionId;
      if (!sessionId) {
        throw new Error('No active session');
      }

      // Process voice input (in a real implementation, you'd use speech-to-text)
      // For now, we'll simulate transcript processing
      const transcript = audioData; // In real implementation, convert audio to text

      // Emit transcript back to client
      socket.emit('voice_transcript', {
        transcript,
        confidence: confidence || 0.9,
        duration
      });

      // Process as regular message if confidence is high enough
      if ((confidence || 0.9) > 0.8) {
        await this.handleMessage(socket, { 
          message: transcript, 
          messageType: 'voice',
          metadata: { confidence, duration }
        });
      } else {
        socket.emit('voice_clarification_needed', {
          partialTranscript: transcript,
          confidence: confidence || 0
        });
      }

      this.updateActivity(socket.id);

    } catch (error) {
      logger.error('Voice input error:', error);
      socket.emit('error', { 
        message: 'Voice processing failed',
        code: 'VOICE_PROCESSING_ERROR'
      });
    }
  }

  async handleSeverityUpdate(socket, { symptomId, severity }) {
    try {
      const sessionId = socket.sessionId;
      if (!sessionId) {
        throw new Error('No active session');
      }

      // Update symptom severity
      await this.conversationManager.updateSymptomSeverity(sessionId, symptomId, severity);

      // Recalculate urgency
      const conversation = await this.conversationManager.getConversation(sessionId);
      const urgencyUpdate = await this.urgencyProcessor.calculateUrgency(conversation);

      // Send updated urgency
      socket.emit('urgency_update', urgencyUpdate);

      this.updateActivity(socket.id);

      logger.info(`Severity updated for session: ${sessionId}`, {
        symptomId,
        severity,
        newUrgencyScore: urgencyUpdate.urgencyScore
      });

    } catch (error) {
      logger.error('Severity update error:', error);
      socket.emit('error', { 
        message: 'Failed to update severity',
        code: 'SEVERITY_UPDATE_ERROR'
      });
    }
  }

  async handleGetAnalytics(socket, { sessionId }) {
    try {
      const effectiveSessionId = sessionId || socket.sessionId;
      if (!effectiveSessionId) {
        throw new Error('No session specified');
      }

      const analytics = await this.conversationManager.getAnalytics(effectiveSessionId);
      
      socket.emit('conversation_analytics', analytics);

      this.updateActivity(socket.id);

    } catch (error) {
      logger.error('Analytics error:', error);
      socket.emit('error', { 
        message: 'Failed to get analytics',
        code: 'ANALYTICS_ERROR'
      });
    }
  }

  async processUrgencyUpdate(sessionId, urgencyUpdate) {
    try {
      // Update conversation with urgency data
      await this.conversationManager.updateUrgency(sessionId, urgencyUpdate);

      // If high urgency, trigger notifications
      if (urgencyUpdate.escalationRequired) {
        await this.notificationOrchestrator.processUrgentCase(sessionId, urgencyUpdate);
      }

    } catch (error) {
      logger.error('Urgency processing error:', error);
    }
  }

  async handleCompletedConversation(sessionId, conversation) {
    try {
      // Process notifications
      const notificationResult = await this.notificationOrchestrator.processPatientCompletion({
        sessionId,
        patientData: conversation.patientData,
        collectedSymptoms: conversation.collectedSymptoms || [],
        responses: conversation.responses || [],
        urgencyScore: conversation.urgencyScore || 0,
        urgencyLevel: this.getUrgencyLevel(conversation.urgencyScore || 0),
        contributingFactors: this.getContributingFactors(conversation)
      });

      // Notify client of completion
      this.io.to(sessionId).emit('conversation_completed', {
        notificationSent: notificationResult.notificationSent,
        appointmentScheduled: notificationResult.appointmentScheduled,
        estimatedResponseTime: notificationResult.estimatedResponseTime,
        urgencyLevel: notificationResult.urgencyLevel
      });

      logger.info(`Conversation completed: ${sessionId}`, {
        urgencyScore: conversation.urgencyScore,
        symptomsCount: conversation.collectedSymptoms?.length || 0,
        notificationSent: notificationResult.notificationSent
      });

    } catch (error) {
      logger.error('Completed conversation handling error:', error);
    }
  }

  calculateProgress(conversation) {
    const stateWeights = {
      'GREETING': 0.1,
      'BASIC_INFO': 0.2,
      'SYMPTOM_COLLECTION': 0.4,
      'FOLLOW_UP_QUESTIONS': 0.7,
      'URGENCY_ASSESSMENT': 0.9,
      'SUMMARY': 0.95,
      'COMPLETED': 1.0
    };

    return stateWeights[conversation.state] || 0;
  }

  getUrgencyLevel(urgencyScore) {
    if (urgencyScore >= 8) return 'critical';
    if (urgencyScore >= 6) return 'high';
    if (urgencyScore >= 4) return 'moderate';
    if (urgencyScore >= 2) return 'low';
    return 'minimal';
  }

  getContributingFactors(conversation) {
    const factors = [];
    
    // Check for high-urgency symptoms
    if (conversation.collectedSymptoms) {
      conversation.collectedSymptoms.forEach(symptom => {
        if (symptom.severity && symptom.severity >= 7) {
          factors.push({
            type: 'symptom',
            description: `High severity ${symptom.name} (${symptom.severity}/10)`,
            impact: 'high'
          });
        }
      });
    }

    // Check for concerning responses
    if (conversation.responses) {
      conversation.responses.forEach(response => {
        if (response.category === 'red_flags' && response.answer && 
            response.answer.toLowerCase().includes('severe')) {
          factors.push({
            type: 'response',
            description: `Red flag response in ${response.category}`,
            impact: 'high'
          });
        }
      });
    }

    return factors;
  }

  async handleClearConversation(socket, { sessionId }) {
    try {
      const effectiveSessionId = sessionId || socket.sessionId || socket.id;
      
      // Clear conversation from backend
      await this.conversationManager.clearConversation(effectiveSessionId);
      
      // Emit confirmation
      socket.emit('conversation_cleared', {
        success: true,
        sessionId: effectiveSessionId,
        timestamp: new Date().toISOString()
      });
      
      logger.info('Conversation cleared via socket', { 
        sessionId: effectiveSessionId,
        socketId: socket.id 
      });
      
    } catch (error) {
      logger.error('Error clearing conversation via socket:', error);
      socket.emit('conversation_cleared', {
        success: false,
        error: error.message,
        timestamp: new Date().toISOString()
      });
    }
  }

  updateActivity(socketId) {
    const connection = this.activeConnections.get(socketId);
    if (connection) {
      connection.lastActivity = new Date();
    }
  }

  handleDisconnection(socket, reason) {
    logger.info(`Client disconnected: ${socket.id}`, { reason });
    this.activeConnections.delete(socket.id);
  }

  // Cleanup inactive connections
  startCleanupTimer() {
    setInterval(() => {
      const now = new Date();
      const timeout = 30 * 60 * 1000; // 30 minutes

      this.activeConnections.forEach((connection, socketId) => {
        if (now - connection.lastActivity > timeout) {
          const socket = this.io.sockets.sockets.get(socketId);
          if (socket) {
            socket.emit('session_timeout');
            socket.disconnect();
          }
          this.activeConnections.delete(socketId);
        }
      });
    }, 5 * 60 * 1000); // Check every 5 minutes
  }

  // Get connection statistics
  getConnectionStats() {
    return {
      activeConnections: this.activeConnections.size,
      connections: Array.from(this.activeConnections.values()).map(conn => ({
        sessionId: conn.sessionId,
        joinedAt: conn.joinedAt,
        lastActivity: conn.lastActivity,
        duration: new Date() - conn.joinedAt
      }))
    };
  }
}

module.exports = SocketManager;
