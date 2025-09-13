const logger = require('../../utils/logger');
const MedicalDataService = require('../data/MedicalDataService');
const AnalyticsEngine = require('../analytics/AnalyticsEngine');
const SimpleNotificationOrchestrator = require('../notification/SimpleNotificationOrchestrator');

class ConversationManager {
  constructor() {
    this.activeConversations = new Map();
    this.conversationStore = new Map(); // In-memory storage for conversations
    this.medicalDataService = new MedicalDataService();
    this.analytics = new AnalyticsEngine();
    this.notifications = new SimpleNotificationOrchestrator();
    
    this.stateTransitions = {
      'GREETING': ['BASIC_INFO'],
      'BASIC_INFO': ['SYMPTOM_COLLECTION'],
      'SYMPTOM_COLLECTION': ['FOLLOW_UP_QUESTIONS'],
      'FOLLOW_UP_QUESTIONS': ['FOLLOW_UP_QUESTIONS', 'URGENCY_ASSESSMENT', 'SUMMARY'],
      'URGENCY_ASSESSMENT': ['SUMMARY', 'COMPLETED'],
      'SUMMARY': ['COMPLETED'],
      'COMPLETED': []
    };

    this.phaseWeights = {
      'GREETING': 0.1,
      'BASIC_INFO': 0.2,
      'SYMPTOM_COLLECTION': 0.4,
      'FOLLOW_UP_QUESTIONS': 0.7,
      'URGENCY_ASSESSMENT': 0.9,
      'SUMMARY': 0.95,
      'COMPLETED': 1.0
    };
  }

  async getOrCreateConversation(sessionId, patientInfo = {}) {
    try {
      // Check if conversation exists in memory store
      let conversation = this.conversationStore.get(sessionId);
      
      if (!conversation) {
        // Create new conversation in memory
        conversation = {
          sessionId,
          state: 'GREETING',
          patientData: {
            socketId: patientInfo.socketId,
            userAgent: patientInfo.userAgent,
            ipAddress: patientInfo.ipAddress,
            connectedAt: patientInfo.connectedAt || new Date(),
            ...patientInfo
          },
          collectedSymptoms: [],
          responses: [],
          askedQuestions: [], // Track which questions have been asked
          urgencyScore: 0,
          riskFactors: [],
          metadata: {
            startedAt: new Date(),
            userAgent: patientInfo.userAgent,
            ipAddress: patientInfo.ipAddress,
            estimatedCompletionTime: this.calculateEstimatedTime({})
          },
          analytics: {
            messageCount: 0,
            averageResponseTime: 0,
            completionRate: 0
          },
          createdAt: new Date(),
          updatedAt: new Date()
        };

        // Store in memory
        this.conversationStore.set(sessionId, conversation);
        
        // Track conversation start in analytics
        await this.analytics.trackConversationStart(sessionId, patientInfo);
        
        logger.info('New conversation created (in-memory)', {
          sessionId,
          patientInfo: patientInfo
        });
      } else {
        // Update connection info if patient reconnects
        if (patientInfo.socketId) {
          conversation.patientData.socketId = patientInfo.socketId;
          conversation.patientData.reconnectedAt = new Date();
          conversation.updatedAt = new Date();
        }
        
        logger.info('Existing conversation retrieved (in-memory)', {
          sessionId,
          state: conversation.state,
          urgencyScore: conversation.urgencyScore
        });
      }

      // Cache in active conversations for quick access
      this.activeConversations.set(sessionId, conversation);
      
      return conversation;

    } catch (error) {
      logger.error('Error getting/creating conversation:', error);
      throw error;
    }
  }

  // Helper method to save conversation in memory
  saveConversation(conversation) {
    if (conversation && conversation.sessionId) {
      conversation.updatedAt = new Date();
      this.conversationStore.set(conversation.sessionId, conversation);
      this.activeConversations.set(conversation.sessionId, conversation);
    }
  }

  async getConversation(sessionId) {
    try {
      // Check memory cache first
      if (this.activeConversations.has(sessionId)) {
        return this.activeConversations.get(sessionId);
      }

      // Retrieve from memory store
      const conversation = this.conversationStore.get(sessionId);
      
      if (conversation) {
        this.activeConversations.set(sessionId, conversation);
      }
      
      return conversation;

    } catch (error) {
      logger.error('Error retrieving conversation:', error);
      throw error;
    }
  }

  async addUserMessage(sessionId, messageData) {
    try {
      const conversation = await this.getConversation(sessionId);
      if (!conversation) {
        throw new Error('Conversation not found');
      }

      // Add message to responses array
      const response = {
        messageId: Date.now().toString(),
        type: 'user_input',
        content: messageData.content,
        messageType: messageData.type || 'text',
        timestamp: messageData.timestamp || new Date(),
        metadata: messageData.metadata || {}
      };

      conversation.responses.push(response);
      conversation.metadata.totalMessages = (conversation.metadata.totalMessages || 0) + 1;

      // Update analytics
      conversation.analytics.messageCount = conversation.responses.length;
      
      // Track message in analytics engine
      const responseTime = messageData.responseTime || 0;
      await this.analytics.trackMessage(sessionId, messageData.type || 'text', responseTime, messageData.content.length);

      this.saveConversation(conversation);

      logger.debug('User message added', {
        sessionId,
        messageLength: messageData.content.length,
        messageType: messageData.type
      });

      return response;

    } catch (error) {
      logger.error('Error adding user message:', error);
      throw error;
    }
  }

  async updatePatientData(sessionId, patientDataUpdates) {
    try {
      const conversation = await this.getConversation(sessionId);
      if (!conversation) {
        throw new Error('Conversation not found');
      }

      // Update patient data
      Object.assign(conversation.patientData, patientDataUpdates);
      conversation.updatedAt = new Date();

      this.saveConversation(conversation);

      logger.debug('Patient data updated', {
        sessionId,
        updates: Object.keys(patientDataUpdates)
      });

      return conversation;

    } catch (error) {
      logger.error('Error updating patient data:', error);
      throw error;
    }
  }

  async updateState(sessionId, newState, additionalData = {}) {
    try {
      const conversation = await this.getConversation(sessionId);
      if (!conversation) {
        throw new Error('Conversation not found');
      }

      // Validate state transition
      const currentState = conversation.state;
      const validTransitions = this.stateTransitions[currentState] || [];
      
      if (!validTransitions.includes(newState)) {
        logger.warn('Invalid state transition attempted', {
          sessionId,
          from: currentState,
          to: newState,
          validTransitions
        });
        return conversation;
      }

      // Update state
      const previousState = conversation.state;
      const transitionStartTime = Date.now();
      conversation.state = newState;
      
      // Update completion percentage
      conversation.analytics.completionRate = this.phaseWeights[newState] || 0;
      
      // Update estimated completion time
      conversation.metadata.estimatedCompletionTime = this.calculateEstimatedTime(conversation);
      
      // Track state transition in analytics
      const duration = Date.now() - transitionStartTime;
      await this.analytics.trackStateTransition(sessionId, previousState, newState, duration);
      
      // Add state change metadata
      if (!conversation.metadata.stateHistory) {
        conversation.metadata.stateHistory = [];
      }
      
      conversation.metadata.stateHistory.push({
        from: previousState,
        to: newState,
        timestamp: new Date(),
        trigger: additionalData.trigger || 'system',
        ...additionalData
      });

      // Mark as completed if final state
      if (newState === 'COMPLETED') {
        conversation.metadata.completedAt = new Date();
        conversation.analytics.completionRate = 1.0;
        
        const duration = conversation.metadata.completedAt - conversation.metadata.startedAt;
        conversation.metadata.actualDuration = Math.floor(duration / 1000); // in seconds
      }

      this.saveConversation(conversation);

      logger.info('Conversation state updated', {
        sessionId,
        from: previousState,
        to: newState,
        completionRate: conversation.analytics.completionRate
      });

      return conversation;

    } catch (error) {
      logger.error('Error updating conversation state:', error);
      throw error;
    }
  }

  async updatePatientData(sessionId, patientData) {
    try {
      const conversation = await this.getConversation(sessionId);
      if (!conversation) {
        throw new Error('Conversation not found');
      }

      // Merge new patient data
      conversation.patientData = {
        ...conversation.patientData,
        ...patientData,
        lastUpdated: new Date()
      };

      this.saveConversation(conversation);

      logger.debug('Patient data updated', {
        sessionId,
        updatedFields: Object.keys(patientData)
      });

      return conversation;

    } catch (error) {
      logger.error('Error updating patient data:', error);
      throw error;
    }
  }

  async addSymptom(sessionId, symptomData) {
    try {
      const conversation = await this.getConversation(sessionId);
      if (!conversation) {
        throw new Error('Conversation not found');
      }

      const symptom = {
        id: Date.now().toString(),
        name: symptomData.name,
        severity: symptomData.severity || 0,
        duration: symptomData.duration,
        onset: symptomData.onset,
        description: symptomData.description,
        triggers: symptomData.triggers || [],
        addedAt: new Date(),
        ...symptomData
      };

      conversation.collectedSymptoms.push(symptom);

      this.saveConversation(conversation);

      logger.info('Symptom added to conversation', {
        sessionId,
        symptomName: symptom.name,
        severity: symptom.severity
      });

      return symptom;

    } catch (error) {
      logger.error('Error adding symptom:', error);
      throw error;
    }
  }

  async updateSymptomSeverity(sessionId, symptomId, severity) {
    try {
      const conversation = await this.getConversation(sessionId);
      if (!conversation) {
        throw new Error('Conversation not found');
      }

      const symptom = conversation.collectedSymptoms.find(s => s.id === symptomId);
      if (!symptom) {
        throw new Error('Symptom not found');
      }

      symptom.severity = severity;
      symptom.lastUpdated = new Date();

      this.saveConversation(conversation);

      logger.debug('Symptom severity updated', {
        sessionId,
        symptomId,
        newSeverity: severity
      });

      return symptom;

    } catch (error) {
      logger.error('Error updating symptom severity:', error);
      throw error;
    }
  }

  async updateUrgency(sessionId, urgencyData) {
    try {
      const conversation = await this.getConversation(sessionId);
      if (!conversation) {
        throw new Error('Conversation not found');
      }

      // Update urgency score
      const previousScore = conversation.urgencyScore || 0;
      conversation.urgencyScore = urgencyData.urgencyScore || urgencyData.score || 0;
      
      // Update risk factors
      if (urgencyData.riskFactors) {
        conversation.riskFactors = urgencyData.riskFactors;
      }

      // Add urgency history
      if (!conversation.metadata.urgencyHistory) {
        conversation.metadata.urgencyHistory = [];
      }

      conversation.metadata.urgencyHistory.push({
        timestamp: new Date(),
        previousScore,
        newScore: conversation.urgencyScore,
        riskFactors: urgencyData.riskFactors || [],
        trigger: urgencyData.trigger || 'system_analysis'
      });

      this.saveConversation(conversation);

      logger.info('Conversation urgency updated', {
        sessionId,
        previousScore,
        newScore: conversation.urgencyScore,
        escalationRequired: urgencyData.escalationRequired
      });

      return conversation;

    } catch (error) {
      logger.error('Error updating urgency:', error);
      throw error;
    }
  }

  async getAnalytics(sessionId) {
    try {
      const conversation = await this.getConversation(sessionId);
      if (!conversation) {
        throw new Error('Conversation not found');
      }

      const now = new Date();
      const startTime = conversation.metadata.startedAt;
      const duration = now - startTime; // in milliseconds

      const analytics = {
        sessionId,
        duration: Math.floor(duration / 1000), // in seconds
        messagesCount: conversation.responses.length,
        symptomsCount: conversation.collectedSymptoms.length,
        urgencyScore: conversation.urgencyScore || 0,
        currentState: conversation.state,
        completionRate: conversation.analytics.completionRate || 0,
        estimatedTimeRemaining: conversation.metadata.estimatedCompletionTime || 0,
        averageResponseTime: this.calculateAverageResponseTime(conversation),
        stateProgression: this.calculateStateProgression(conversation),
        urgencyTrend: this.calculateUrgencyTrend(conversation)
      };

      // Update analytics in conversation
      conversation.analytics = {
        ...conversation.analytics,
        ...analytics,
        lastCalculated: now
      };

      this.saveConversation(conversation);

      return analytics;

    } catch (error) {
      logger.error('Error calculating analytics:', error);
      throw error;
    }
  }

  calculateEstimatedTime(conversation) {
    const baseTime = 10; // 10 minutes base time
    const symptomsMultiplier = (conversation.collectedSymptoms?.length || 0) * 2; // 2 min per symptom
    const urgencyReduction = (conversation.urgencyScore || 0) > 6 ? -3 : 0; // Fast-track urgent cases
    const stateBonus = this.getStateTimeBonus(conversation.state);
    
    return Math.max(3, baseTime + symptomsMultiplier + urgencyReduction - stateBonus);
  }

  getStateTimeBonus(state) {
    const bonuses = {
      'GREETING': 0,
      'BASIC_INFO': 2,
      'SYMPTOM_COLLECTION': 4,
      'FOLLOW_UP_QUESTIONS': 6,
      'URGENCY_ASSESSMENT': 8,
      'SUMMARY': 9,
      'COMPLETED': 10
    };
    
    return bonuses[state] || 0;
  }

  calculateAverageResponseTime(conversation) {
    if (!conversation.responses || conversation.responses.length < 2) {
      return 0;
    }

    let totalTime = 0;
    let validIntervals = 0;

    for (let i = 1; i < conversation.responses.length; i++) {
      const current = new Date(conversation.responses[i].timestamp);
      const previous = new Date(conversation.responses[i - 1].timestamp);
      const interval = current - previous;

      // Only count reasonable intervals (between 5 seconds and 10 minutes)
      if (interval >= 5000 && interval <= 600000) {
        totalTime += interval;
        validIntervals++;
      }
    }

    return validIntervals > 0 ? Math.floor(totalTime / validIntervals / 1000) : 0; // in seconds
  }

  calculateStateProgression(conversation) {
    const stateHistory = conversation.metadata.stateHistory || [];
    const totalStates = Object.keys(this.phaseWeights).length;
    const completedStates = stateHistory.length + 1; // +1 for current state
    
    return Math.min(completedStates / totalStates, 1.0);
  }

  calculateUrgencyTrend(conversation) {
    const urgencyHistory = conversation.metadata.urgencyHistory || [];
    
    if (urgencyHistory.length < 2) {
      return 'stable';
    }

    const recent = urgencyHistory.slice(-3); // Last 3 urgency updates
    let increasing = 0;
    let decreasing = 0;

    for (let i = 1; i < recent.length; i++) {
      if (recent[i].newScore > recent[i - 1].newScore) increasing++;
      if (recent[i].newScore < recent[i - 1].newScore) decreasing++;
    }

    if (increasing > decreasing) return 'increasing';
    if (decreasing > increasing) return 'decreasing';
    return 'stable';
  }

  // Clean up completed conversations from memory cache
  cleanupCompletedConversations() {
    const now = new Date();
    const cleanupThreshold = 60 * 60 * 1000; // 1 hour

    this.activeConversations.forEach((conversation, sessionId) => {
      if (conversation.state === 'COMPLETED' || 
          (conversation.metadata.completedAt && 
           now - conversation.metadata.completedAt > cleanupThreshold)) {
        this.activeConversations.delete(sessionId);
        logger.debug('Cleaned up completed conversation from cache', { sessionId });
      }
    });
  }

  // Get active conversation statistics
  getActiveConversationStats() {
    const stats = {
      totalActive: this.activeConversations.size,
      byState: {},
      byUrgency: { high: 0, medium: 0, low: 0 }
    };

    this.activeConversations.forEach(conversation => {
      // Count by state
      const state = conversation.state;
      stats.byState[state] = (stats.byState[state] || 0) + 1;

      // Count by urgency
      const urgency = conversation.urgencyScore || 0;
      if (urgency >= 7) stats.byUrgency.high++;
      else if (urgency >= 4) stats.byUrgency.medium++;
      else stats.byUrgency.low++;
    });

    return stats;
  }

  async addAskedQuestion(sessionId, questionData) {
    try {
      const conversation = await this.getConversation(sessionId);
      if (!conversation) {
        throw new Error('Conversation not found');
      }

      const askedQuestion = {
        question: questionData.question,
        category: questionData.category,
        timestamp: new Date(),
        questionId: Date.now().toString()
      };

      if (!conversation.askedQuestions) {
        conversation.askedQuestions = [];
      }

      conversation.askedQuestions.push(askedQuestion);
      conversation.updatedAt = new Date();
      
      this.saveConversation(conversation);
      
      logger.debug('Question added to conversation', { 
        sessionId, 
        question: questionData.question,
        category: questionData.category 
      });
      
      return conversation;
    } catch (error) {
      logger.error('Error adding asked question:', error);
      throw error;
    }
  }

  async clearConversation(sessionId) {
    try {
      // Remove from in-memory stores
      this.conversationStore.delete(sessionId);
      this.activeConversations.delete(sessionId);
      
      logger.info('Conversation cleared', { sessionId });
      return true;
    } catch (error) {
      logger.error('Error clearing conversation:', error);
      throw error;
    }
  }

  async clearAllConversations() {
    try {
      const clearedCount = this.conversationStore.size;
      this.conversationStore.clear();
      this.activeConversations.clear();
      
      logger.info('All conversations cleared', { clearedCount });
      return clearedCount;
    } catch (error) {
      logger.error('Error clearing all conversations:', error);
      throw error;
    }
  }

  // Analytics and reporting methods
  async getConversationAnalytics(sessionId) {
    try {
      return await this.analytics.getConversationAnalytics(sessionId);
    } catch (error) {
      logger.error('Error getting conversation analytics:', error);
      return null;
    }
  }

  async getSystemAnalytics() {
    try {
      return await this.analytics.getSystemDashboard();
    } catch (error) {
      logger.error('Error getting system analytics:', error);
      return null;
    }
  }

  async triggerNotifications(conversationData) {
    try {
      return await this.notifications.processPatientCompletion(conversationData);
    } catch (error) {
      logger.error('Error triggering notifications:', error);
      return { notificationSent: false, error: error.message };
    }
  }
}

module.exports = ConversationManager;
