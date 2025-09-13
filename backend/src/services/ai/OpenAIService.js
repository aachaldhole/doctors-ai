// Fix for Node.js 16 - Google Gemini requires fetch
if (!global.fetch) {
  global.fetch = require('node-fetch');
}

const { GoogleGenerativeAI } = require('@google/generative-ai');
const logger = require('../../utils/logger');

class OpenAIService {
  // Singleton pattern to prevent multiple instances (now using Google Gemini API)
  static instance = null;

  static getInstance() {
    if (!OpenAIService.instance) {
      OpenAIService.instance = new OpenAIService();
    }
    return OpenAIService.instance;
  }
  constructor() {
    // Load environment variables if not already loaded
    if (!process.env.GOOGLE_API_KEY && !process.env.NODE_ENV) {
      try {
        require('dotenv').config();
      } catch (error) {
        // Ignore if dotenv is not available or already loaded
      }
    }

    this.apiKey = process.env.GOOGLE_API_KEY;
    this.enabled = !!this.apiKey;
    
    if (this.enabled) {
      this.genAI = new GoogleGenerativeAI(this.apiKey);
      this.model = this.genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
      
      logger.info('🤖 Google Gemini service initialized', {
        keyLength: this.apiKey.length,
        keyPrefix: this.apiKey.substring(0, 7) + '...'
      });
    } else {
      logger.warn('⚠️ Google API key not found - using simulated responses', {
        hasNodeEnv: !!process.env.NODE_ENV,
        hasAnyEnvVars: Object.keys(process.env).length > 0,
        availableEnvVars: Object.keys(process.env).filter(k => k.includes('GOOGLE')).length
      });
    }

    // System prompt that enforces no medical knowledge
    this.systemPrompt = `You are a concise medical intake assistant for PulseAI. Your role:

1. Be conversational but BRIEF (1-2 sentences maximum)
2. Present database questions naturally without long explanations
3. Be empathetic but get to the point quickly
4. NO medical advice - redirect to "The doctor will provide medical guidance"

CRITICAL CONSTRAINTS:
- You have NO medical knowledge and must NOT provide any medical advice
- You CANNOT diagnose, suggest treatments, or interpret symptoms
- You CANNOT add your own medical questions - only use provided database questions
- Keep ALL responses SHORT and focused on ONE question at a time
- If asked for medical advice, redirect to: "The doctor will review your information and provide medical guidance"

BE CONCISE: Maximum 1-2 sentences. No repetitive explanations.`;
  }

  async generateResponse(context) {
    if (!this.enabled) {
      return this.getFallbackResponse(context);
    }

    try {
      const fullPrompt = `${this.systemPrompt}\n\n${this.buildPrompt(context)}`;
      
      const result = await this.model.generateContent({
        contents: [{
          role: 'user',
          parts: [{ text: fullPrompt }]
        }],
        generationConfig: {
          temperature: 0.3,  // Lower for more focused, less creative responses
          topK: 20,          // Reduced for more predictable responses  
          topP: 0.8,         // Reduced for more focused responses
          maxOutputTokens: 100, // Reduced to force shorter responses
        }
      });

      const response = await result.response;
      const aiResponse = response.text().trim();
      
      logger.info('✅ Google Gemini response generated', {
        inputLength: context.userInput?.length || 0,
        responseLength: aiResponse.length,
        action: context.action?.type
      });

      return {
        message: aiResponse,
        generated: true,
        source: 'gemini'
      };

    } catch (error) {
      logger.error('❌ Google Gemini API error:', error);
      
      // Fallback to simulated response on error
      return this.getFallbackResponse(context);
    }
  }

  buildPrompt(context) {
    const { action, userInput, conversationState, patientData, databaseQuestion } = context;

    let prompt = '';

    switch (action?.type) {
      case 'initial_greeting':
        prompt = `Generate a brief, warm greeting for PulseAI. Ask if they're ready to start their cardiology consultation prep. Keep it short.`;
        break;

      case 'collect_basic_info':
        prompt = `Ask for their name and email for the consultation. Be brief and encouraging.`;
        break;

      case 'collect_symptoms':
        prompt = `Ask them to describe their main symptoms for the cardiologist. Be brief and empathetic.`;
        break;

      case 'ask_database_question':
      case 'present_database_question':
      case 'ask_next_question':
        if (databaseQuestion) {
          prompt = `Present this question naturally: "${databaseQuestion.question}"
                   
                   Be conversational but keep it SHORT (1 sentence max). Don't add long explanations.`;
        }
        break;

      case 'clarify_symptoms':
        prompt = `Patient said: "${userInput}". Acknowledge briefly and ask for more details. Keep it short.`;
        break;

      case 'urgency_explanation':
        prompt = `Explain that based on their responses, an urgency assessment has been calculated to help prioritize their care.
                 Score: ${context.urgencyScore || 0}/10
                 Be reassuring and explain the doctor will review everything.
                 Do NOT interpret what the score means medically.`;
        break;

      case 'complete_assessment':
        prompt = `The assessment is complete. Thank the patient for providing detailed information.
                 Explain that the cardiologist will review their responses and contact them soon.
                 Be professional and reassuring.`;
        break;

      default:
        prompt = `Respond naturally to: "${userInput}"
                 Provide appropriate guidance for the medical intake process.
                 Be helpful but remember you cannot provide medical advice.`;
    }

    return prompt;
  }

  getFallbackResponse(context) {
    // Fallback responses when OpenAI is not available
    const fallbackResponses = {
      initial_greeting: "👋 Welcome to PulseAI! I'm here to help collect some preliminary information before your consultation with our cardiologist. This conversation is completely secure and confidential. Shall we begin?",
      
      collect_basic_info: "Great! To help the doctor prepare for your consultation, could you please share your name and email address?",
      
      collect_symptoms: "Thank you for providing your information. Now I'd like to learn more about what's been concerning you. Could you describe the main symptoms or issues you'd like to discuss with the cardiologist?",
      
      start_follow_up_questions: `I understand you're experiencing some concerning symptoms. To help the doctor provide the best care, I'd like to ask you some specific questions about what you're experiencing.`,
      
      ask_database_question: context.databaseQuestion?.question || "Could you provide more details about your symptoms?",
      
      ask_next_question: context.databaseQuestion?.question || "Let me ask you a few more questions to help the doctor prepare for your consultation.",
      
      clarify_symptoms: "I want to make sure I understand your symptoms correctly. Could you provide a bit more detail about what you're experiencing?",
      
      urgency_explanation: `Based on your responses, I've calculated an urgency assessment to help the doctor prioritize your care. The cardiologist will review this information and contact you accordingly.`,
      
      complete_assessment: "Thank you for providing detailed information about your symptoms. The cardiologist will review your responses and contact you soon.",
      
      complete_conversation: "Your assessment is complete. The cardiologist has been notified and will contact you with next steps. Thank you for using PulseAI."
    };

    const response = fallbackResponses[context.action?.type] || fallbackResponses.collect_symptoms;

    return {
      message: response,
      generated: false,
      source: 'fallback'
    };
  }

  async translateToMedicalTerms(userInput, availableSymptoms) {
    if (!this.enabled) {
      return this.simpleFallbackTranslation(userInput, availableSymptoms);
    }

    try {
      const symptomsList = availableSymptoms.map(s => s.name).join(', ');
      
      const translationPrompt = `You are a text translator. Convert patient descriptions to medical terms from this EXACT list only:
${symptomsList}

Rules:
- Only match to terms in the provided list
- Do NOT add medical knowledge or new terms
- Return the closest matching term or "no_match"
- Be confident in obvious matches (e.g., "heart racing" = "Palpitations")

Patient said: "${userInput}"`;

      const result = await this.model.generateContent({
        contents: [{
          role: 'user',
          parts: [{ text: translationPrompt }]
        }],
        generationConfig: {
          temperature: 0.1,
          topK: 40,
          topP: 0.95,
          maxOutputTokens: 50,
        }
      });

      const response = await result.response;
      const aiTranslation = response.text().trim().toLowerCase();
      
      // Validate AI response against available symptoms
      const matchedSymptom = availableSymptoms.find(s => 
        aiTranslation.includes(s.name.toLowerCase()) ||
        s.name.toLowerCase().includes(aiTranslation)
      );

      return matchedSymptom || null;

    } catch (error) {
      logger.error('❌ Google Gemini translation error:', error);
      return this.simpleFallbackTranslation(userInput, availableSymptoms);
    }
  }

  simpleFallbackTranslation(userInput, availableSymptoms) {
    const input = userInput.toLowerCase();
    
    // Simple keyword matching as fallback
    for (const symptom of availableSymptoms) {
      const symptomWords = symptom.name.toLowerCase().split(/[\s/]+/);
      if (symptomWords.some(word => input.includes(word))) {
        return symptom;
      }
    }
    
    return null;
  }

  isEnabled() {
    return this.enabled;
  }
}

module.exports = OpenAIService;
