const nodemailer = require('nodemailer');
const logger = require('../../utils/logger');

class EmailService {
  constructor() {
    this.transporter = null;
    this.setupTransporter();
  }

  setupTransporter() {
    try {
      // Configure email transporter based on environment
      const emailConfig = {
        host: process.env.SMTP_HOST || 'localhost',
        port: process.env.SMTP_PORT || 587,
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS
        }
      };

      if (emailConfig.auth.user && emailConfig.auth.pass) {
        this.transporter = nodemailer.createTransporter(emailConfig);
        logger.info('Email service configured with SMTP');
      } else {
        logger.warn('Email credentials not configured - emails will be simulated');
      }

    } catch (error) {
      logger.error('Failed to setup email transporter:', error);
    }
  }

  async sendEmail(emailData) {
    try {
      const { to, subject, html, text, priority } = emailData;

      if (!this.transporter) {
        // Simulate email sending for demo
        logger.info('Simulated email sent', {
          to,
          subject,
          priority,
          contentLength: html?.length || text?.length || 0
        });

        return {
          success: true,
          messageId: 'simulated-email-' + Date.now(),
          simulated: true
        };
      }

      const mailOptions = {
        from: process.env.SMTP_FROM || 'noreply@doctors-ai-assistant.com',
        to,
        subject,
        html,
        text,
        priority: this.getPriorityLevel(priority),
        headers: {
          'X-Medical-Priority': priority,
          'X-Service': 'Doctors AI Assistant'
        }
      };

      const result = await this.transporter.sendMail(mailOptions);

      logger.info('Email sent successfully', {
        to,
        subject,
        messageId: result.messageId,
        priority
      });

      return {
        success: true,
        messageId: result.messageId,
        simulated: false
      };

    } catch (error) {
      logger.error('Failed to send email:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  getPriorityLevel(urgencyLevel) {
    const priorityMap = {
      critical: 'high',
      urgent: 'high',
      priority: 'normal',
      standard: 'normal',
      routine: 'low'
    };

    return priorityMap[urgencyLevel] || 'normal';
  }

  async testConnection() {
    try {
      if (!this.transporter) {
        return { success: false, message: 'No transporter configured' };
      }

      await this.transporter.verify();
      return { success: true, message: 'Email service connected' };

    } catch (error) {
      logger.error('Email service test failed:', error);
      return { success: false, message: error.message };
    }
  }
}

module.exports = EmailService;
