const logger = require('../../utils/logger');

class AnalyticsEngine {
  constructor() {
    this.conversationMetrics = new Map();
    this.systemMetrics = {
      totalConversations: 0,
      completedConversations: 0,
      averageCompletionTime: 0,
      urgentCases: 0,
      symptomFrequency: new Map(),
      responseTimeHistory: [],
      dropOffPoints: new Map()
    };
    
    // Start metrics collection
    this.startMetricsCollection();
  }

  // Real-time conversation analytics
  async trackConversationStart(sessionId, patientInfo) {
    const metrics = {
      sessionId,
      startedAt: new Date(),
      patientInfo: {
        userAgent: patientInfo.userAgent,
        language: patientInfo.language,
        timezone: patientInfo.timezone,
        deviceType: this.detectDeviceType(patientInfo.userAgent)
      },
      messageCount: 0,
      stateTransitions: [],
      responseTimings: [],
      currentState: 'GREETING',
      completionPercentage: 0
    };

    this.conversationMetrics.set(sessionId, metrics);
    this.systemMetrics.totalConversations++;
    
    logger.debug('Conversation analytics started', { sessionId });
    return metrics;
  }

  async trackStateTransition(sessionId, fromState, toState, duration) {
    const metrics = this.conversationMetrics.get(sessionId);
    if (!metrics) return;

    const transition = {
      from: fromState,
      to: toState,
      timestamp: new Date(),
      duration: duration || 0
    };

    metrics.stateTransitions.push(transition);
    metrics.currentState = toState;
    metrics.completionPercentage = this.calculateCompletionPercentage(toState);

    // Track common drop-off points
    if (toState === 'DISCONNECTED') {
      const dropOffKey = `${fromState}_to_${toState}`;
      this.systemMetrics.dropOffPoints.set(
        dropOffKey, 
        (this.systemMetrics.dropOffPoints.get(dropOffKey) || 0) + 1
      );
    }

    logger.debug('State transition tracked', { sessionId, transition });
  }

  async trackMessage(sessionId, messageType, responseTime, messageLength) {
    const metrics = this.conversationMetrics.get(sessionId);
    if (!metrics) return;

    metrics.messageCount++;
    
    const messageMetric = {
      type: messageType,
      timestamp: new Date(),
      responseTime,
      length: messageLength
    };

    metrics.responseTimings.push(messageMetric);
    this.systemMetrics.responseTimeHistory.push(responseTime);

    // Keep only last 1000 response times for system average
    if (this.systemMetrics.responseTimeHistory.length > 1000) {
      this.systemMetrics.responseTimeHistory.shift();
    }
  }

  async trackSymptom(sessionId, symptomName, severity) {
    const metrics = this.conversationMetrics.get(sessionId);
    if (!metrics) return;

    if (!metrics.symptoms) {
      metrics.symptoms = [];
    }

    metrics.symptoms.push({
      name: symptomName,
      severity,
      timestamp: new Date()
    });

    // Update system-wide symptom frequency
    const currentCount = this.systemMetrics.symptomFrequency.get(symptomName) || 0;
    this.systemMetrics.symptomFrequency.set(symptomName, currentCount + 1);

    logger.debug('Symptom tracked', { sessionId, symptomName, severity });
  }

  async trackUrgencyUpdate(sessionId, oldScore, newScore, triggers) {
    const metrics = this.conversationMetrics.get(sessionId);
    if (!metrics) return;

    if (!metrics.urgencyHistory) {
      metrics.urgencyHistory = [];
    }

    metrics.urgencyHistory.push({
      oldScore,
      newScore,
      triggers,
      timestamp: new Date()
    });

    // Track urgent cases system-wide
    if (newScore >= 7 && oldScore < 7) {
      this.systemMetrics.urgentCases++;
    }

    logger.debug('Urgency update tracked', { sessionId, oldScore, newScore });
  }

  async trackConversationCompletion(sessionId, completionType, finalState) {
    const metrics = this.conversationMetrics.get(sessionId);
    if (!metrics) return;

    metrics.completedAt = new Date();
    metrics.completionType = completionType; // 'completed', 'abandoned', 'escalated'
    metrics.finalState = finalState;
    metrics.totalDuration = metrics.completedAt - metrics.startedAt;

    if (completionType === 'completed') {
      this.systemMetrics.completedConversations++;
      this.updateAverageCompletionTime(metrics.totalDuration);
    }

    logger.info('Conversation completion tracked', { 
      sessionId, 
      completionType, 
      duration: metrics.totalDuration 
    });

    return this.generateConversationReport(sessionId);
  }

  generateConversationReport(sessionId) {
    const metrics = this.conversationMetrics.get(sessionId);
    if (!metrics) return null;

    const avgResponseTime = metrics.responseTimings.length > 0
      ? metrics.responseTimings.reduce((sum, r) => sum + r.responseTime, 0) / metrics.responseTimings.length
      : 0;

    const report = {
      sessionId,
      summary: {
        duration: metrics.totalDuration,
        messageCount: metrics.messageCount,
        stateTransitions: metrics.stateTransitions.length,
        avgResponseTime: Math.round(avgResponseTime),
        completionPercentage: metrics.completionPercentage,
        deviceType: metrics.patientInfo.deviceType
      },
      timeline: metrics.stateTransitions,
      symptoms: metrics.symptoms || [],
      urgencyProgression: metrics.urgencyHistory || [],
      performance: {
        fastestResponse: Math.min(...metrics.responseTimings.map(r => r.responseTime)),
        slowestResponse: Math.max(...metrics.responseTimings.map(r => r.responseTime)),
        messagePattern: this.analyzeMessagePattern(metrics.responseTimings)
      }
    };

    return report;
  }

  getSystemAnalytics() {
    const avgResponseTime = this.systemMetrics.responseTimeHistory.length > 0
      ? this.systemMetrics.responseTimeHistory.reduce((a, b) => a + b, 0) / this.systemMetrics.responseTimeHistory.length
      : 0;

    const completionRate = this.systemMetrics.totalConversations > 0
      ? (this.systemMetrics.completedConversations / this.systemMetrics.totalConversations) * 100
      : 0;

    // Get top symptoms
    const topSymptoms = Array.from(this.systemMetrics.symptomFrequency.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([symptom, count]) => ({ symptom, count }));

    // Get common drop-off points
    const dropOffs = Array.from(this.systemMetrics.dropOffPoints.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([point, count]) => ({ point, count }));

    return {
      overview: {
        totalConversations: this.systemMetrics.totalConversations,
        completedConversations: this.systemMetrics.completedConversations,
        completionRate: Math.round(completionRate * 100) / 100,
        urgentCases: this.systemMetrics.urgentCases,
        avgCompletionTime: this.systemMetrics.averageCompletionTime,
        avgResponseTime: Math.round(avgResponseTime)
      },
      trends: {
        topSymptoms,
        commonDropOffs: dropOffs,
        responseTimeDistribution: this.getResponseTimeDistribution()
      },
      realTime: {
        activeConversations: this.conversationMetrics.size,
        recentCompletions: this.getRecentCompletions(),
        currentSystemLoad: this.calculateSystemLoad()
      }
    };
  }

  // Helper methods
  calculateCompletionPercentage(state) {
    const stateWeights = {
      'GREETING': 10,
      'BASIC_INFO': 25,
      'SYMPTOM_COLLECTION': 45,
      'FOLLOW_UP_QUESTIONS': 75,
      'URGENCY_ASSESSMENT': 85,
      'SUMMARY': 95,
      'COMPLETED': 100
    };
    return stateWeights[state] || 0;
  }

  detectDeviceType(userAgent) {
    if (!userAgent) return 'unknown';
    
    if (/mobile|android|iphone/i.test(userAgent)) return 'mobile';
    if (/tablet|ipad/i.test(userAgent)) return 'tablet';
    return 'desktop';
  }

  analyzeMessagePattern(responseTimings) {
    if (responseTimings.length < 3) return 'insufficient_data';
    
    const times = responseTimings.map(r => r.responseTime);
    const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
    
    let pattern = 'consistent';
    if (times[times.length - 1] > avgTime * 1.5) pattern = 'slowing_down';
    if (times[times.length - 1] < avgTime * 0.5) pattern = 'speeding_up';
    
    return pattern;
  }

  updateAverageCompletionTime(newDuration) {
    const currentAvg = this.systemMetrics.averageCompletionTime;
    const completedCount = this.systemMetrics.completedConversations;
    
    this.systemMetrics.averageCompletionTime = 
      ((currentAvg * (completedCount - 1)) + newDuration) / completedCount;
  }

  getResponseTimeDistribution() {
    const times = this.systemMetrics.responseTimeHistory;
    if (times.length === 0) return {};
    
    const buckets = {
      fast: times.filter(t => t < 2000).length,      // < 2s
      normal: times.filter(t => t >= 2000 && t < 5000).length, // 2-5s
      slow: times.filter(t => t >= 5000).length      // > 5s
    };
    
    const total = times.length;
    return {
      fast: Math.round((buckets.fast / total) * 100),
      normal: Math.round((buckets.normal / total) * 100),
      slow: Math.round((buckets.slow / total) * 100)
    };
  }

  getRecentCompletions() {
    const recent = [];
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    
    this.conversationMetrics.forEach((metrics, sessionId) => {
      if (metrics.completedAt && metrics.completedAt > fiveMinutesAgo) {
        recent.push({
          sessionId,
          completedAt: metrics.completedAt,
          duration: metrics.totalDuration,
          completionType: metrics.completionType
        });
      }
    });
    
    return recent.sort((a, b) => b.completedAt - a.completedAt).slice(0, 10);
  }

  calculateSystemLoad() {
    const activeCount = this.conversationMetrics.size;
    const avgResponseTime = this.systemMetrics.responseTimeHistory.length > 0
      ? this.systemMetrics.responseTimeHistory.slice(-10).reduce((a, b) => a + b, 0) / 10
      : 0;
    
    let load = 'low';
    if (activeCount > 50 || avgResponseTime > 5000) load = 'high';
    else if (activeCount > 20 || avgResponseTime > 3000) load = 'medium';
    
    return {
      level: load,
      activeConversations: activeCount,
      recentAvgResponseTime: Math.round(avgResponseTime)
    };
  }

  startMetricsCollection() {
    // Clean up old conversation metrics every hour
    setInterval(() => {
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
      
      this.conversationMetrics.forEach((metrics, sessionId) => {
        if (metrics.completedAt && metrics.completedAt < oneHourAgo) {
          this.conversationMetrics.delete(sessionId);
        }
      });
      
      logger.debug('Analytics cleanup completed', { 
        remainingMetrics: this.conversationMetrics.size 
      });
    }, 60 * 60 * 1000); // Every hour
  }

  // API Methods for retrieving analytics
  async getConversationAnalytics(sessionId) {
    return this.generateConversationReport(sessionId);
  }

  async getSystemDashboard() {
    return this.getSystemAnalytics();
  }

  async exportMetrics(format = 'json') {
    const systemAnalytics = this.getSystemAnalytics();
    const allConversations = Array.from(this.conversationMetrics.entries()).map(([id, metrics]) => ({
      sessionId: id,
      ...this.generateConversationReport(id)
    }));

    const exportData = {
      timestamp: new Date(),
      system: systemAnalytics,
      conversations: allConversations
    };

    if (format === 'csv') {
      // Convert to CSV format for spreadsheet analysis
      return this.convertToCSV(exportData);
    }

    return exportData;
  }

  convertToCSV(data) {
    // Implementation for CSV export
    const headers = [
      'sessionId', 'duration', 'messageCount', 'completionPercentage', 
      'avgResponseTime', 'deviceType', 'urgentCase', 'completionType'
    ];
    
    let csv = headers.join(',') + '\n';
    
    data.conversations.forEach(conv => {
      const row = [
        conv.sessionId,
        conv.summary.duration || 0,
        conv.summary.messageCount,
        conv.summary.completionPercentage,
        conv.summary.avgResponseTime,
        conv.summary.deviceType,
        conv.urgencyProgression.some(u => u.newScore >= 7) ? 'yes' : 'no',
        conv.completionType || 'ongoing'
      ];
      csv += row.join(',') + '\n';
    });
    
    return csv;
  }
}

module.exports = AnalyticsEngine;
