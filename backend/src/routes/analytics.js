const express = require('express');
const router = express.Router();
const ConversationManager = require('../services/conversation/ConversationManager');
const logger = require('../utils/logger');

// Initialize conversation manager for analytics access
const conversationManager = new ConversationManager();

/**
 * @route GET /api/analytics/dashboard
 * @desc Get system-wide analytics dashboard
 * @access Public (should be protected in production)
 */
router.get('/dashboard', async (req, res) => {
  try {
    const analytics = await conversationManager.getSystemAnalytics();
    
    if (!analytics) {
      return res.status(503).json({
        success: false,
        error: 'Analytics service unavailable'
      });
    }

    res.json({
      success: true,
      data: analytics,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('Error fetching analytics dashboard:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch analytics dashboard'
    });
  }
});

/**
 * @route GET /api/analytics/conversation/:sessionId
 * @desc Get analytics for a specific conversation
 * @access Public (should be protected in production)
 */
router.get('/conversation/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    const analytics = await conversationManager.getConversationAnalytics(sessionId);
    
    if (!analytics) {
      return res.status(404).json({
        success: false,
        error: 'Conversation analytics not found'
      });
    }

    res.json({
      success: true,
      data: analytics,
      sessionId,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('Error fetching conversation analytics:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch conversation analytics'
    });
  }
});

/**
 * @route GET /api/analytics/metrics
 * @desc Get real-time system metrics
 * @access Public (should be protected in production)
 */
router.get('/metrics', async (req, res) => {
  try {
    const systemAnalytics = await conversationManager.getSystemAnalytics();
    
    if (!systemAnalytics) {
      return res.status(503).json({
        success: false,
        error: 'Metrics service unavailable'
      });
    }

    // Extract just the key metrics for lightweight response
    const metrics = {
      activeConversations: systemAnalytics.realTime?.activeConversations || 0,
      totalConversations: systemAnalytics.overview?.totalConversations || 0,
      completionRate: systemAnalytics.overview?.completionRate || 0,
      avgResponseTime: systemAnalytics.overview?.avgResponseTime || 0,
      urgentCases: systemAnalytics.overview?.urgentCases || 0,
      systemLoad: systemAnalytics.realTime?.currentSystemLoad || { level: 'low' },
      uptime: process.uptime(),
      memoryUsage: {
        used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
        total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024)
      }
    };

    res.json({
      success: true,
      data: metrics,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('Error fetching system metrics:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch system metrics'
    });
  }
});

/**
 * @route GET /api/analytics/export
 * @desc Export analytics data for analysis
 * @access Public (should be protected in production)
 */
router.get('/export', async (req, res) => {
  try {
    const format = req.query.format || 'json';
    const timeRange = req.query.range || '24h'; // 1h, 24h, 7d, 30d
    
    // Get system analytics
    const analytics = await conversationManager.getSystemAnalytics();
    
    if (!analytics) {
      return res.status(503).json({
        success: false,
        error: 'Analytics export service unavailable'
      });
    }

    const exportData = {
      generatedAt: new Date().toISOString(),
      timeRange,
      analytics,
      systemInfo: {
        nodeVersion: process.version,
        platform: process.platform,
        uptime: process.uptime(),
        memoryUsage: process.memoryUsage()
      }
    };

    if (format === 'csv') {
      // Convert to CSV format
      const csv = convertAnalyticsToCSV(exportData);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename=analytics-${Date.now()}.csv`);
      res.send(csv);
    } else {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename=analytics-${Date.now()}.json`);
      res.json(exportData);
    }

  } catch (error) {
    logger.error('Error exporting analytics:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to export analytics'
    });
  }
});

/**
 * @route GET /api/analytics/symptoms
 * @desc Get symptom frequency and trends
 * @access Public (should be protected in production)
 */
router.get('/symptoms', async (req, res) => {
  try {
    const analytics = await conversationManager.getSystemAnalytics();
    
    if (!analytics || !analytics.trends) {
      return res.status(503).json({
        success: false,
        error: 'Symptom analytics service unavailable'
      });
    }

    const symptomData = {
      topSymptoms: analytics.trends.topSymptoms || [],
      totalSymptoms: analytics.trends.topSymptoms?.reduce((sum, s) => sum + s.count, 0) || 0,
      uniqueSymptoms: analytics.trends.topSymptoms?.length || 0,
      trending: analytics.trends.topSymptoms?.slice(0, 5) || []
    };

    res.json({
      success: true,
      data: symptomData,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('Error fetching symptom analytics:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch symptom analytics'
    });
  }
});

// Helper function to convert analytics to CSV
function convertAnalyticsToCSV(data) {
  const headers = [
    'metric', 'value', 'category', 'timestamp'
  ];
  
  let csv = headers.join(',') + '\n';
  
  // Add overview metrics
  if (data.analytics.overview) {
    Object.entries(data.analytics.overview).forEach(([key, value]) => {
      csv += `"${key}","${value}","overview","${data.generatedAt}"\n`;
    });
  }
  
  // Add top symptoms
  if (data.analytics.trends && data.analytics.trends.topSymptoms) {
    data.analytics.trends.topSymptoms.forEach(symptom => {
      csv += `"${symptom.symptom}","${symptom.count}","symptom_frequency","${data.generatedAt}"\n`;
    });
  }
  
  return csv;
}

module.exports = router;