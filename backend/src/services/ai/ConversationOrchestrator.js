const MedicalFirewall = require('./MedicalFirewall');
const UrgencyProcessor = require('./UrgencyProcessor');
const SymptomProcessor = require('./SymptomProcessor');
const MedicalDataService = require('../data/MedicalDataService');
const OpenAIService = require('./OpenAIService');
const logger = require('../../utils/logger');

class ConversationOrchestrator {
  constructor() {
    this.firewall = new MedicalFirewall();
    this.urgencyProcessor = new UrgencyProcessor();
    this.symptomProcessor = new SymptomProcessor();
    this.medicalDataService = new MedicalDataService();
    this.aiService = OpenAIService.getInstance();
    
    this.conversationTemplates = {
      greeting: "You are a medical assistant helping collect patient information. Be empathetic and professional. Ask for their name, email, and gender to begin the assessment.",
      
      basic_info: "Ask the patient for their basic information including name, email, age, and gender. Explain that this information helps the doctor prepare for their consultation.",
      
      symptom_collection: "Ask the patient to describe their main symptoms or concerns. Be supportive and encouraging. Focus on getting a clear description of what they're experiencing.",
      
      follow_up: "Ask specific medical questions based on the symptom database. Explain why this information is important for the doctor. Be professional but empathetic.",
      
      urgency_assessment: "Based on the responses, assess urgency appropriately. If high urgency is detected, reassure the patient and explain that their case will be prioritized.",
      
      summary: "Summarize the collected information professionally. Explain that the doctor will be contacted and provide estimated response time based on urgency level."
    };

    this.stateTransitions = {
      'GREETING': ['BASIC_INFO'],
      'BASIC_INFO': ['SYMPTOM_COLLECTION'],
      'SYMPTOM_COLLECTION': ['FOLLOW_UP_QUESTIONS'],
      'FOLLOW_UP_QUESTIONS': ['FOLLOW_UP_QUESTIONS', 'URGENCY_ASSESSMENT', 'SUMMARY'],
      'URGENCY_ASSESSMENT': ['SUMMARY', 'COMPLETED'],
      'SUMMARY': ['COMPLETED'],
      'COMPLETED': []
    };
  }

  async processConversationTurn(sessionId, userInput, conversationState, options = {}) {
    const startTime = Date.now();
    
    try {
      logger.info(`Processing conversation turn for session: ${sessionId}`, {
        currentState: conversationState.state,
        inputLength: userInput.length,
        urgencyScore: conversationState.urgencyScore || 0
      });

      // Analyze urgency in user input
      const urgencyUpdate = await this.urgencyProcessor.analyzeInput(
        userInput,
        conversationState
      );

      // Determine next action based on conversation state
      const nextAction = await this.determineNextAction(
        conversationState,
        userInput,
        urgencyUpdate
      );

      // Generate appropriate response
      const response = await this.generateContextualResponse(
        sessionId,
        userInput,
        conversationState,
        nextAction,
        options
      );

      // Validate response for medical safety
      const validation = await this.firewall.validateResponse(response.message);
      
      if (!validation.isValid) {
        response.message = validation.sanitizedResponse;
        logger.warn(`Response sanitized for session: ${sessionId}`, {
          violations: validation.violations
        });
      }

      // Determine state change
      const stateChange = this.shouldChangeState(nextAction, conversationState);

      const result = {
        message: response.message,
        nextAction,
        urgencyUpdate,
        stateChange,
        metadata: {
          processingTime: Date.now() - startTime,
          safetyViolations: validation.violations,
          confidence: response.confidence,
          fallbackUsed: response.fallbackUsed || false
        }
      };

      logger.info(`Conversation turn completed for session: ${sessionId}`, {
        processingTime: result.metadata.processingTime,
        nextAction: nextAction.type,
        urgencyScore: urgencyUpdate?.urgencyScore || 0,
        stateChange: stateChange
      });

      return result;

    } catch (error) {
      logger.error(`Conversation processing error for session: ${sessionId}:`, error);
      return this.generateErrorResponse(conversationState, error);
    }
  }

  async determineNextAction(conversationState, userInput, urgencyUpdate) {
    const { state, patientData, collectedSymptoms, responses } = conversationState;
    const urgencyScore = urgencyUpdate?.urgencyScore || conversationState.urgencyScore || 0;

    switch (state) {
      case 'GREETING':
        // Handle initial greeting specially
        if (userInput === 'initial_greeting') {
          return {
            type: 'initial_greeting',
            category: 'greeting',
            priority: 'high',
            message: 'Sending initial welcome greeting'
          };
        }
        
        return {
          type: 'collect_basic_info',
          category: 'basic_info',
          priority: 'high',
          message: 'Initial greeting completed, collecting basic information'
        };

      case 'BASIC_INFO':
        if (this.hasRequiredBasicInfo(patientData, userInput)) {
          return {
            type: 'collect_symptoms',
            category: 'symptoms',
            priority: 'high',
            message: 'Basic information collected, moving to symptom collection'
          };
        }
        return {
          type: 'continue_basic_info',
          category: 'basic_info',
          priority: 'high',
          message: 'Continue collecting required basic information'
        };

      case 'SYMPTOM_COLLECTION':
        const extractedSymptom = await this.extractSymptomFromInput(userInput);
        if (extractedSymptom) {
          return {
            type: 'start_follow_up_questions',
            category: 'follow_up',
            symptom: extractedSymptom,
            priority: urgencyScore > 6 ? 'urgent' : 'normal',
            message: `Symptom identified: ${extractedSymptom}, starting follow-up questions`
          };
        }
        return {
          type: 'clarify_symptoms',
          category: 'symptoms',
          priority: 'normal',
          message: 'Symptom unclear, requesting clarification'
        };

      case 'FOLLOW_UP_QUESTIONS':
        // Get next question from symptom processor
        const nextQuestion = await this.getNextQuestion(conversationState);
        
        if (nextQuestion) {
          return {
            type: 'ask_next_question',
            category: nextQuestion.category,
            question: nextQuestion,
            priority: this.getQuestionPriority(nextQuestion, urgencyScore),
            message: `Next question prepared: ${nextQuestion.category}`
          };
        }

        // Check if we need urgency assessment
        if (urgencyScore > 6) {
          return {
            type: 'urgency_assessment',
            category: 'red_flags',
            priority: 'urgent',
            message: 'High urgency detected, conducting urgency assessment'
          };
        }

        // Move to summary if enough information collected
        if (this.hasSufficientInformation(conversationState)) {
          return {
            type: 'complete_assessment',
            category: 'summary',
            priority: 'high',
            message: 'Sufficient information collected, preparing summary'
          };
        }

        // If we reach here, all symptom-specific questions are done
        // but we don't have enough general information yet
        logger.info('All symptom questions completed, transitioning to summary', {
          collectedSymptoms: conversationState.collectedSymptoms?.length,
          responseCount: conversationState.responses?.length
        });
        
        return {
          type: 'complete_assessment',
          category: 'summary', 
          priority: 'high',
          message: 'All symptom questions completed, preparing summary'
        };

      case 'URGENCY_ASSESSMENT':
        return {
          type: 'complete_assessment',
          category: 'summary',
          priority: 'urgent',
          message: 'Urgency assessment completed, preparing summary'
        };

      case 'SUMMARY':
        return {
          type: 'complete_conversation',
          category: 'completed',
          priority: 'high',
          message: 'Conversation completed successfully'
        };

      default:
        return {
          type: 'continue_conversation',
          category: 'general',
          priority: 'normal',
          message: 'Continuing conversation flow'
        };
    }
  }

  async generateContextualResponse(sessionId, userInput, conversationState, nextAction, options = {}) {
    const template = this.getResponseTemplate(nextAction.type, conversationState);
    const context = this.buildConversationContext(conversationState, nextAction);

    const prompt = this.buildPrompt({
      template,
      context,
      userInput,
      conversationState,
      nextAction,
      options
    });

    try {
      // Generate AI-powered response using database-driven context
      const aiResponse = await this.generateAIResponse(
        prompt, 
        nextAction, 
        userInput, 
        conversationState, 
        conversationState.patientData
      );

      return {
        message: aiResponse,
        confidence: 0.85,
        fallbackUsed: false,
        aiGenerated: this.aiService.isEnabled()
      };

    } catch (error) {
      logger.error(`AI response generation failed for session: ${sessionId}:`, error);
      return this.getFallbackResponse(nextAction.type, conversationState);
    }
  }

  buildPrompt({ template, context, userInput, conversationState, nextAction, options }) {
    const urgencyLevel = this.getUrgencyLevel(conversationState.urgencyScore || 0);
    
    let prompt = `You are a medical assistant AI helping collect patient information for a cardiologist consultation.

CRITICAL SAFETY RULES:
1. NEVER provide medical diagnosis or advice
2. NEVER suggest what the patient might have
3. ONLY ask questions to collect information for the doctor
4. Be empathetic, professional, and supportive
5. Keep responses concise (2-3 sentences maximum)
6. If patient seems distressed, provide reassurance

CURRENT SITUATION:
- Conversation Phase: ${conversationState.state}
- Urgency Level: ${urgencyLevel}
- Patient's Last Message: "${userInput}"
- Next Action: ${nextAction.type}

CONTEXT:
${context}

${nextAction.question ? `SPECIFIC QUESTION TO ASK: "${nextAction.question.question}"
EXPLANATION: ${nextAction.question.explanation || 'This information helps the doctor provide better care.'}` : ''}

RESPONSE TEMPLATE:
${template}

Generate a professional, empathetic response that follows the safety rules and accomplishes the next action.

RESPONSE:`;

    return prompt;
  }

  async generateAIResponse(prompt, nextAction, userInput = '', conversationState = {}, patientData = {}) {
    try {
      logger.info('🤖 Generating AI-powered response', {
        actionType: nextAction?.type,
        aiEnabled: this.aiService.isEnabled(),
        userInputLength: userInput.length
      });

      // Prepare context for AI - following database-driven rules
      const context = {
        action: nextAction,
        userInput: userInput,
        conversationState: conversationState,
        patientData: patientData,
        urgencyScore: conversationState.urgencyScore
      };

      // For database questions, ensure we pass the exact question from database
      if ((nextAction?.type === 'ask_database_question' || nextAction?.type === 'ask_next_question') && nextAction.question) {
        context.databaseQuestion = {
          question: nextAction.question.question,
          category: nextAction.question.category || nextAction.question.type,
          required: nextAction.question.required
        };
      }

      // Use AI service to generate natural, empathetic response
      const aiResponse = await this.aiService.generateResponse(context);
      
      logger.info('✅ AI response generated', {
        source: aiResponse.source,
        generated: aiResponse.generated,
        responseLength: aiResponse.message.length
      });

      return aiResponse.message;

    } catch (error) {
      logger.error('❌ AI generation failed, using fallback:', error);
      
      // For database questions, prioritize returning the actual question over generic fallbacks
      if ((nextAction?.type === 'ask_database_question' || nextAction?.type === 'ask_next_question') && nextAction?.question?.question) {
        logger.info('🔧 Using database question directly as fallback', {
          question: nextAction.question.question,
          category: nextAction.question.category
        });
        return nextAction.question.question;
      }
      
      // Fallback to basic responses if AI fails
      return this.getFallbackResponse(nextAction);
    }
  }

  getFallbackResponse(nextAction) {
    const responses = {
      initial_greeting: "👋 Welcome to PulseAI! I'm here to help collect some preliminary information before your consultation with our cardiologist. This conversation is completely secure and confidential. Shall we begin?",
      
      collect_basic_info: "Great! To help the doctor prepare for your consultation, could you please share your name and email address?",
      
      collect_symptoms: "Thank you for providing your information. Now I'd like to learn more about what's been concerning you. Could you describe the main symptoms or issues you'd like to discuss with the cardiologist?",
      
      start_follow_up_questions: `Thank you for sharing that you're experiencing ${nextAction?.symptom?.toLowerCase() || 'symptoms'}. To help the doctor better understand your condition, I'd like to ask you some specific questions about it.`,
      
      ask_database_question: nextAction?.question?.question || "Could you provide more details about your symptoms?",
      
      ask_next_question: nextAction?.question?.question || "Let me ask you a few more questions to help the doctor prepare for your consultation.",
      
      clarify_symptoms: "I want to make sure I understand your symptoms correctly. Could you provide a bit more detail about what you're experiencing?",
      
      urgency_assessment: "Based on your responses, I want to make sure we address your concerns promptly. The doctor will be notified about your case.",
      
      complete_assessment: "Thank you for providing detailed information. The cardiologist will review your responses and contact you soon.",
      
      complete_conversation: "Your assessment is complete. The cardiologist has been notified and will contact you with next steps. Thank you for using PulseAI."
    };

    return responses[nextAction?.type] || responses.collect_basic_info;
  }

  getResponseTemplate(actionType, conversationState) {
    const templates = {
      collect_basic_info: "Warmly ask for basic patient information (name, email) needed for the consultation.",
      collect_symptoms: "Ask the patient to describe their main symptoms or concerns in a supportive manner.",
      clarify_symptoms: "Request clarification about the patient's symptoms to ensure accurate information collection.",
      start_follow_up_questions: "Acknowledge the identified symptom and transition to follow-up questions.",
      ask_next_question: "Ask the specific medical question provided and explain its relevance briefly.",
      urgency_assessment: "Acknowledge potential urgency and reassure the patient about prioritized care.",
      complete_assessment: "Thank the patient and explain the next steps in the consultation process.",
      complete_conversation: "Provide closure and final instructions for the patient."
    };

    return templates[actionType] || "Continue the conversation professionally and helpfully.";
  }

  buildConversationContext(conversationState, nextAction) {
    const { patientData, collectedSymptoms, responses, urgencyScore } = conversationState;
    
    let context = `Patient Information Collected:
- Name: ${patientData?.name || 'Not provided'}
- Email: ${patientData?.email || 'Not provided'}
- Symptoms Count: ${collectedSymptoms?.length || 0}
- Questions Answered: ${responses?.length || 0}
- Urgency Score: ${urgencyScore || 0}/10`;

    if (collectedSymptoms?.length > 0) {
      context += `\n- Main Symptoms: ${collectedSymptoms.map(s => s.name).join(', ')}`;
    }

    return context;
  }

  shouldChangeState(nextAction, conversationState) {
    const stateMap = {
      'collect_basic_info': 'BASIC_INFO',
      'collect_symptoms': 'SYMPTOM_COLLECTION', 
      'start_follow_up_questions': 'FOLLOW_UP_QUESTIONS',
      'urgency_assessment': 'URGENCY_ASSESSMENT',
      'complete_assessment': 'SUMMARY',
      'complete_conversation': 'COMPLETED'
    };

    const newState = stateMap[nextAction.type];
    return newState && newState !== conversationState.state ? newState : null;
  }

  // Helper methods
  hasRequiredBasicInfo(patientData, userInput = '') {
    // Check if basic info is already stored
    if (patientData?.name && patientData?.email) {
      return true;
    }
    
    // Try to extract name and email from recent user input
    const extractedInfo = this.extractBasicInfo(userInput);
    if (extractedInfo.name && extractedInfo.email) {
      // Update patient data
      Object.assign(patientData, extractedInfo);
      return true;
    }
    
    return false;
  }

  extractBasicInfo(userInput) {
    const extracted = {};
    
    // Email regex
    const emailMatch = userInput.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    if (emailMatch) {
      extracted.email = emailMatch[0];
    }
    
    // Extract name (before email or standalone)
    let nameCandidate = userInput;
    if (emailMatch) {
      nameCandidate = userInput.replace(emailMatch[0], '').trim();
    }
    
    // Clean up name - remove common prefixes/suffixes and extra spaces
    nameCandidate = nameCandidate
      .replace(/^(hi|hello|my name is|i am|i'm)/i, '')
      .replace(/[^\w\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    
    if (nameCandidate.length >= 2 && nameCandidate.length <= 50) {
      extracted.name = nameCandidate;
    }
    
    return extracted;
  }

  async extractSymptomFromInput(userInput) {
    const inputLower = userInput.toLowerCase().trim();
    
    // Get all symptoms from medical dataset - this is our source of truth
    const allSymptoms = this.medicalDataService.getAllSymptoms();
    
    logger.info('🔍 Extracting symptoms from input', {
      inputLength: userInput.length,
      availableSymptoms: allSymptoms.length,
      aiEnabled: this.aiService.isEnabled()
    });

    // 1. Try exact matches first (most reliable)
    for (const symptomData of allSymptoms) {
      const symptomName = symptomData.name.toLowerCase();
      
      // Check for exact match or contains
      if (inputLower === symptomName || inputLower.includes(symptomName)) {
        logger.info('✅ Exact symptom match found', { symptom: symptomData.name });
        return symptomData.name;
      }
      
      // Check if symptom name contains the input (for shorter inputs)
      if (symptomName.includes(inputLower) && inputLower.length >= 3) {
        logger.info('✅ Partial symptom match found', { symptom: symptomData.name });
        return symptomData.name;
      }
    }

    // 2. Use AI to translate natural language to database terms (if available)
    if (this.aiService.isEnabled()) {
      try {
        const aiTranslatedSymptom = await this.aiService.translateToMedicalTerms(userInput, allSymptoms);
        
        if (aiTranslatedSymptom) {
          logger.info('🤖 AI translated symptom successfully', { 
            original: userInput, 
            translated: aiTranslatedSymptom.name 
          });
          
          return aiTranslatedSymptom.name;
        }
      } catch (error) {
        logger.warn('⚠️ AI symptom translation failed, using fallback', error.message);
      }
    }

    // 3. Try database recommendation system
    const recommendation = this.medicalDataService.getSymptomRecommendations([], userInput);
    if (recommendation && recommendation.length > 0 && recommendation[0].confidence > 70) {
      logger.info('📊 Database recommendation match', { 
        symptom: recommendation[0].symptom,
        confidence: recommendation[0].confidence 
      });
      
      return recommendation[0].symptom;
    }
    
    // 4. Final fallback: Rule-based synonym mapping
    const symptomMappings = {
      // Respiratory symptoms
      'cough': 'Cough',
      'coughing': 'Cough', 
      'persistent cough': 'Cough',
      'dry cough': 'Cough',
      'shortness of breath': 'Shortness of Breath (Dyspnea)',
      'breathing difficulty': 'Shortness of Breath (Dyspnea)',
      'can\'t breathe': 'Shortness of Breath (Dyspnea)',
      'hard to breathe': 'Shortness of Breath (Dyspnea)',
      
      // Chest and heart symptoms  
      'chest pain': 'Chest Pain / Discomfort',
      'heart pain': 'Chest Pain / Discomfort',
      'crushing pain': 'Chest Pain / Discomfort',
      'chest discomfort': 'Chest Pain / Discomfort',
      'heart palpitations': 'Heart Palpitations',
      'palpitations': 'Heart Palpitations',
      'heart racing': 'Heart Palpitations',
      'irregular heartbeat': 'Heart Palpitations',
      
      // Throat and swallowing symptoms
      'throat pain': 'Difficulty Swallowing (Dysphagia)',
      'sore throat': 'Difficulty Swallowing (Dysphagia)',
      'difficulty swallowing': 'Difficulty Swallowing (Dysphagia)',
      'trouble swallowing': 'Difficulty Swallowing (Dysphagia)',
      'painful swallowing': 'Difficulty Swallowing (Dysphagia)',
      
      // Mouth and dryness symptoms
      'dryness': 'Dry Mouth (Xerostomia)',
      'dry mouth': 'Dry Mouth (Xerostomia)',
      'mouth dryness': 'Dry Mouth (Xerostomia)',
      'thirsty': 'Dry Mouth (Xerostomia)',
      
      // Pain symptoms
      'neck pain': 'Pain in the Jaw, Neck, or Arm',
      'jaw pain': 'Pain in the Jaw, Neck, or Arm',
      'arm pain': 'Pain in the Jaw, Neck, or Arm',
      
      // General symptoms
      'dizziness': 'Dizziness / Lightheadedness',
      'dizzy': 'Dizziness / Lightheadedness',
      'lightheaded': 'Dizziness / Lightheadedness',
      'fatigue': 'Fatigue / Tiredness',
      'tired': 'Fatigue / Tiredness',
      'exhausted': 'Fatigue / Tiredness',
      'weakness': 'Fatigue / Tiredness',
      'swelling': 'Edema (Swelling)',
      'leg swelling': 'Edema (Swelling)',
      'puffy': 'Edema (Swelling)',
      'bloated': 'Edema (Swelling)'
    };
    
    // Check for multiple symptoms in input
    const foundSymptoms = [];
    for (const [key, value] of Object.entries(symptomMappings)) {
      if (inputLower.includes(key)) {
        logger.info('🔄 Synonym match found', { input: key, symptom: value });
        foundSymptoms.push(value);
      }
    }
    
    if (foundSymptoms.length > 0) {
      // Return the first symptom for now, but log all found symptoms
      if (foundSymptoms.length > 1) {
        logger.info('🔄 Multiple symptoms detected', { 
          allSymptoms: foundSymptoms,
          returningFirst: foundSymptoms[0] 
        });
      }
      return foundSymptoms[0];
    }
    
    logger.info('❌ No symptom match found for input');
    return null;
  }

  async getNextQuestion(conversationState) {
    // Use symptom processor to get next question
    const { collectedSymptoms, askedQuestions = [] } = conversationState;
    
    if (collectedSymptoms?.length > 0) {
      const mainSymptom = collectedSymptoms[0];
      return await this.symptomProcessor.getNextQuestion(mainSymptom, askedQuestions);
    }
    
    return null;
  }

  hasSufficientInformation(conversationState) {
    const { collectedSymptoms, responses } = conversationState;
    return (collectedSymptoms?.length >= 1) && (responses?.length >= 3);
  }

  getQuestionPriority(question, urgencyScore) {
    if (question.category === 'red_flags' || urgencyScore > 6) return 'urgent';
    if (question.category === 'vital_signs' || urgencyScore > 3) return 'high';
    return 'normal';
  }

  getUrgencyLevel(urgencyScore) {
    if (urgencyScore >= 7) return 'HIGH';
    if (urgencyScore >= 4) return 'MEDIUM';
    return 'LOW';
  }

  getFallbackResponse(actionType, conversationState) {
    const fallbacks = {
      collect_basic_info: "Hello! I'm here to help collect information before your cardiology consultation. Could you please share your name and email address?",
      collect_symptoms: "Thank you. Could you please tell me about the symptoms you'd like to discuss with the cardiologist?",
      ask_next_question: conversationState?.nextAction?.question?.question || conversationState?.currentQuestion?.question || "I have a few questions that will help the doctor understand your situation better.",
      complete_assessment: "Thank you for providing this information. I'll now contact the cardiologist for you."
    };

    return {
      message: fallbacks[actionType] || "I'm here to help you prepare for your consultation. How can I assist you?",
      confidence: 0.5,
      fallbackUsed: true
    };
  }

  generateErrorResponse(conversationState, error) {
    logger.error('Generating error response:', error);
    
    return {
      message: "I apologize for the technical difficulty. Could you please repeat your last message?",
      nextAction: { type: 'retry', priority: 'normal' },
      urgencyUpdate: null,
      stateChange: null,
      metadata: { 
        error: true, 
        errorMessage: error.message,
        processingTime: 0
      }
    };
  }
}

module.exports = ConversationOrchestrator;

