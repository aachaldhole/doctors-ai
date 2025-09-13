# 🤖 AI Testing Guide for PulseAI

## ✅ Server Status
- Server is running on port 5000
- OpenAI integration active with singleton pattern
- Session persistence implemented

## 🧪 Testing Steps

### **Step 1: Check Backend Logs**
When you start a conversation, look for these log messages in your terminal:

```bash
# ✅ Good - AI is working:
[info]: 🤖 OpenAI service initialized {
  "keyLength": 164,
  "keyPrefix": "sk-proj..."
}

# ✅ When processing messages:
[info]: 🤖 Generating AI-powered response {
  "actionType": "start_follow_up_questions",
  "aiEnabled": true,    # <-- This should be TRUE
  "userInputLength": 12
}

[info]: ✅ AI response generated {
  "source": "openai",   # <-- Should be "openai" not "fallback" 
  "generated": true,    # <-- Should be TRUE
  "responseLength": 180
}
```

```bash
# ❌ Bad - AI not working (fallback mode):
[warn]: ⚠️ OpenAI API key not found - using simulated responses
[info]: ✅ AI response generated {
  "source": "fallback",  # <-- This means AI failed
  "generated": false,    # <-- This means no AI
}
```

### **Step 2: UI Experience Test**

**Test Conversation Flow:**
1. Go to frontend: `http://localhost:3000`
2. Start new conversation
3. Provide basic info: "John Doe, john@example.com"
4. When asked for symptoms, type: "having chest pain"

**Expected AI vs Fallback Responses:**

| Input | Fallback Response (❌) | AI Response (✅) |
|-------|---------------------|------------------|
| "chest pain" | "I understand you're experiencing some concerning symptoms. To help the doctor provide the best care, I'd like to ask you some specific questions about what you're experiencing." | "I'm really sorry to hear you're experiencing chest pain - that must be quite frightening. To help the doctor understand your situation better and ensure you get the right care, I'd like to ask you some important questions about what you're feeling." |
| Follow-up | "When did the chest pain start?" | "Let me ask about when this started - timing can be really important with chest pain. When did you first notice this discomfort?" |

### **Step 3: Browser Console Check**
1. Open browser developer tools (F12)
2. Go to Console tab
3. Look for session messages:

```javascript
// ✅ Good - Persistent sessions:
🔄 Using existing session ID: session_1694587449123_abc123def
📡 SOCKET EMIT: join_conversation

// ❌ Bad - New session every time:
🆔 Generated new persistent session ID: session_1694587449124_xyz789
```

## 🎯 Quick AI Test

Want to test AI immediately? Run this command:

```bash
# From backend directory:
node -e "
const OpenAIService = require('./src/services/ai/OpenAIService');
const service = OpenAIService.getInstance();

async function testAI() {
  console.log('🧪 AI Service Test:');
  console.log('   Enabled:', service.isEnabled());
  console.log('   API Key Present:', !!service.apiKey);
  
  if (service.isEnabled()) {
    try {
      const response = await service.generateResponse({
        action: { type: 'collect_symptoms' },
        userInput: 'chest pain',
        conversationState: { state: 'SYMPTOM_COLLECTION' }
      });
      
      console.log('   ✅ AI Response Generated:', response.generated);
      console.log('   📝 Sample Response:', response.message.substring(0, 100) + '...');
    } catch (error) {
      console.log('   ❌ AI Error:', error.message);
    }
  }
}

testAI();
"
```

## 🏆 Success Indicators

### **✅ AI is Working When You See:**
1. **Backend Logs**: 
   - `"aiEnabled": true`
   - `"source": "openai"` 
   - `"generated": true`

2. **UI Experience**:
   - More natural, empathetic responses
   - Varied language (not identical responses)
   - Contextual acknowledgments
   - Professional but warm tone

3. **Persistent Sessions**:
   - Conversation flows smoothly without loops
   - State progresses from symptoms to questions
   - No repetitive "describe your symptoms" requests

### **❌ Fallback Mode (No AI) When You See:**
1. **Backend Logs**:
   - `"aiEnabled": false`
   - `"source": "fallback"`
   - `"generated": false`

2. **UI Experience**:
   - Robotic, identical responses
   - No contextual empathy
   - Very clinical tone
   - Repetitive phrasing

## 🎪 Demo Script

**Perfect Test Conversation:**
1. **You**: "Hi"
2. **AI**: Natural greeting with empathy
3. **You**: "John Doe, john@example.com"  
4. **AI**: Acknowledges info, asks for symptoms naturally
5. **You**: "chest pain and shortness of breath"
6. **AI**: Shows concern, transitions to specific questions
7. **You**: "ok"
8. **AI**: Asks specific database question like "When did the chest pain start?"

**If this flows smoothly with natural responses, AI is working perfectly!** 🎯
