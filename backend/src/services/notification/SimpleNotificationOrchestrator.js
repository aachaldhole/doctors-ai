const logger = require('../../utils/logger');

class SimpleNotificationOrchestrator {
  constructor() {
    this.notificationQueue = [];
    this.urgencyThresholds = {
      critical: 0,        // Immediate
      high: 60000,        // 1 minute
      moderate: 300000,   // 5 minutes
      low: 900000,        // 15 minutes
      minimal: 1800000    // 30 minutes
    };
  }

  async processPatientCompletion(conversationData) {
    try {
      const { 
        sessionId,
        patientData, 
        collectedSymptoms, 
        responses, 
        urgencyScore = 0,
        urgencyLevel = 'moderate',
        contributingFactors = []
      } = conversationData;

      logger.info('Processing patient completion notification', { 
        sessionId, 
        urgencyLevel, 
        urgencyScore,
        patientName: patientData?.name 
      });

      // Build notification content
      const notification = this.buildNotification(
        patientData, 
        collectedSymptoms, 
        responses, 
        urgencyLevel,
        urgencyScore,
        contributingFactors
      );

      // Log the notification (simulation)
      this.logNotification(notification);

      // In a real implementation, you would:
      // - Send Telegram message
      // - Send email to doctor
      // - Schedule calendar appointment
      // - Send SMS for urgent cases

      return {
        notificationSent: true,
        urgencyLevel,
        estimatedResponseTime: this.getEstimatedResponseTime(urgencyLevel),
        appointmentScheduled: true,
        appointmentTime: this.calculateMockAppointmentTime(urgencyLevel),
        notificationId: notification.id,
        simulated: true
      };

    } catch (error) {
      logger.error('Error processing patient completion:', error);
      return {
        notificationSent: false,
        error: error.message,
        urgencyLevel: conversationData.urgencyLevel || 'moderate'
      };
    }
  }

  buildNotification(patientData, symptoms, responses, urgencyLevel, urgencyScore, contributingFactors) {
    const notificationId = `${Date.now()}_${patientData?.email || 'unknown'}`;
    
    // Build symptom summary
    const symptomSummary = symptoms?.map(s => 
      `• ${s.name}${s.severity ? ` (Severity: ${s.severity}/10)` : ''}`
    ).join('\n') || 'No specific symptoms reported';

    // Build priority indicator
    const priorityIndicator = this.getPriorityIndicator(urgencyLevel);
    
    let message = `${priorityIndicator} NEW PATIENT CONSULTATION REQUEST\n`;
    message += `Priority: ${urgencyLevel.toUpperCase()} (Score: ${urgencyScore}/10)\n\n`;
    
    message += `👤 PATIENT INFORMATION:\n`;
    message += `Name: ${patientData?.name || 'Not provided'}\n`;
    message += `Email: ${patientData?.email || 'Not provided'}\n`;
    if (patientData?.gender) message += `Gender: ${patientData.gender}\n`;
    if (patientData?.age) message += `Age: ${patientData.age}\n`;
    message += `\n`;

    message += `🩺 SYMPTOMS:\n${symptomSummary}\n\n`;

    // Add key responses by category
    if (responses && responses.length > 0) {
      const responsesByCategory = this.groupResponsesByCategory(responses);
      
      Object.keys(responsesByCategory).forEach(category => {
        if (responsesByCategory[category].length > 0) {
          const categoryIcon = this.getCategoryIcon(category);
          message += `${categoryIcon} ${this.formatCategoryName(category)}:\n`;
          responsesByCategory[category].slice(0, 3).forEach(response => { // Limit to top 3
            message += `• ${response.answer}\n`;
          });
          message += `\n`;
        }
      });
    }

    // Add contributing factors if any
    if (contributingFactors && contributingFactors.length > 0) {
      message += `⚠️ RISK FACTORS:\n`;
      contributingFactors.forEach(factor => {
        message += `• ${factor.description}\n`;
      });
      message += `\n`;
    }

    if (urgencyLevel === 'critical' || urgencyLevel === 'high') {
      message += `🚨 This case requires immediate attention.`;
    }

    return {
      id: notificationId,
      message,
      patientData,
      urgencyLevel,
      urgencyScore,
      symptoms,
      contributingFactors,
      timestamp: new Date()
    };
  }

  logNotification(notification) {
    logger.info('='.repeat(80));
    logger.info('📧 PATIENT NOTIFICATION (SIMULATED)');
    logger.info('='.repeat(80));
    logger.info(notification.message);
    logger.info('='.repeat(80));
    logger.info(`Notification ID: ${notification.id}`);
    logger.info(`Timestamp: ${notification.timestamp.toISOString()}`);
    logger.info('='.repeat(80));

    // Also log to a structured format for potential future processing
    logger.info('Patient notification generated', {
      notificationId: notification.id,
      patientName: notification.patientData?.name,
      urgencyLevel: notification.urgencyLevel,
      urgencyScore: notification.urgencyScore,
      symptomCount: notification.symptoms?.length || 0,
      riskFactorCount: notification.contributingFactors?.length || 0,
      timestamp: notification.timestamp.toISOString()
    });
  }

  // Helper methods
  groupResponsesByCategory(responses) {
    return responses.reduce((acc, response) => {
      if (!acc[response.category]) {
        acc[response.category] = [];
      }
      acc[response.category].push(response);
      return acc;
    }, {});
  }

  getPriorityIndicator(urgencyLevel) {
    const indicators = {
      critical: '🚨🚨🚨',
      high: '🚨🚨',
      moderate: '🚨',
      low: '⚠️',
      minimal: 'ℹ️'
    };
    return indicators[urgencyLevel] || '🚨';
  }

  getCategoryIcon(category) {
    const icons = {
      red_flags: '🚨',
      vital_signs: '❤️',
      symptom_details: '🩺',
      medical_history: '📜',
      past_medical_history: '📋',
      lifestyle_risk_factors: '🏃‍♂️',
      psychosocial: '🧠'
    };
    return icons[category] || '📋';
  }

  formatCategoryName(category) {
    return category.replace(/_/g, ' ').toUpperCase();
  }

  getEstimatedResponseTime(urgencyLevel) {
    const times = {
      critical: '15-30 minutes',
      high: '1-2 hours',
      moderate: '4-8 hours',
      low: '24 hours',
      minimal: '2-3 days'
    };
    return times[urgencyLevel] || '4-8 hours';
  }

  calculateMockAppointmentTime(urgencyLevel) {
    const now = new Date();
    const delays = {
      critical: 1 * 60 * 60 * 1000,      // 1 hour
      high: 2 * 60 * 60 * 1000,          // 2 hours
      moderate: 24 * 60 * 60 * 1000,     // 24 hours
      low: 48 * 60 * 60 * 1000,          // 48 hours
      minimal: 7 * 24 * 60 * 60 * 1000   // 1 week
    };

    return new Date(now.getTime() + (delays[urgencyLevel] || delays.moderate));
  }

  async processUrgentCase(sessionId, urgencyUpdate) {
    try {
      logger.info('🚨 URGENT CASE DETECTED', {
        sessionId,
        urgencyScore: urgencyUpdate.urgencyScore,
        triggers: urgencyUpdate.triggers
      });

      // For urgent cases, just log the alert
      console.log('🚨🚨🚨 URGENT MEDICAL CASE ALERT 🚨🚨🚨');
      console.log(`Session: ${sessionId}`);
      console.log(`Urgency Score: ${urgencyUpdate.urgencyScore}/10`);
      console.log('Immediate doctor notification required!');
      
      return {
        alertSent: true,
        urgencyLevel: 'critical',
        simulated: true
      };
    } catch (error) {
      logger.error('Error processing urgent case:', error);
      return { alertSent: false, error: error.message };
    }
  }
}

module.exports = SimpleNotificationOrchestrator;
