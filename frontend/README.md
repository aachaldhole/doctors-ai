# 🩺 Doctor's AI Assistant - Frontend

A comprehensive medical-themed React UI for pre-consultation symptom assessment, designed specifically for cardiology consultations.

## 🚀 Unique Features

### 🎨 Medical-Themed UI Components
- **Adaptive Chat Interface** with color-coded message categories
- **Real-time Urgency Assessment** with visual indicators
- **Voice Input Integration** with Web Speech API
- **Symptom Timeline Visualization** showing progression
- **Interactive Severity Scales** for symptom rating
- **Progress Tracking** with medical context

### 🔧 Technical Highlights
- **React 18** with modern hooks and functional components
- **Framer Motion** for smooth medical-themed animations
- **Tailwind CSS** with custom medical color palette
- **Socket.io** for real-time communication
- **Web Speech API** for voice input accessibility
- **Responsive Design** optimized for mobile and desktop

## 📁 Project Structure

```
frontend/src/
├── components/
│   ├── Chat/                    # Core conversation interface
│   │   ├── ChatContainer.jsx    # Main chat orchestrator
│   │   ├── MessageBubble.jsx    # Color-coded message bubbles
│   │   ├── TypingIndicator.jsx  # AI thinking animation
│   │   └── InputBar.jsx         # Text/voice input with suggestions
│   ├── Progress/                # Progress tracking components
│   │   ├── ProgressTracker.jsx  # Conversation phase tracking
│   │   └── UrgencyMeter.jsx     # Real-time urgency visualization
│   ├── Voice/                   # Voice input components
│   │   └── VoiceInput.jsx       # Voice recording overlay
│   ├── Symptoms/                # Symptom visualization
│   │   ├── SymptomTimeline.jsx  # Timeline of symptoms
│   │   └── SeverityScale.jsx    # Interactive severity rating
│   └── Common/                  # Shared components
│       ├── Header.jsx           # Medical-themed header
│       ├── Footer.jsx           # Medical disclaimers
│       └── ErrorBoundary.jsx    # Error handling
├── hooks/                       # Custom React hooks
│   ├── useSocket.js            # WebSocket connection management
│   ├── useConversation.js      # Conversation state management
│   └── useVoice.js             # Voice input handling
├── services/                    # External integrations
│   ├── socketService.js        # Socket.io service
│   └── apiService.js           # REST API service
├── utils/                       # Utility functions
│   ├── constants.js            # Medical constants & categories
│   ├── formatters.js           # Data formatting utilities
│   └── validators.js           # Input validation
└── styles/                      # Styling
    └── globals.css             # Medical-themed global styles
```

## 🎨 Medical Design System

### Color Palette
```css
--medical-blue: #2563eb      /* Primary medical blue */
--medical-green: #059669     /* Success/normal states */
--medical-orange: #ea580c    /* Warning/symptoms */
--medical-red: #dc2626       /* Urgent/critical */
--medical-purple: #9333ea    /* Medical history */

--urgent-red: #b91c1c        /* High urgency */
--warning-yellow: #d97706    /* Medium urgency */
--normal-green: #065f46      /* Low urgency */
```

### Message Categories
- **🩺 Symptoms** - Orange bubbles for symptom collection
- **📋 Basic Info** - Blue bubbles for patient data
- **🚨 Red Flags** - Red bubbles for urgent assessments
- **❤️ Vital Signs** - Green bubbles for vital sign questions
- **📜 Medical History** - Purple bubbles for history questions
- **❓ Follow-up** - Indigo bubbles for follow-up questions

## 🚀 Quick Start

### Prerequisites
```bash
Node.js 16+ and npm/yarn
```

### Installation
```bash
# Install dependencies
npm install

# Start development server
npm start

# Build for production
npm run build
```

### Environment Variables
Create a `.env` file in the frontend directory:
```env
REACT_APP_BACKEND_URL=http://localhost:5000
REACT_APP_VOICE_ENABLED=true
REACT_APP_DEBUG_MODE=false
```

## 🔧 Component Usage

### ChatContainer
Main conversation interface that orchestrates the entire medical consultation:

```jsx
import ChatContainer from './components/Chat/ChatContainer';

function App() {
  return <ChatContainer />;
}
```

### ProgressTracker
Shows conversation progress with medical context:

```jsx
import ProgressTracker from './components/Progress/ProgressTracker';

<ProgressTracker 
  phase="symptom_collection"
  progress={0.6}
  urgencyLevel="medium"
  estimatedTime={8}
/>
```

### UrgencyMeter
Real-time urgency assessment visualization:

```jsx
import UrgencyMeter from './components/Progress/UrgencyMeter';

<UrgencyMeter 
  urgencyScore={7.2}
  riskFactors={riskFactors}
  requiresAttention={true}
/>
```

### VoiceInput
Voice recording overlay with medical context:

```jsx
import VoiceInput from './components/Voice/VoiceInput';

<VoiceInput 
  isListening={isListening}
  transcript={transcript}
  onStop={handleStopRecording}
/>
```

### SeverityScale
Interactive symptom severity rating:

```jsx
import SeverityScale from './components/Symptoms/SeverityScale';

<SeverityScale 
  currentSeverity={6}
  onSeverityChange={handleSeverityChange}
  symptomName="chest pain"
/>
```

## 🎯 Medical-Specific Features

### Conversation Phases
1. **Greeting** - Welcome and introduction
2. **Basic Info** - Patient demographics
3. **Symptom Collection** - Primary symptoms
4. **Follow-up Questions** - Detailed assessment
5. **Urgency Assessment** - Risk evaluation
6. **Summary** - Information review

### Urgency Detection
- **Real-time scoring** (0-10 scale)
- **Visual indicators** with color coding
- **Risk factor tracking** with categorization
- **Automatic escalation** for high-risk cases

### Accessibility Features
- **Voice input** for hands-free interaction
- **Screen reader** support with ARIA labels
- **High contrast** mode support
- **Keyboard navigation** throughout interface
- **Mobile optimization** for touch devices

## 🔌 WebSocket Integration

The UI connects to the backend via WebSocket for real-time communication:

```javascript
// Automatic connection management
const { isConnected, sendMessage } = useSocket();

// Send message with medical context
await sendMessage("I have chest pain", "text");

// Receive AI responses with categories
socket.on('ai_message', (data) => {
  // data.category determines message styling
  // data.urgency affects visual indicators
});
```

## 📊 State Management

### Conversation State
```javascript
const {
  messages,              // All conversation messages
  conversationState,     // Current conversation phase & data
  isTyping,             // AI thinking indicator
  urgencyInfo,          // Real-time urgency assessment
  sendMessage,          // Send message function
  getAnalytics         // Conversation analytics
} = useConversation();
```

### Voice State
```javascript
const {
  isListening,          // Recording state
  transcript,           // Real-time transcript
  confidence,           // Recognition confidence
  startListening,       // Start recording
  stopListening        // Stop recording
} = useVoice();
```

## 🎨 Styling & Themes

### Medical Animations
- **Pulse animations** for urgent indicators
- **Smooth transitions** for state changes
- **Voice recording** visual feedback
- **Progress animations** with medical context

### Responsive Design
- **Mobile-first** approach
- **Touch-friendly** interactions
- **Adaptive layouts** for different screen sizes
- **Optimized performance** on mobile devices

## 🚀 Performance Optimizations

- **Virtual scrolling** for long conversations
- **Optimistic UI updates** for better UX
- **Memoized components** to prevent re-renders
- **Lazy loading** for non-critical components
- **Service worker** for offline capability

## 🔒 Security & Validation

- **Input sanitization** for all user inputs
- **Medical constraint validation** to prevent advice
- **XSS protection** for message display
- **HIPAA-compliant** data handling patterns

## 🧪 Testing

```bash
# Run tests
npm test

# Run tests with coverage
npm test -- --coverage

# Run E2E tests
npm run test:e2e
```

## 📚 Medical Disclaimers

This UI is designed for **information collection only** and includes:
- Clear medical disclaimers
- Emergency contact information
- Professional medical advice reminders
- Appropriate visual indicators for urgency

## 🏆 Hackathon Demo Features

### Standout Capabilities
1. **Real-time urgency visualization** with medical context
2. **Voice-enabled accessibility** for all users
3. **Adaptive conversation flow** based on responses
4. **Medical-grade safety constraints** built into UI
5. **Professional medical styling** throughout

### Demo Script Ready
- **Urgent case simulation** with visual escalation
- **Complex symptom timeline** demonstration
- **Voice input accessibility** showcase
- **Mobile responsiveness** across devices

## 🤝 Contributing

1. Follow medical UI design principles
2. Maintain accessibility standards
3. Test with medical professionals
4. Ensure HIPAA compliance patterns
5. Document all medical-specific features

## 📄 License

This project is designed for hackathon demonstration and educational purposes.

---

**⚠️ Medical Disclaimer**: This application is for information gathering only and does not provide medical advice, diagnosis, or treatment. Always consult with qualified healthcare professionals for medical concerns.
