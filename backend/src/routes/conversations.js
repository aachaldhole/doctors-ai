const express = require('express');
const ConversationManager = require('../services/conversation/ConversationManager');
const logger = require('../utils/logger');

const router = express.Router();
const conversationManager = new ConversationManager();

// Get conversation by session ID
router.get('/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    const conversation = await conversationManager.getConversation(sessionId);
    
    if (!conversation) {
      return res.status(404).json({
        success: false,
        error: 'Conversation not found'
      });
    }

    // Return sanitized conversation data
    const sanitizedConversation = {
      sessionId: conversation.sessionId,
      state: conversation.state,
      urgencyScore: conversation.urgencyScore,
      completionPercentage: conversation.completionPercentage,
      patientData: {
        name: conversation.patientData.name,
        email: conversation.patientData.email,
        age: conversation.patientData.age,
        gender: conversation.patientData.gender
      },
      symptoms: conversation.collectedSymptoms,
      analytics: conversation.analytics,
      metadata: {
        startedAt: conversation.metadata.startedAt,
        completedAt: conversation.metadata.completedAt,
        estimatedCompletionTime: conversation.metadata.estimatedCompletionTime
      }
    };

    res.json({
      success: true,
      data: sanitizedConversation
    });

  } catch (error) {
    logger.error('Error retrieving conversation:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve conversation'
    });
  }
});

// Get conversation summary
router.get('/:sessionId/summary', async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    const conversation = await conversationManager.getConversation(sessionId);
    
    if (!conversation) {
      return res.status(404).json({
        success: false,
        error: 'Conversation not found'
      });
    }

    const summary = conversation.getFormattedSummary();

    res.json({
      success: true,
      data: summary
    });

  } catch (error) {
    logger.error('Error generating conversation summary:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate conversation summary'
    });
  }
});

// Get conversation analytics
router.get('/:sessionId/analytics', async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    const analytics = await conversationManager.getAnalytics(sessionId);

    res.json({
      success: true,
      data: analytics
    });

  } catch (error) {
    logger.error('Error retrieving conversation analytics:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve conversation analytics'
    });
  }
});

// List conversations (with pagination and filtering)
router.get('/', async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      state,
      urgencyLevel,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    // Build query
    let query = {};
    
    if (state) {
      query.state = state;
    }
    
    if (urgencyLevel) {
      const urgencyRanges = {
        critical: { $gte: 8 },
        urgent: { $gte: 6, $lt: 8 },
        priority: { $gte: 4, $lt: 6 },
        standard: { $gte: 2, $lt: 4 },
        routine: { $lt: 2 }
      };
      
      if (urgencyRanges[urgencyLevel]) {
        query.urgencyScore = urgencyRanges[urgencyLevel];
      }
    }

    // Execute query with pagination
    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: { [sortBy]: sortOrder === 'desc' ? -1 : 1 },
      select: 'sessionId state urgencyScore patientData.name patientData.email collectedSymptoms analytics metadata.startedAt metadata.completedAt createdAt'
    };

    const result = await Conversation.paginate(query, options);

    res.json({
      success: true,
      data: {
        conversations: result.docs,
        pagination: {
          page: result.page,
          limit: result.limit,
          totalPages: result.totalPages,
          totalDocs: result.totalDocs,
          hasNextPage: result.hasNextPage,
          hasPrevPage: result.hasPrevPage
        }
      }
    });

  } catch (error) {
    logger.error('Error listing conversations:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve conversations'
    });
  }
});

// Get active conversations
router.get('/status/active', async (req, res) => {
  try {
    const activeConversations = await Conversation.findActiveConversations();
    
    const stats = conversationManager.getActiveConversationStats();

    res.json({
      success: true,
      data: {
        conversations: activeConversations.map(conv => ({
          sessionId: conv.sessionId,
          state: conv.state,
          urgencyScore: conv.urgencyScore,
          patientName: conv.patientData.name,
          startedAt: conv.metadata.startedAt,
          duration: conv.duration
        })),
        statistics: stats
      }
    });

  } catch (error) {
    logger.error('Error retrieving active conversations:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve active conversations'
    });
  }
});

// Get high urgency conversations
router.get('/status/urgent', async (req, res) => {
  try {
    const urgentConversations = await Conversation.findHighUrgencyConversations();

    res.json({
      success: true,
      data: urgentConversations.map(conv => ({
        sessionId: conv.sessionId,
        state: conv.state,
        urgencyScore: conv.urgencyScore,
        urgencyLevel: conv.urgencyLevel,
        patientData: {
          name: conv.patientData.name,
          email: conv.patientData.email,
          age: conv.patientData.age
        },
        symptoms: conv.collectedSymptoms.map(s => ({
          name: s.name,
          severity: s.severity
        })),
        riskFactors: conv.riskFactors.map(f => f.description),
        startedAt: conv.metadata.startedAt
      }))
    });

  } catch (error) {
    logger.error('Error retrieving urgent conversations:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve urgent conversations'
    });
  }
});

// Update conversation state (admin only)
router.patch('/:sessionId/state', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { state, trigger } = req.body;

    if (!state) {
      return res.status(400).json({
        success: false,
        error: 'State is required'
      });
    }

    const validStates = [
      'GREETING', 'BASIC_INFO', 'SYMPTOM_COLLECTION',
      'FOLLOW_UP_QUESTIONS', 'URGENCY_ASSESSMENT', 'SUMMARY', 'COMPLETED'
    ];

    if (!validStates.includes(state)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid state',
        validStates
      });
    }

    const conversation = await conversationManager.updateState(
      sessionId,
      state,
      { trigger: trigger || 'manual_admin', admin: true }
    );

    if (!conversation) {
      return res.status(404).json({
        success: false,
        error: 'Conversation not found'
      });
    }

    logger.info('Conversation state updated manually', {
      sessionId,
      newState: state,
      trigger,
      admin: true
    });

    res.json({
      success: true,
      data: {
        sessionId: conversation.sessionId,
        previousState: conversation.metadata.stateHistory.slice(-2, -1)[0]?.from,
        currentState: conversation.state,
        updatedAt: new Date().toISOString()
      }
    });

  } catch (error) {
    logger.error('Error updating conversation state:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update conversation state'
    });
  }
});

// Delete conversation (admin only - with confirmation)
router.delete('/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { confirm } = req.query;

    if (confirm !== 'true') {
      return res.status(400).json({
        success: false,
        error: 'Deletion requires confirmation parameter: ?confirm=true'
      });
    }

    const conversation = await Conversation.findOneAndDelete({ sessionId });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        error: 'Conversation not found'
      });
    }

    logger.warn('Conversation deleted', {
      sessionId,
      patientName: conversation.patientData.name,
      deletedAt: new Date().toISOString(),
      admin: true
    });

    res.json({
      success: true,
      message: 'Conversation deleted successfully',
      data: {
        sessionId,
        deletedAt: new Date().toISOString()
      }
    });

  } catch (error) {
    logger.error('Error deleting conversation:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete conversation'
    });
  }
});

// Export conversation data
router.get('/:sessionId/export', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { format = 'json' } = req.query;

    const conversation = await conversationManager.getConversation(sessionId);
    
    if (!conversation) {
      return res.status(404).json({
        success: false,
        error: 'Conversation not found'
      });
    }

    if (format === 'json') {
      const exportData = {
        ...conversation.getFormattedSummary(),
        fullData: {
          responses: conversation.responses,
          stateHistory: conversation.metadata.stateHistory,
          urgencyHistory: conversation.metadata.urgencyHistory,
          riskFactors: conversation.riskFactors,
          notifications: conversation.notifications
        },
        exportedAt: new Date().toISOString(),
        exportedBy: 'system'
      };

      res.setHeader('Content-Disposition', `attachment; filename="conversation-${sessionId}.json"`);
      res.setHeader('Content-Type', 'application/json');
      res.json(exportData);
    } else {
      res.status(400).json({
        success: false,
        error: 'Unsupported export format',
        supportedFormats: ['json']
      });
    }

  } catch (error) {
    logger.error('Error exporting conversation:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to export conversation'
    });
  }
});

module.exports = router;
