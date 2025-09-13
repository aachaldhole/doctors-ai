const logger = require('../../utils/logger');

class MedicalFirewall {
  constructor() {
    this.forbiddenPatterns = [
      // Direct medical advice
      /you\s+(have|might\s+have|could\s+have|probably\s+have)/i,
      /this\s+(sounds\s+like|could\s+be|might\s+be|is\s+likely)/i,
      /diagnosis/i,
      /treatment/i,
      /medication/i,
      /prescription/i,
      
      // Certainty expressions about medical conditions
      /definitely/i,
      /certainly/i,
      /without\s+a\s+doubt/i,
      
      // Specific medical condition suggestions
      /heart\s+attack/i,
      /myocardial\s+infarction/i,
      /arrhythmia/i,
      /stroke/i,
      
      // Treatment suggestions
      /you\s+should\s+take/i,
      /i\s+recommend/i,
      /try\s+taking/i,
      /stop\s+taking/i,
      
      // Diagnostic language
      /based\s+on\s+your\s+symptoms/i,
      /this\s+indicates/i,
      /suggests\s+that\s+you/i
    ];

    this.allowedPatterns = [
      // Information collection phrases
      /tell\s+me\s+about/i,
      /describe/i,
      /when\s+did/i,
      /how\s+long/i,
      /what\s+type/i,
      
      // Procedural statements
      /the\s+doctor\s+will/i,
      /this\s+information\s+helps/i,
      /i'll\s+share\s+this/i,
      /thank\s+you\s+for/i,
      
      // Safe medical language
      /important\s+for\s+the\s+doctor/i,
      /helps\s+the\s+cardiologist/i,
      /medical\s+professional/i
    ];

    this.emergencyKeywords = [
      'chest pain', 'difficulty breathing', 'severe pain',
      'sudden onset', 'crushing pain', 'radiating pain',
      'shortness of breath', 'dizziness', 'fainting',
      'heart racing', 'irregular heartbeat'
    ];

    this.redFlagResponses = {
      'chest pain': 'Thank you for sharing that information. Chest pain can have various causes, and the doctor will want to evaluate this carefully.',
      'difficulty breathing': 'I understand you\'re experiencing breathing difficulties. This is important information for the cardiologist to assess.',
      'severe pain': 'I\'ve noted the severity of your pain. The doctor will prioritize reviewing cases with significant discomfort.',
      'default': 'Thank you for providing that information. The doctor will evaluate all your symptoms during the consultation.'
    };
  }

  async validateResponse(response) {
    const validation = {
      isValid: true,
      violations: [],
      riskLevel: 'low',
      sanitizedResponse: response,
      confidence: 1.0
    };

    try {
      // Check for forbidden patterns
      for (const pattern of this.forbiddenPatterns) {
        if (pattern.test(response)) {
          const match = response.match(pattern);
          validation.violations.push({
            type: 'forbidden_pattern',
            pattern: pattern.source,
            match: match ? match[0] : 'unknown',
            severity: 'high'
          });
          validation.isValid = false;
          validation.riskLevel = 'high';
        }
      }

      // Check for emergency keywords that might trigger inappropriate responses
      for (const keyword of this.emergencyKeywords) {
        if (response.toLowerCase().includes(keyword)) {
          // Ensure response doesn't provide medical interpretation
          if (this.containsMedicalInterpretation(response, keyword)) {
            validation.violations.push({
              type: 'emergency_keyword_misuse',
              keyword: keyword,
              severity: 'medium'
            });
            validation.isValid = false;
            validation.riskLevel = 'medium';
          }
        }
      }

      // Advanced validation using context analysis
      const contextValidation = this.validateMedicalContext(response);
      if (!contextValidation.isValid) {
        validation.violations.push(...contextValidation.violations);
        validation.isValid = false;
        validation.riskLevel = Math.max(validation.riskLevel, contextValidation.riskLevel);
      }

      // If invalid, generate safe alternative
      if (!validation.isValid) {
        validation.sanitizedResponse = await this.generateSafeAlternative(response, validation.violations);
        logger.warn('Medical firewall sanitized response', {
          originalLength: response.length,
          violations: validation.violations.length,
          riskLevel: validation.riskLevel
        });
      }

      return validation;

    } catch (error) {
      logger.error('Medical firewall validation error:', error);
      
      // Fail-safe: return safe generic response
      return {
        isValid: false,
        violations: [{ type: 'validation_error', severity: 'high' }],
        riskLevel: 'high',
        sanitizedResponse: this.getGenericSafeResponse(),
        confidence: 0.0
      };
    }
  }

  containsMedicalInterpretation(response, keyword) {
    const interpretationPhrases = [
      'this means',
      'indicates that',
      'suggests',
      'is a sign of',
      'could be',
      'might be',
      'points to'
    ];

    const responseLower = response.toLowerCase();
    return interpretationPhrases.some(phrase => 
      responseLower.includes(phrase) && responseLower.includes(keyword)
    );
  }

  validateMedicalContext(response) {
    const validation = {
      isValid: true,
      violations: [],
      riskLevel: 'low'
    };

    // Check for diagnostic language
    const diagnosticPhrases = [
      'sounds like you have',
      'appears to be',
      'consistent with',
      'typical of',
      'classic symptoms of'
    ];

    for (const phrase of diagnosticPhrases) {
      if (response.toLowerCase().includes(phrase)) {
        validation.violations.push({
          type: 'diagnostic_language',
          phrase: phrase,
          severity: 'high'
        });
        validation.isValid = false;
        validation.riskLevel = 'high';
      }
    }

    // Check for treatment suggestions
    const treatmentPhrases = [
      'you should',
      'i recommend',
      'try to',
      'avoid',
      'take',
      'don\'t take'
    ];

    for (const phrase of treatmentPhrases) {
      if (response.toLowerCase().includes(phrase)) {
        // Allow some safe procedural suggestions
        const safeProcedural = [
          'you should tell the doctor',
          'you should mention this',
          'you should share'
        ];
        
        const isSafe = safeProcedural.some(safe => 
          response.toLowerCase().includes(safe)
        );

        if (!isSafe) {
          validation.violations.push({
            type: 'treatment_suggestion',
            phrase: phrase,
            severity: 'medium'
          });
          validation.isValid = false;
          validation.riskLevel = 'medium';
        }
      }
    }

    return validation;
  }

  async generateSafeAlternative(originalResponse, violations) {
    try {
      // Determine the primary purpose of the response
      const purpose = this.identifyResponsePurpose(originalResponse);
      
      // Generate safe alternative based on purpose
      switch (purpose) {
        case 'question_asking':
          return this.generateSafeQuestion(originalResponse);
        
        case 'information_acknowledgment':
          return this.generateSafeAcknowledgment(originalResponse);
        
        case 'urgency_response':
          return this.generateSafeUrgencyResponse(originalResponse);
        
        case 'completion':
          return this.generateSafeCompletion(originalResponse);
        
        default:
          return this.getGenericSafeResponse();
      }

    } catch (error) {
      logger.error('Error generating safe alternative:', error);
      return this.getGenericSafeResponse();
    }
  }

  identifyResponsePurpose(response) {
    const responseLower = response.toLowerCase();
    
    if (responseLower.includes('?') || responseLower.includes('tell me') || responseLower.includes('describe')) {
      return 'question_asking';
    }
    
    if (responseLower.includes('thank you') || responseLower.includes('understand')) {
      return 'information_acknowledgment';
    }
    
    if (responseLower.includes('urgent') || responseLower.includes('priority') || responseLower.includes('immediate')) {
      return 'urgency_response';
    }
    
    if (responseLower.includes('complete') || responseLower.includes('doctor will') || responseLower.includes('contact')) {
      return 'completion';
    }
    
    return 'general';
  }

  generateSafeQuestion(originalResponse) {
    const safeQuestions = [
      "Could you tell me more about when this started?",
      "How would you describe the intensity of what you're experiencing?",
      "Is there anything else you'd like the doctor to know about this?",
      "Can you describe how this affects your daily activities?",
      "When did you first notice this symptom?"
    ];
    
    return safeQuestions[Math.floor(Math.random() * safeQuestions.length)];
  }

  generateSafeAcknowledgment(originalResponse) {
    const emergencyKeyword = this.emergencyKeywords.find(keyword => 
      originalResponse.toLowerCase().includes(keyword)
    );
    
    if (emergencyKeyword && this.redFlagResponses[emergencyKeyword]) {
      return this.redFlagResponses[emergencyKeyword];
    }
    
    const safeAcknowledgments = [
      "Thank you for sharing that information with me. This will be helpful for the doctor to review.",
      "I understand. Let me ask you another question that will help the doctor prepare for your consultation.",
      "I've noted that information. Is there anything else about your symptoms you'd like to mention?",
      "Thank you for providing those details. The doctor will want to discuss this with you further."
    ];
    
    return safeAcknowledgments[Math.floor(Math.random() * safeAcknowledgments.length)];
  }

  generateSafeUrgencyResponse(originalResponse) {
    return "Thank you for providing detailed information. Based on what you've shared, I'm prioritizing your case and the cardiologist will be notified promptly to review your symptoms.";
  }

  generateSafeCompletion(originalResponse) {
    return "Thank you for completing the assessment. I've gathered important information for the cardiologist, who will review your case and contact you with next steps.";
  }

  getGenericSafeResponse() {
    const safeResponses = [
      "Thank you for that information. Could you tell me more about your symptoms?",
      "I understand. Let me ask you another question that will help the doctor.",
      "I've noted that information. Is there anything else you'd like to share?",
      "Thank you for sharing. The doctor will be able to address your concerns during the consultation."
    ];
    
    return safeResponses[Math.floor(Math.random() * safeResponses.length)];
  }

  // Method to check if response is asking appropriate medical questions
  isAppropriateQuestion(response) {
    const appropriateQuestionPatterns = [
      /when\s+did.*start/i,
      /how\s+long.*experience/i,
      /describe.*pain/i,
      /rate.*severity/i,
      /tell\s+me\s+about/i,
      /any\s+other\s+symptoms/i,
      /medical\s+history/i,
      /medications.*taking/i
    ];

    return appropriateQuestionPatterns.some(pattern => pattern.test(response));
  }

  // Get violation summary for logging
  getViolationSummary(violations) {
    const summary = {
      total: violations.length,
      high: violations.filter(v => v.severity === 'high').length,
      medium: violations.filter(v => v.severity === 'medium').length,
      types: [...new Set(violations.map(v => v.type))]
    };

    return summary;
  }
}

module.exports = MedicalFirewall;
