const TelegramBot = require('node-telegram-bot-api');
const logger = require('../../utils/logger');

class TelegramService {
  constructor() {
    this.botToken = process.env.TELEGRAM_BOT_TOKEN;
    this.bot = null;
    
    if (this.botToken) {
      this.bot = new TelegramBot(this.botToken, { polling: false });
      logger.info('Telegram service initialized');
    } else {
      logger.warn('Telegram bot token not configured - notifications will be simulated');
    }
  }

  async sendMessage(chatId, message, options = {}) {
    try {
      if (!this.bot) {
        // Simulate message sending for demo
        logger.info('Simulated Telegram message', {
          chatId,
          messageLength: message.length,
          urgency: options.urgency
        });
        
        return {
          success: true,
          messageId: 'simulated-' + Date.now(),
          simulated: true
        };
      }

      const result = await this.bot.sendMessage(chatId, message, {
        parse_mode: 'Markdown',
        disable_web_page_preview: true,
        ...options
      });

      logger.info('Telegram message sent successfully', {
        chatId,
        messageId: result.message_id,
        urgency: options.urgency
      });

      return {
        success: true,
        messageId: result.message_id,
        simulated: false
      };

    } catch (error) {
      logger.error('Failed to send Telegram message:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async sendPhoto(chatId, photo, caption, options = {}) {
    try {
      if (!this.bot) {
        logger.info('Simulated Telegram photo', { chatId, caption });
        return { success: true, messageId: 'simulated-photo-' + Date.now() };
      }

      const result = await this.bot.sendPhoto(chatId, photo, {
        caption,
        parse_mode: 'Markdown',
        ...options
      });

      return {
        success: true,
        messageId: result.message_id
      };

    } catch (error) {
      logger.error('Failed to send Telegram photo:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }
}

module.exports = TelegramService;
