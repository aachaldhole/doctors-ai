const https = require('https');
const logger = require('../../utils/logger');

class TelegramNotificationService {
  constructor() {
    this.botToken = process.env.TELEGRAM_BOT_TOKEN;
    this.chatId = process.env.TELEGRAM_CHAT_ID;
    this.urgentChatId = process.env.TELEGRAM_URGENT_CHAT_ID || this.chatId;
    
    // Check if Telegram is configured
    this.isEnabled = !!(this.botToken && this.chatId);
    
    if (this.isEnabled) {
      logger.info('🤖 Telegram notification service enabled');
    } else {
      logger.warn('⚠️ Telegram credentials missing - notifications will be simulated');
    }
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
        patientName: patientData?.name,
        telegramEnabled: this.isEnabled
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

      if (this.isEnabled) {
        // Send REAL Telegram notification
        const telegramResult = await this.sendTelegramMessage(notification);
        
        if (telegramResult.success) {
          logger.info('✅ Telegram notification sent successfully', {
            messageId: telegramResult.messageId,
            chatId: this.chatId
          });
        } else {
          logger.error('❌ Telegram notification failed', {
            error: telegramResult.error
          });
        }

        return {
          notificationSent: telegramResult.success,
          urgencyLevel,
          estimatedResponseTime: this.getEstimatedResponseTime(urgencyLevel),
          appointmentScheduled: true,
          appointmentTime: this.calculateMockAppointmentTime(urgencyLevel),
          notificationId: notification.id,
          telegramMessageId: telegramResult.messageId
        };
      } else {
        // Fallback to simulation
        this.logNotification(notification);
        
        return {
          notificationSent: true,
          urgencyLevel,
          estimatedResponseTime: this.getEstimatedResponseTime(urgencyLevel),
          appointmentScheduled: true,
          appointmentTime: this.calculateMockAppointmentTime(urgencyLevel),
          notificationId: notification.id,
          simulated: true
        };
      }

    } catch (error) {
      logger.error('Error processing patient completion:', error);
      return {
        notificationSent: false,
        error: error.message,
        urgencyLevel: conversationData.urgencyLevel || 'moderate'
      };
    }
  }

  async sendTelegramMessage(notification) {
    return new Promise((resolve) => {
      const targetChatId = notification.urgencyLevel === 'critical' || notification.urgencyLevel === 'high' 
        ? this.urgentChatId 
        : this.chatId;

      const telegramMessage = {
        chat_id: targetChatId,
        text: notification.message,
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [[
            { text: '👁️ View Details', callback_data: `patient_${notification.patientData?.email || 'unknown'}` },
            { text: '📞 Schedule Call', callback_data: `call_${notification.patientData?.email || 'unknown'}` },
            { text: '💬 Send Response', callback_data: `respond_${notification.patientData?.email || 'unknown'}` }
          ]]
        }
      };

      const postData = JSON.stringify(telegramMessage);
      
      const options = {
        hostname: 'api.telegram.org',
        port: 443,
        path: `/bot${this.botToken}/sendMessage`,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData)
        }
      };

      const req = https.request(options, (res) => {
        let data = '';

        res.on('data', (chunk) => {
          data += chunk;
        });

        res.on('end', () => {
          try {
            const response = JSON.parse(data);
            
            if (response.ok) {
              resolve({
                success: true,
                messageId: response.result.message_id,
                chatId: targetChatId
              });
            } else {
              resolve({
                success: false,
                error: response.description || 'Unknown Telegram API error'
              });
            }
          } catch (parseError) {
            resolve({
              success: false,
              error: `Failed to parse Telegram response: ${parseError.message}`
            });
          }
        });
      });

      req.on('error', (error) => {
        resolve({
          success: false,
          error: `Network error: ${error.message}`
        });
      });

      req.write(postData);
      req.end();

      // Timeout after 10 seconds
      setTimeout(() => {
        req.destroy();
        resolve({
          success: false,
          error: 'Request timeout'
        });
      }, 10000);
    });
  }

  buildNotification(patientData, symptoms, responses, urgencyLevel, urgencyScore, contributingFactors) {
    const notificationId = `${Date.now()}_${patientData?.email || 'unknown'}`;
    
    // Build symptom summary
    const symptomSummary = symptoms?.map(s => 
      `• ${s.name}${s.severity ? ` (Severity: ${s.severity}/10)` : ''}`
    ).join('\n') || 'No specific symptoms reported';

    // Build priority indicator
    const priorityIndicator = this.getPriorityIndicator(urgencyLevel);
    
    let message = `${priorityIndicator} <b>NEW PATIENT CONSULTATION REQUEST</b>\n`;
    message += `${this.getUrgencyEmoji(urgencyLevel)} Priority: <b>${urgencyLevel.toUpperCase()}</b> (Score: ${urgencyScore}/10)\n\n`;
    
    message += `👤 <b>PATIENT INFORMATION:</b>\n`;
    message += `Name: ${patientData?.name || 'Not provided'}\n`;
    message += `Email: ${patientData?.email || 'Not provided'}\n`;
    if (patientData?.gender) message += `Gender: ${patientData.gender}\n`;
    if (patientData?.age) message += `Age: ${patientData.age}\n`;
    message += `\n`;

    message += `🩺 <b>SYMPTOMS:</b>\n${symptomSummary}\n\n`;

    // Add key responses by category
    if (responses && responses.length > 0) {
      const responsesByCategory = this.groupResponsesByCategory(responses);
      
      Object.keys(responsesByCategory).forEach(category => {
        if (responsesByCategory[category].length > 0) {
          const categoryIcon = this.getCategoryIcon(category);
          message += `${categoryIcon} <b>${this.formatCategoryName(category)}:</b>\n`;
          responsesByCategory[category].slice(0, 3).forEach(response => { // Limit to top 3
            message += `• ${response.answer}\n`;
          });
          message += `\n`;
        }
      });
    }

    // Add contributing factors if any
    if (contributingFactors && contributingFactors.length > 0) {
      message += `⚠️ <b>RISK FACTORS:</b>\n`;
      contributingFactors.forEach(factor => {
        message += `• ${factor.description}\n`;
      });
      message += `\n`;
    }

    if (urgencyLevel === 'critical' || urgencyLevel === 'high') {
      message += `🚨 <b>This case requires immediate attention.</b>`;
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

  // Helper methods (copied from SimpleNotificationOrchestrator for compatibility)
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

  getUrgencyEmoji(urgencyLevel) {
    const emojis = {
      critical: '🔴',
      high: '🟠',
      moderate: '🟡',
      low: '🟢',
      minimal: '⚪'
    };
    return emojis[urgencyLevel] || '🟡';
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

  logNotification(notification) {
    logger.info('='.repeat(80));
    logger.info('📧 PATIENT NOTIFICATION (SIMULATED - TELEGRAM NOT CONFIGURED)');
    logger.info('='.repeat(80));
    logger.info(notification.message);
    logger.info('='.repeat(80));
    logger.info(`Notification ID: ${notification.id}`);
    logger.info(`Timestamp: ${notification.timestamp.toISOString()}`);
    logger.info('='.repeat(80));
  }

  async processUrgentCase(sessionId, urgencyUpdate) {
    try {
      logger.info('🚨 URGENT CASE DETECTED', {
        sessionId,
        urgencyScore: urgencyUpdate.urgencyScore,
        triggers: urgencyUpdate.triggers
      });

      if (this.isEnabled) {
        const urgentMessage = {
          chat_id: this.urgentChatId,
          text: `🚨🚨🚨 <b>URGENT MEDICAL CASE</b> 🚨🚨🚨\n\n<b>Patient:</b> ${urgencyUpdate.patientData?.name || 'Unknown Patient'}\n<b>Email:</b> ${urgencyUpdate.patientData?.email || 'No email provided'}\n<b>Urgency Score:</b> ${urgencyUpdate.urgencyScore}/10\n\n<b>⚠️ IMMEDIATE DOCTOR ATTENTION REQUIRED!</b>`,
          parse_mode: 'HTML'
        };

        const result = await this.sendTelegramMessage({
          message: urgentMessage.text,
          urgencyLevel: 'critical',
          patientData: urgencyUpdate.patientData
        });

        return {
          alertSent: result.success,
          urgencyLevel: 'critical',
          telegramMessageId: result.messageId
        };
      } else {
        console.log('🚨🚨🚨 URGENT MEDICAL CASE ALERT 🚨🚨🚨');
        console.log(`Patient: ${urgencyUpdate.patientData?.name || 'Unknown Patient'}`);
        console.log(`Email: ${urgencyUpdate.patientData?.email || 'No email provided'}`);
        console.log(`Urgency Score: ${urgencyUpdate.urgencyScore}/10`);
        console.log('⚠️ IMMEDIATE DOCTOR ATTENTION REQUIRED!');
        
        return {
          alertSent: true,
          urgencyLevel: 'critical',
          simulated: true
        };
      }
    } catch (error) {
      logger.error('Error processing urgent case:', error);
      return { alertSent: false, error: error.message };
    }
  }
}

module.exports = TelegramNotificationService;
