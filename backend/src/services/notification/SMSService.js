const logger = require('../../utils/logger');

class SMSService {
  constructor() {
    this.client = null;
    this.setupTwilio();
  }

  setupTwilio() {
    try {
      if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
        const twilio = require('twilio');
        this.client = twilio(
          process.env.TWILIO_ACCOUNT_SID,
          process.env.TWILIO_AUTH_TOKEN
        );
        logger.info('Twilio SMS service initialized');
      } else {
        logger.warn('Twilio credentials not configured - SMS will be simulated');
      }
    } catch (error) {
      logger.error('Failed to setup Twilio SMS service:', error);
    }
  }

  async sendSMS(to, message, options = {}) {
    try {
      if (!this.client) {
        // Simulate SMS sending for demo
        logger.info('Simulated SMS sent', {
          to,
          messageLength: message.length,
          urgency: options.urgency
        });

        return {
          success: true,
          messageId: 'simulated-sms-' + Date.now(),
          simulated: true
        };
      }

      const result = await this.client.messages.create({
        body: message,
        from: process.env.TWILIO_PHONE_NUMBER,
        to: to,
        ...options
      });

      logger.info('SMS sent successfully', {
        to,
        messageId: result.sid,
        urgency: options.urgency
      });

      return {
        success: true,
        messageId: result.sid,
        status: result.status,
        simulated: false
      };

    } catch (error) {
      logger.error('Failed to send SMS:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async sendBulkSMS(recipients, message, options = {}) {
    const results = [];

    for (const recipient of recipients) {
      const result = await this.sendSMS(recipient, message, options);
      results.push({
        recipient,
        ...result
      });
    }

    return results;
  }

  formatPhoneNumber(phoneNumber) {
    // Basic phone number formatting - in production, use a proper library
    const cleaned = phoneNumber.replace(/\D/g, '');
    
    if (cleaned.length === 10) {
      return '+1' + cleaned;
    }
    
    if (cleaned.length === 11 && cleaned.startsWith('1')) {
      return '+' + cleaned;
    }
    
    return phoneNumber; // Return as-is if format unclear
  }
}

module.exports = SMSService;
