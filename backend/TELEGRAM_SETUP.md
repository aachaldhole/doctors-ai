# 🤖 Telegram Bot Setup Guide

## Current Implementation Status

### ✅ **What's Already Implemented:**

1. **Analytics Engine** - Real-time conversation metrics and system monitoring
2. **Enhanced Notification System** - Multi-channel notification orchestrator
3. **Advanced State Management** - Improved conversation flow with proper greeting/basic_info separation
4. **API Endpoints** - Analytics dashboard routes (`/api/analytics/*`)
5. **In-Memory Caching** - Fast conversation state management
6. **Urgency Assessment** - Enhanced keyword analysis and risk scoring
7. **Medical Safety** - Firewall validation for all AI responses

### 🚧 **What's Simulated (Needs Configuration):**

1. **Telegram Bot** - Currently logs notifications instead of sending
2. **Email Service** - Ready but needs SMTP credentials
3. **Calendar Integration** - Ready but needs Google Calendar API
4. **SMS Service** - Ready but needs Twilio credentials

---

## 🔧 Telegram Bot Setup

### Step 1: Create a Telegram Bot

1. **Open Telegram** and search for `@BotFather`
2. **Start a chat** with BotFather and send `/newbot`
3. **Choose a name** for your bot (e.g., "Medical AI Assistant")
4. **Choose a username** (must end in 'bot', e.g., "medical_ai_assistant_bot")
5. **Copy the token** that BotFather provides

### Step 2: Get Your Chat ID

**Option A: Personal Chat**
1. Send a message to your bot
2. Visit: `https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates`
3. Find your `chat.id` in the response

**Option B: Group Chat**
1. Add your bot to a group
2. Send a message mentioning the bot
3. Visit the same URL to get the group's chat ID (negative number)

### Step 3: Configure Environment Variables

Create a `.env` file in the backend directory:

```bash
# Telegram Configuration
TELEGRAM_BOT_TOKEN=your_bot_token_here
TELEGRAM_CHAT_ID=your_chat_id_here
TELEGRAM_URGENT_CHAT_ID=your_urgent_chat_id_here

# Email Configuration (Optional)
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password
EMAIL_HOST=smtp.gmail.com
DOCTOR_EMAIL=doctor@example.com

# Google Calendar (Optional)
GOOGLE_CALENDAR_CREDENTIALS=path_to_service_account.json

# Twilio SMS (Optional)
TWILIO_ACCOUNT_SID=your_twilio_sid
TWILIO_AUTH_TOKEN=your_twilio_token
TWILIO_PHONE_NUMBER=your_twilio_number
DOCTOR_PHONE=+1234567890

# System Configuration
NODE_ENV=development
PORT=5000
TIMEZONE=America/New_York
```

### Step 4: Enable Real Telegram Notifications

Once you have the credentials, the system will automatically switch from simulation to real notifications. The `SimpleNotificationOrchestrator` will detect the presence of `TELEGRAM_BOT_TOKEN` and start sending actual messages.

---

## 📊 What You Can See Right Now

### 1. **Analytics Dashboard**
```bash
curl http://localhost:5000/api/analytics/dashboard
```

### 2. **System Metrics**
```bash
curl http://localhost:5000/api/analytics/metrics
```

### 3. **Conversation Analytics**
```bash
curl http://localhost:5000/api/analytics/conversation/SESSION_ID
```

### 4. **Health Check**
```bash
curl http://localhost:5000/health
```

---

## 🚨 Current Notification Flow

### What Happens Now (Without Credentials):
1. Patient completes conversation
2. System calculates urgency score
3. Notification is logged to console with full details
4. Simulated appointment time is calculated
5. Analytics are tracked

### What Happens With Telegram Credentials:
1. Same flow as above, PLUS:
2. Real Telegram message sent to your chat
3. Interactive buttons for doctor actions
4. Immediate notifications for urgent cases
5. Formatted patient information

---

## 📋 Example Telegram Notification

When configured, you'll receive messages like:

```
🚨🚨 NEW PATIENT CONSULTATION REQUEST
🟠 Priority: HIGH (Score: 7/10)

👤 PATIENT INFORMATION:
Name: Vritika
Email: vritikabnl242@gmail.com

🩺 SYMPTOMS:
• Cough (Severity: 8/10)

❤️ VITAL SIGNS:
• When did the cough start?
• 3 days back

📜 MEDICAL HISTORY:
• History of asthma, COPD, heart failure?
• No

⚠️ RISK FACTORS:
• High-urgency symptom: cough
• Severity rating above 7

🚨 This case requires immediate attention.
```

With buttons: [View Details] [Schedule Call] [Send Response]

---

## 🔄 How to Test Notifications

1. **Complete a conversation** on the frontend
2. **Check the backend logs** for detailed notification output
3. **Visit analytics dashboard** to see system metrics
4. **Add Telegram credentials** to see real notifications

---

## 📈 Analytics Features

### Real-Time Metrics:
- Active conversations
- Completion rates
- Average response times
- Urgency case tracking
- Symptom frequency analysis

### Conversation Insights:
- Message patterns
- State transition timing
- Drop-off point analysis
- Device type tracking
- Response time distribution

### System Health:
- Memory usage
- Uptime tracking
- Error rate monitoring
- Load balancing metrics

---

## 🎯 Next Steps for Production

1. **Security**: Add authentication to analytics endpoints
2. **Scaling**: Implement Redis for distributed caching
3. **Monitoring**: Add Prometheus/Grafana integration
4. **Backup**: Database backup and recovery
5. **Compliance**: HIPAA compliance audit
6. **Integration**: Connect to hospital systems

---

## 🐛 Troubleshooting

### Bot Not Responding:
1. Check token validity
2. Ensure bot is started (send `/start`)
3. Verify chat ID format

### Notifications Not Sending:
1. Check `.env` file configuration
2. Verify network connectivity
3. Check console logs for errors

### Analytics Not Loading:
1. Ensure server is running
2. Check CORS configuration
3. Verify API endpoints

---

## 💡 Pro Tips

1. **Use separate chats** for urgent vs regular notifications
2. **Set up group chats** for team notifications
3. **Configure webhooks** for immediate responses
4. **Monitor analytics regularly** for system health
5. **Test urgency levels** with different symptoms

Your Medical AI Assistant now has enterprise-grade analytics and notification capabilities! 🎉
