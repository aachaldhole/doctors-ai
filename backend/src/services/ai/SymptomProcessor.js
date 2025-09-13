const logger = require('../../utils/logger');
const MedicalDataService = require('../data/MedicalDataService');
const OpenAIService = require('./OpenAIService');

class SymptomProcessor {
  constructor() {
    this.medicalDataService = new MedicalDataService();
    this.aiService = OpenAIService.getInstance();
    
    // Cardiology-focused symptom database (fallback for symptoms not in JSON)
    this.symptomDatabase = {
      'chest pain': {
        priority: 'high',
        follow_up_questions: {
          red_flags: [
            {
              question: "Is the chest pain crushing or pressure-like?",
              explanation: "This helps assess the nature and severity of chest discomfort.",
              category: 'red_flags',
              urgencyWeight: 5
            },
            {
              question: "Does the pain radiate to your arm, jaw, or back?",
              explanation: "Radiating pain patterns help determine the cause.",
              category: 'red_flags',
              urgencyWeight: 5
            },
            {
              question: "Are you experiencing shortness of breath with the chest pain?",
              explanation: "Associated breathing difficulties are important to assess.",
              category: 'red_flags',
              urgencyWeight: 5
            }
          ],
          symptom_details: [
            {
              question: "When did the chest pain first start?",
              explanation: "Timing helps understand the progression of symptoms.",
              category: 'symptom_details',
              urgencyWeight: 2
            },
            {
              question: "On a scale of 1-10, how would you rate the severity of the pain?",
              explanation: "Severity rating helps prioritize care.",
              category: 'symptom_details',
              urgencyWeight: 3
            },
            {
              question: "What triggers the chest pain, if anything?",
              explanation: "Triggers help identify the underlying cause.",
              category: 'symptom_details',
              urgencyWeight: 2
            }
          ],
          medical_history: [
            {
              question: "Have you had chest pain like this before?",
              explanation: "Previous episodes help with diagnosis.",
              category: 'medical_history',
              urgencyWeight: 2
            },
            {
              question: "Do you have any history of heart problems?",
              explanation: "Cardiac history is crucial for assessment.",
              category: 'medical_history',
              urgencyWeight: 3
            }
          ]
        }
      },

      'shortness of breath': {
        priority: 'high',
        follow_up_questions: {
          red_flags: [
            {
              question: "Is the shortness of breath sudden or gradual in onset?",
              explanation: "Sudden onset may indicate an urgent condition.",
              category: 'red_flags',
              urgencyWeight: 5
            },
            {
              question: "Are you unable to speak in full sentences due to breathlessness?",
              explanation: "Severe breathing difficulty requires immediate attention.",
              category: 'red_flags',
              urgencyWeight: 5
            }
          ],
          symptom_details: [
            {
              question: "Does the shortness of breath occur at rest or only with activity?",
              explanation: "Activity tolerance helps assess severity.",
              category: 'symptom_details',
              urgencyWeight: 3
            },
            {
              question: "Do you need to sleep with extra pillows due to breathing problems?",
              explanation: "Sleep position changes may indicate heart failure.",
              category: 'symptom_details',
              urgencyWeight: 3
            }
          ]
        }
      },

      'heart palpitations': {
        priority: 'medium',
        follow_up_questions: {
          red_flags: [
            {
              question: "Do the palpitations cause chest pain or dizziness?",
              explanation: "Associated symptoms may indicate serious arrhythmias.",
              category: 'red_flags',
              urgencyWeight: 4
            }
          ],
          symptom_details: [
            {
              question: "How long do the palpitation episodes last?",
              explanation: "Duration helps characterize the type of palpitations.",
              category: 'symptom_details',
              urgencyWeight: 2
            },
            {
              question: "Does your heart feel like it's racing, skipping beats, or fluttering?",
              explanation: "The sensation type helps identify the rhythm problem.",
              category: 'symptom_details',
              urgencyWeight: 2
            }
          ]
        }
      },

      'dizziness': {
        priority: 'medium',
        follow_up_questions: {
          red_flags: [
            {
              question: "Have you fainted or nearly fainted?",
              explanation: "Fainting episodes may indicate serious heart rhythm problems.",
              category: 'red_flags',
              urgencyWeight: 4
            }
          ],
          symptom_details: [
            {
              question: "Does the dizziness occur when you stand up?",
              explanation: "Positional dizziness may indicate blood pressure issues.",
              category: 'symptom_details',
              urgencyWeight: 2
            }
          ]
        }
      },

      'fatigue': {
        priority: 'low',
        follow_up_questions: {
          symptom_details: [
            {
              question: "Has your exercise tolerance decreased recently?",
              explanation: "Changes in activity tolerance may indicate heart problems.",
              category: 'symptom_details',
              urgencyWeight: 2
            },
            {
              question: "Do you feel tired even after resting?",
              explanation: "Persistent fatigue may indicate heart failure.",
              category: 'symptom_details',
              urgencyWeight: 2
            }
          ]
        }
      },

      'leg swelling': {
        priority: 'medium',
        follow_up_questions: {
          symptom_details: [
            {
              question: "Is the swelling in one leg or both legs?",
              explanation: "Bilateral swelling may indicate heart failure.",
              category: 'symptom_details',
              urgencyWeight: 3
            },
            {
              question: "Is the swelling worse at the end of the day?",
              explanation: "Pattern of swelling helps identify the cause.",
              category: 'symptom_details',
              urgencyWeight: 2
            }
          ]
        }
      }
    };

    // Question prioritization rules
    this.questionPriorities = {
      red_flags: 1,      // Highest priority
      vital_signs: 2,
      symptom_details: 3,
      medical_history: 4,
      lifestyle_risk_factors: 5,
      psychosocial: 6    // Lowest priority
    };

    this.urgencyWeights = {
      red_flags: 5,
      vital_signs: 3,
      symptom_details: 2,
      medical_history: 2,
      lifestyle_risk_factors: 1,
      psychosocial: 1
    };
  }

  async getNextQuestion(symptom, answeredQuestions = []) {
    try {
      logger.info('Getting next question for symptom', { 
        symptom: symptom.name || symptom,
        answeredCount: answeredQuestions.length 
      });

      const symptomName = symptom.name || symptom;
      
      // First try to get questions from medical dataset (JSON file)
      const medicalDataQuestions = this.medicalDataService.getFollowUpQuestions(symptomName);
      if (medicalDataQuestions && typeof medicalDataQuestions === 'object') {
        // Convert categorized questions to flat array
        const allQuestions = [];
        const questionCategories = ['symptom_details', 'vital_signs', 'medical_history', 'past_medical_history', 'lifestyle_risk_factors'];
        
        for (const category of questionCategories) {
          if (medicalDataQuestions[category] && Array.isArray(medicalDataQuestions[category])) {
            medicalDataQuestions[category].forEach(q => {
              allQuestions.push({
                question: q,
                category: category,
                urgencyWeight: category === 'vital_signs' ? 4 : category === 'symptom_details' ? 3 : 2
              });
            });
          }
        }
        
        logger.info('Using medical dataset questions', { 
          symptom: symptomName,
          questionsAvailable: allQuestions.length,
          categories: Object.keys(medicalDataQuestions)
        });
        
        // Filter out already asked questions
        const askedQuestionTexts = answeredQuestions
          .filter(q => q && q.question && typeof q.question === 'string')
          .map(q => q.question.toLowerCase().trim())
          .filter(text => text.length > 0);
        
        const unansweredQuestions = allQuestions.filter(q => {
          const questionText = q.question.toLowerCase().trim();
          return !askedQuestionTexts.includes(questionText);
        });
        
        if (unansweredQuestions.length > 0) {
          const nextQuestion = unansweredQuestions[0];
          
          // Use AI to present the database question naturally
          const naturalQuestion = await this.enhanceQuestionPresentation({
            question: nextQuestion.question,
            category: nextQuestion.category,
            symptom: symptomName
          });
          
          return {
            question: naturalQuestion.question,
            originalQuestion: nextQuestion.question,  // Store original for filtering
            explanation: naturalQuestion.explanation,
            category: nextQuestion.category,
            urgencyWeight: nextQuestion.urgencyWeight,
            source: 'medical_dataset',
            aiEnhanced: naturalQuestion.aiGenerated
          };
        }
        
        // All medical dataset questions completed for this symptom
        logger.info('All medical dataset questions completed', { 
          symptom: symptomName, 
          totalQuestionsAsked: answeredQuestions.length 
        });
        return null; // Signal end of symptom-specific questions
      }
      
      // Fallback to hardcoded database (only if medical dataset not found)
      const symptomNameLower = symptomName.toLowerCase();
      const symptomData = this.symptomDatabase[symptomNameLower];

      if (!symptomData) {
        logger.warn('Symptom not found in any database', { symptom: symptomName });
        return this.getGenericQuestion();
      }

      // Get all available questions for this symptom
      const allQuestions = this.getAllQuestionsForSymptom(symptomData);
      
      // Filter out already asked questions (for hardcoded database)
      const askedQuestionTexts = answeredQuestions
        .filter(q => q && q.question && typeof q.question === 'string')
        .map(q => q.question.toLowerCase().trim())
        .filter(text => text.length > 0);
      
      const unansweredQuestions = allQuestions.filter(q => 
        !askedQuestionTexts.includes(q.question.toLowerCase())
      );

      if (unansweredQuestions.length === 0) {
        logger.info('All questions answered for symptom', { symptom: symptomName });
        return null; // No more questions
      }

      // Sort by priority and urgency weight
      const prioritizedQuestions = this.prioritizeQuestions(unansweredQuestions);
      
      const nextQuestion = prioritizedQuestions[0];
      
      logger.info('Next question selected', {
        symptom: symptomName,
        category: nextQuestion.category,
        priority: this.questionPriorities[nextQuestion.category]
      });

      return nextQuestion;

    } catch (error) {
      logger.error('Error getting next question:', error);
      return this.getGenericQuestion();
    }
  }

  getAllQuestionsForSymptom(symptomData) {
    const questions = [];
    
    Object.keys(symptomData.follow_up_questions).forEach(category => {
      symptomData.follow_up_questions[category].forEach(question => {
        questions.push({
          ...question,
          priority: this.questionPriorities[category] || 999
        });
      });
    });

    return questions;
  }

  prioritizeQuestions(questions) {
    return questions.sort((a, b) => {
      // First, sort by priority (lower number = higher priority)
      if (a.priority !== b.priority) {
        return a.priority - b.priority;
      }
      
      // Then by urgency weight (higher weight = higher priority)
      return (b.urgencyWeight || 0) - (a.urgencyWeight || 0);
    });
  }

  getGenericQuestion() {
    const genericQuestions = [
      {
        question: "Can you tell me more about when this symptom started?",
        explanation: "Timing helps the doctor understand your condition better.",
        category: 'symptom_details',
        urgencyWeight: 2
      },
      {
        question: "How would you describe the severity of this symptom?",
        explanation: "Severity helps prioritize your care.",
        category: 'symptom_details',
        urgencyWeight: 2
      },
      {
        question: "Does anything make this symptom better or worse?",
        explanation: "Triggers and relieving factors help with diagnosis.",
        category: 'symptom_details',
        urgencyWeight: 1
      }
    ];

    return genericQuestions[Math.floor(Math.random() * genericQuestions.length)];
  }

  // Identify symptoms from user input
  identifySymptoms(userInput) {
    const identifiedSymptoms = [];
    const inputLower = userInput.toLowerCase();

    Object.keys(this.symptomDatabase).forEach(symptom => {
      if (inputLower.includes(symptom)) {
        identifiedSymptoms.push({
          name: symptom,
          confidence: this.calculateSymptomConfidence(symptom, inputLower),
          priority: this.symptomDatabase[symptom].priority
        });
      }
    });

    // Sort by confidence and priority
    return identifiedSymptoms.sort((a, b) => {
      if (a.confidence !== b.confidence) {
        return b.confidence - a.confidence;
      }
      
      const priorityOrder = { 'high': 1, 'medium': 2, 'low': 3 };
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    });
  }

  calculateSymptomConfidence(symptom, input) {
    const exactMatch = input.includes(symptom) ? 1.0 : 0;
    
    // Check for partial matches and synonyms
    const synonyms = {
      'chest pain': ['chest discomfort', 'chest pressure', 'chest tightness'],
      'shortness of breath': ['breathless', 'breathing problems', 'can\'t breathe'],
      'heart palpitations': ['heart racing', 'heart fluttering', 'irregular heartbeat'],
      'dizziness': ['lightheaded', 'dizzy spells', 'feeling faint'],
      'fatigue': ['tired', 'exhausted', 'weakness', 'low energy'],
      'leg swelling': ['swollen legs', 'leg edema', 'ankle swelling']
    };

    if (exactMatch) return 1.0;

    if (synonyms[symptom]) {
      for (const synonym of synonyms[symptom]) {
        if (input.includes(synonym)) {
          return 0.8;
        }
      }
    }

    return 0;
  }

  // Get question statistics for a symptom
  getSymptomQuestionStats(symptom) {
    const symptomData = this.symptomDatabase[symptom.toLowerCase()];
    if (!symptomData) return null;

    const stats = {
      symptom: symptom,
      priority: symptomData.priority,
      totalQuestions: 0,
      questionsByCategory: {}
    };

    Object.keys(symptomData.follow_up_questions).forEach(category => {
      const questionCount = symptomData.follow_up_questions[category].length;
      stats.questionsByCategory[category] = questionCount;
      stats.totalQuestions += questionCount;
    });

    return stats;
  }

  // Check if enough questions have been answered for a symptom
  hasAskedSufficientQuestions(symptom, answeredQuestions) {
    const symptomData = this.symptomDatabase[symptom.toLowerCase()];
    if (!symptomData) return true;

    const redFlagQuestions = symptomData.follow_up_questions.red_flags || [];
    const symptomDetailQuestions = symptomData.follow_up_questions.symptom_details || [];
    
    // Must ask at least all red flag questions and some symptom details
    const redFlagsAsked = redFlagQuestions.length;
    const symptomDetailsAsked = Math.min(symptomDetailQuestions.length, 2);
    
    const answeredRedFlags = answeredQuestions.filter(q => 
      q.category === 'red_flags'
    ).length;
    
    const answeredSymptomDetails = answeredQuestions.filter(q => 
      q.category === 'symptom_details'
    ).length;

    return answeredRedFlags >= redFlagsAsked && 
           answeredSymptomDetails >= symptomDetailsAsked;
  }

  // Get completion percentage for symptom assessment
  getCompletionPercentage(symptom, answeredQuestions) {
    const symptomData = this.symptomDatabase[symptom.toLowerCase()];
    if (!symptomData) return 100;

    const allQuestions = this.getAllQuestionsForSymptom(symptomData);
    const answeredCount = answeredQuestions.length;
    
    return Math.min((answeredCount / allQuestions.length) * 100, 100);
  }

  // Get list of all supported symptoms
  getSupportedSymptoms() {
    return Object.keys(this.symptomDatabase).map(symptom => ({
      name: symptom,
      priority: this.symptomDatabase[symptom].priority,
      questionCount: this.getAllQuestionsForSymptom(this.symptomDatabase[symptom]).length
    }));
  }

  // Validate if a symptom is cardiology-related
  isCardiologySymptom(symptom) {
    return Object.keys(this.symptomDatabase).includes(symptom.toLowerCase());
  }

  /**
   * Enhance database question presentation using AI
   * Maintains exact medical content while making it conversational
   */
  async enhanceQuestionPresentation({ question, category, symptom }) {
    try {
      if (!this.aiService.isEnabled()) {
        // Fallback to professional but basic presentation
        return {
          question: question,
          explanation: this.getFallbackExplanation(category),
          aiGenerated: false
        };
      }

      logger.info('🤖 Enhancing question presentation with AI', {
        originalQuestion: question,
        category: category,
        symptom: symptom
      });

      const context = {
        action: { type: 'present_database_question' },
        databaseQuestion: {
          question: question,
          category: category,
          symptom: symptom
        }
      };

      const aiResponse = await this.aiService.generateResponse(context);
      
      // If AI failed and returned a fallback, use the original database question
      if (!aiResponse.generated || aiResponse.source === 'fallback') {
        logger.info('🔧 AI enhancement failed, using original database question', {
          originalQuestion: question,
          aiResponse: aiResponse.message.substring(0, 50) + '...'
        });
        return {
          question: question,
          explanation: this.getFallbackExplanation(category),
          aiGenerated: false
        };
      }
      
      return {
        question: aiResponse.message,
        explanation: this.getCategoryExplanation(category),
        aiGenerated: aiResponse.generated
      };

    } catch (error) {
      logger.warn('⚠️ AI question enhancement failed, using original database question:', error.message);
      
      return {
        question: question,
        explanation: this.getFallbackExplanation(category),
        aiGenerated: false
      };
    }
  }

  getFallbackExplanation(category) {
    const explanations = {
      'symptom_details': 'This information helps the doctor understand your symptoms better.',
      'vital_signs': 'These details help assess the severity of your condition.',
      'medical_history': 'Your medical background is important for proper evaluation.',
      'past_medical_history': 'Previous health conditions help provide context.',
      'lifestyle_risk_factors': 'Lifestyle factors can be relevant to your care.',
      'red_flags': 'This is important for identifying urgent concerns.'
    };
    
    return explanations[category] || 'This information helps the doctor provide better care.';
  }

  getCategoryExplanation(category) {
    const explanations = {
      'symptom_details': 'Understanding the specifics of your symptoms helps the doctor make accurate assessments.',
      'vital_signs': 'These measurements are crucial for evaluating your condition\'s severity.',
      'medical_history': 'Your medical history provides important context for your current symptoms.',
      'past_medical_history': 'Previous health conditions help the doctor understand potential connections.',
      'lifestyle_risk_factors': 'Your lifestyle can provide valuable insights into your health.',
      'red_flags': 'These questions help identify symptoms that may need immediate attention.'
    };
    
    return explanations[category] || 'This information helps provide comprehensive care.';
  }
}

module.exports = SymptomProcessor;
