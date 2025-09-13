# 🩺 Medical AI Assistant Backend

A comprehensive Node.js backend with WebSocket support for real-time medical consultations and AI-powered symptom assessment.

## 🚀 Features

### 🤖 AI-Powered Medical Assessment
- **Conversation Orchestration**: Intelligent dialog flow management
- **Medical Firewall**: Ensures no medical advice is given
- **Urgency Processing**: Real-time risk assessment
- **Symptom Processing**: Cardiology-focused question database

### 🔗 Real-Time Communication
- **WebSocket Support**: Instant bidirectional communication
- **Socket.IO Integration**: Reliable real-time updates
- **Voice Input Processing**: Web Speech API integration
- **Message Persistence**: Complete conversation history

### 🏥 Medical Workflow
- **Patient Data Management**: HIPAA-compliant data handling
- **Urgency Escalation**: Automatic doctor notifications
- **Notification System**: Multi-channel alerts (Telegram, Email, SMS)
- **Appointment Scheduling**: Google Calendar integration

### 📊 Analytics & Monitoring
- **Real-time Analytics**: Conversation metrics and trends
- **Performance Monitoring**: Response times and system health
- **Urgency Analytics**: Risk assessment reporting
- **Health Check Endpoints**: Kubernetes-ready monitoring

### 🔒 Security & Compliance
- **HIPAA Compliance**: Medical data protection
- **Rate Limiting**: API abuse prevention
- **Input Validation**: Comprehensive data sanitization
- **Audit Logging**: Complete activity tracking

## 🛠️ Tech Stack

- **Runtime**: Node.js
- **Framework**: Express.js
- **Real-time**: Socket.IO
- **Database**: MongoDB with Mongoose
- **Cache**: Redis
- **AI Integration**: OpenAI & Anthropic Claude
- **Notifications**: Telegram, Email (Nodemailer), SMS (Twilio)
- **Calendar**: Google Calendar API
- **Logging**: Winston
- **Validation**: Joi

## 🚦 Quick Start

### Prerequisites
- Node.js (v16+)
- MongoDB
- Redis (optional, for caching)

### Installation

1. **Clone and install dependencies:**
   ```bash
   cd backend
   npm install
   ```

2. **Environment Configuration:**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

3. **Start the development server:**
   ```bash
   npm run dev
   ```

The backend will be running at `http://localhost:5000`

## 📡 API Endpoints

### Health & Status
- `GET /health` - Basic health check
- `GET /health/detailed` - Detailed system status
- `GET /health/ready` - Kubernetes readiness probe
- `GET /health/live` - Kubernetes liveness probe

### Conversations
- `GET /api/conversations/:sessionId` - Get conversation details
- `GET /api/conversations/:sessionId/summary` - Get conversation summary
- `GET /api/conversations/:sessionId/analytics` - Get conversation analytics
- `GET /api/conversations/status/active` - List active conversations
- `GET /api/conversations/status/urgent` - List urgent conversations

### Symptoms
- `GET /api/symptoms` - Get all supported symptoms
- `GET /api/symptoms/:symptom/questions` - Get questions for symptom
- `POST /api/symptoms/:symptom/next-question` - Get next question
- `POST /api/symptoms/identify` - Identify symptoms from text

### Analytics
- `GET /api/analytics/dashboard` - Analytics dashboard
- `GET /api/analytics/trends/conversations` - Conversation trends
- `GET /api/analytics/urgency/distribution` - Urgency distribution
- `GET /api/analytics/symptoms/frequency` - Symptom frequency
- `GET /api/analytics/realtime` - Real-time statistics

## 🔌 WebSocket Events

### Client → Server
- `join_conversation` - Join a medical consultation
- `send_message` - Send patient message
- `voice_input` - Send voice transcription
- `update_severity` - Update symptom severity
- `get_analytics` - Request conversation analytics

### Server → Client
- `ai_message` - AI assistant response
- `ai_typing` - Typing indicator
- `conversation_state` - Current conversation status
- `urgency_update` - Urgency score update
- `conversation_completed` - Consultation finished
- `error` - Error notifications

## 🏗️ Architecture

```
src/
├── server.js                 # Main application entry
├── sockets/
│   └── SocketManager.js      # WebSocket event handling
├── services/
│   ├── ai/                   # AI processing services
│   │   ├── ConversationOrchestrator.js
│   │   ├── MedicalFirewall.js
│   │   ├── UrgencyProcessor.js
│   │   └── SymptomProcessor.js
│   ├── conversation/         # Conversation management
│   │   └── ConversationManager.js
│   └── notification/         # Multi-channel notifications
│       ├── NotificationOrchestrator.js
│       ├── TelegramService.js
│       ├── EmailService.js
│       ├── CalendarService.js
│       └── SMSService.js
├── models/
│   └── Conversation.js       # MongoDB data models
├── routes/                   # REST API routes
├── middleware/               # Express middleware
├── config/                   # Database and configuration
└── utils/                    # Utilities and helpers
```

## 🔧 Configuration

### Environment Variables

Key configuration options:

```env
# Server
NODE_ENV=development
PORT=5000

# Database
MONGODB_URI=mongodb://localhost:27017/doctors-ai-assistant
REDIS_URL=redis://localhost:6379

# AI Services
OPENAI_API_KEY=your-api-key
ANTHROPIC_API_KEY=your-claude-key

# Notifications
TELEGRAM_BOT_TOKEN=your-telegram-token
SMTP_USER=your-email@example.com
TWILIO_ACCOUNT_SID=your-twilio-sid
```

### Medical Configuration

```env
# Urgency thresholds
URGENCY_THRESHOLD_CRITICAL=8
URGENCY_THRESHOLD_URGENT=6

# Response time targets (minutes)
RESPONSE_TIME_CRITICAL=5
RESPONSE_TIME_URGENT=15
```

## 🏥 Medical Features

### Conversation Flow
1. **Greeting** - Welcome and initial setup
2. **Basic Info** - Patient demographics
3. **Symptom Collection** - Primary complaints
4. **Follow-up Questions** - Targeted medical questions
5. **Urgency Assessment** - Risk evaluation
6. **Summary** - Compilation and doctor notification

### Urgency Scoring
- **0-3**: Routine (24h response)
- **4-5**: Priority (1h response)  
- **6-7**: Urgent (15min response)
- **8-10**: Critical (5min response)

### Safety Features
- Medical Firewall prevents diagnostic advice
- Real-time urgency monitoring
- Automatic escalation protocols
- HIPAA-compliant data handling

## 📊 Monitoring

### Health Checks
```bash
curl http://localhost:5000/health
curl http://localhost:5000/health/detailed
```

### Real-time Metrics
```bash
curl http://localhost:5000/api/analytics/realtime
```

### Performance Monitoring
- Response time tracking
- Conversation completion rates
- Urgency distribution analysis
- System resource utilization

## 🧪 Development

### Running Tests
```bash
npm test
npm run test:watch
```

### Linting
```bash
npm run lint
npm run lint:fix
```

### Database Setup
```bash
npm run db:setup
npm run db:seed
```

## 📝 Scripts

- `npm start` - Production server
- `npm run dev` - Development with nodemon
- `npm test` - Run test suite
- `npm run lint` - Code linting
- `npm run db:setup` - Initialize database

## 🔄 WebSocket Connection Example

```javascript
const io = require('socket.io-client');
const socket = io('http://localhost:5000');

// Join consultation
socket.emit('join_conversation', {
  sessionId: 'unique-session-id',
  patientInfo: {
    name: 'John Doe',
    email: 'john@example.com',
    age: 45,
    gender: 'male'
  }
});

// Send message
socket.emit('send_message', {
  message: 'I have chest pain',
  messageType: 'text'
});

// Listen for AI responses
socket.on('ai_message', (data) => {
  console.log('AI Response:', data.message);
});

// Listen for urgency updates
socket.on('urgency_update', (data) => {
  console.log('Urgency Score:', data.urgencyScore);
});
```

## 📈 Analytics Dashboard

Access comprehensive analytics:
- Conversation trends and patterns
- Symptom frequency analysis  
- Urgency distribution metrics
- Performance benchmarks
- Real-time system status

## 🚨 Emergency Protocols

### Critical Cases (Score 8-10)
- Immediate Telegram notification to on-call doctor
- SMS backup notification
- Phone call escalation (if configured)
- Calendar appointment within 5 minutes

### Urgent Cases (Score 6-7)  
- Priority Telegram and email notification
- Calendar appointment within 15 minutes
- Follow-up monitoring

## 🔒 Security Features

- Input validation and sanitization
- Rate limiting (100 req/15min)
- CORS protection
- Helmet.js security headers
- Medical data encryption
- Audit logging

## 🏆 Production Ready

- Docker containerization
- Kubernetes health checks
- Horizontal scaling support
- Error monitoring
- Performance tracking
- Backup and recovery

## 📞 Support

For technical support:
- Email: support@doctors-ai-assistant.com
- Documentation: Internal API docs at `/api`
- Health Status: `/health`

## 📄 License

MIT License - Built for the Medical AI Hackathon 2024

---

**⚠️ Medical Disclaimer**: This system is for information collection only and does not provide medical advice, diagnosis, or treatment. Always consult with qualified healthcare professionals for medical decisions.
