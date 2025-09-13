const logger = require('../../utils/logger');

class EnhancedUrgencyProcessor {
  constructor() {
    // Advanced urgency scoring weights
    this.categoryWeights = {
      red_flags: 5.0,
      vital_signs: 3.5,
      symptom_details: 2.0,
      medical_history: 1.5,
      past_medical_history: 1.0,
      lifestyle_risk_factors: 0.8,
      psychosocial: 0.5
    };

    // High-risk keyword patterns with severity scores
    this.urgencyKeywords = {
      immediate: {
        keywords: [
          'sudden', 'severe', 'crushing', 'radiating', 'unconscious',
          'difficulty breathing', 'chest pressure', 'sudden onset',
          'stabbing pain', 'can\'t breathe', 'passing out', 'fainting'
        ],
        multiplier: 3.0
      },
      high: {
        keywords: [
          'sharp pain', 'throbbing', 'intense', 'worsening', 'spreading',
          'nausea', 'sweating', 'dizzy', 'shortness of breath',
          'irregular heartbeat', 'palpitations', 'tight chest'
        ],
        multiplier: 2.0
      },
      moderate: {
        keywords: [
          'uncomfortable', 'aching', 'pressure', 'tired', 'weakness',
          'mild pain', 'occasional', 'comes and goes'
        ],
        multiplier: 1.0
      },
      low: {
        keywords: [
          'slight', 'minor', 'barely noticeable', 'rare', 'infrequent'
        ],
        multiplier: 0.5
      }
    };

    // Risk factor combinations that increase urgency
    this.riskCombinations = [
      {
        symptoms: ['chest pain', 'shortness of breath'],
        history: ['heart disease', 'diabetes'],
        multiplier: 2.5,
        reason: 'Cardiac risk factors with concerning symptoms'
      },
      {
        symptoms: ['chest pain', 'radiating pain'],
        demographics: ['age > 50', 'male'],
        multiplier: 2.0,
        reason: 'Classic heart attack presentation'
      },
      {
        symptoms: ['sudden onset', 'severe pain'],
        category: 'any',
        multiplier: 3.0,
        reason: 'Acute onset requiring immediate attention'
      }
    ];

    // Temporal patterns that affect urgency
    this.temporalFactors = {
      'sudden': 3.0,
      'gradual': 1.0,
      'intermittent': 1.2,
      'constant': 1.8,
      'worsening': 2.0,
      'improving': 0.8,
      'at night': 1.3,
      'during exercise': 1.8,
      'at rest': 1.5
    };
  }

  async processUrgencyAssessment(conversationData) {
    const { 
      collectedSymptoms, 
      responses, 
      patientData, 
      currentUrgencyScore = 0 
    } = conversationData;

    try {
      // Calculate base urgency from responses
      const responseScore = await this.calculateResponseUrgency(responses);
      
      // Factor in symptom severity and combinations
      const symptomScore = await this.calculateSymptomUrgency(collectedSymptoms);
      
      // Consider patient risk factors
      const riskFactorScore = await this.calculateRiskFactorUrgency(patientData, responses);
      
      // Analyze temporal patterns
      const temporalScore = await this.analyzeTemporalPatterns(responses);
      
      // Calculate composite urgency score
      const compositeScore = this.calculateCompositeUrgency({
        response: responseScore,
        symptom: symptomScore,
        riskFactor: riskFactorScore,
        temporal: temporalScore
      });

      // Determine if escalation is required
      const escalationRequired = this.determineEscalation(compositeScore, conversationData);
      
      // Get specific risk factors that contributed to the score
      const contributingFactors = this.identifyContributingFactors(
        responses, 
        collectedSymptoms, 
        patientData
      );

      const assessment = {
        urgencyScore: Math.min(compositeScore, 10), // Cap at 10
        previousScore: currentUrgencyScore,
        escalationRequired,
        urgencyLevel: this.getUrgencyLevel(compositeScore),
        contributingFactors,
        reasoning: this.generateUrgencyReasoning(compositeScore, contributingFactors),
        recommendedActions: this.getRecommendedActions(compositeScore, escalationRequired),
        scoreBreakdown: {
          responseScore,
          symptomScore,
          riskFactorScore,
          temporalScore,
          finalScore: compositeScore
        },
        timestamp: new Date()
      };

      logger.info('Urgency assessment completed', {
        sessionId: conversationData.sessionId,
        urgencyScore: assessment.urgencyScore,
        escalationRequired: escalationRequired,
        level: assessment.urgencyLevel
      });

      return assessment;

    } catch (error) {
      logger.error('Error in urgency assessment:', error);
      
      // Return safe default assessment
      return {
        urgencyScore: currentUrgencyScore || 3,
        escalationRequired: false,
        urgencyLevel: 'moderate',
        contributingFactors: [],
        reasoning: 'Unable to complete full urgency assessment',
        recommendedActions: ['continue_assessment'],
        error: error.message,
        timestamp: new Date()
      };
    }
  }

  async calculateResponseUrgency(responses) {
    let totalScore = 0;
    let responseCount = 0;

    for (const response of responses) {
      if (!response.answer || !response.category) continue;

      const categoryWeight = this.categoryWeights[response.category] || 1.0;
      const keywordScore = this.analyzeKeywords(response.answer);
      const severityScore = this.extractSeverityScore(response.answer);
      
      const responseScore = (keywordScore + severityScore) * categoryWeight;
      totalScore += responseScore;
      responseCount++;

      logger.debug('Response urgency calculated', {
        category: response.category,
        keywordScore,
        severityScore,
        categoryWeight,
        finalScore: responseScore
      });
    }

    return responseCount > 0 ? totalScore / responseCount : 0;
  }

  analyzeKeywords(answerText) {
    if (!answerText || typeof answerText !== 'string') return 0;

    const text = answerText.toLowerCase();
    let maxScore = 0;

    // Check each urgency level
    Object.entries(this.urgencyKeywords).forEach(([level, config]) => {
      const matchingKeywords = config.keywords.filter(keyword => 
        text.includes(keyword.toLowerCase())
      );

      if (matchingKeywords.length > 0) {
        const score = matchingKeywords.length * config.multiplier;
        maxScore = Math.max(maxScore, score);
      }
    });

    return Math.min(maxScore, 5); // Cap keyword score at 5
  }

  extractSeverityScore(answerText) {
    if (!answerText) return 0;

    const text = answerText.toLowerCase();
    
    // Look for numerical severity ratings
    const numberMatch = text.match(/(\d+)(?:\s*(?:out of|\/)\s*10|\s*\/10)/);
    if (numberMatch) {
      const rating = parseInt(numberMatch[1]);
      return Math.min(rating / 2, 5); // Convert 1-10 scale to 0-5 score
    }

    // Look for descriptive severity
    const severityMappings = {
      'mild': 1,
      'moderate': 2,
      'severe': 4,
      'extreme': 5,
      'unbearable': 5,
      'worst ever': 5
    };

    for (const [term, score] of Object.entries(severityMappings)) {
      if (text.includes(term)) {
        return score;
      }
    }

    return 0;
  }

  async calculateSymptomUrgency(symptoms) {
    if (!symptoms || symptoms.length === 0) return 0;

    let totalScore = 0;
    
    for (const symptom of symptoms) {
      let symptomScore = 0;
      
      // Base urgency by symptom type
      const symptomUrgency = this.getSymptomBaseUrgency(symptom.name);
      
      // Factor in reported severity
      const severityMultiplier = symptom.severity ? (symptom.severity / 10) * 2 : 1;
      
      // Factor in duration (sudden onset is more urgent)
      const durationMultiplier = this.getDurationMultiplier(symptom.duration);
      
      symptomScore = symptomUrgency * severityMultiplier * durationMultiplier;
      totalScore += symptomScore;
    }

    // Check for dangerous symptom combinations
    const combinationBonus = this.checkSymptomCombinations(symptoms);
    
    return (totalScore / symptoms.length) + combinationBonus;
  }

  getSymptomBaseUrgency(symptomName) {
    const urgencyLevels = {
      // High urgency symptoms
      'chest pain': 4.0,
      'shortness of breath': 3.5,
      'heart palpitations': 3.0,
      'dizziness': 2.5,
      'severe headache': 4.0,
      'difficulty breathing': 4.5,
      
      // Medium urgency symptoms  
      'fatigue': 1.5,
      'cough': 2.0,
      'nausea': 2.0,
      'weakness': 2.0,
      
      // Lower urgency symptoms
      'mild headache': 1.0,
      'minor ache': 0.5
    };

    return urgencyLevels[symptomName?.toLowerCase()] || 1.0;
  }

  getDurationMultiplier(duration) {
    if (!duration) return 1.0;
    
    const durationText = duration.toLowerCase();
    
    if (durationText.includes('sudden') || durationText.includes('immediate')) return 2.0;
    if (durationText.includes('minute') || durationText.includes('hour')) return 1.8;
    if (durationText.includes('day')) return 1.3;
    if (durationText.includes('week')) return 1.0;
    if (durationText.includes('month') || durationText.includes('year')) return 0.8;
    
    return 1.0;
  }

  checkSymptomCombinations(symptoms) {
    let combinationScore = 0;
    const symptomNames = symptoms.map(s => s.name.toLowerCase());
    
    // Dangerous combinations
    const dangerousCombos = [
      { symptoms: ['chest pain', 'shortness of breath'], score: 2.0 },
      { symptoms: ['chest pain', 'radiating pain'], score: 2.5 },
      { symptoms: ['dizziness', 'chest pain'], score: 1.8 },
      { symptoms: ['nausea', 'chest pain'], score: 1.5 },
      { symptoms: ['sweating', 'chest pain'], score: 2.0 }
    ];

    dangerousCombos.forEach(combo => {
      const hasAllSymptoms = combo.symptoms.every(symptom => 
        symptomNames.some(name => name.includes(symptom))
      );
      
      if (hasAllSymptoms) {
        combinationScore += combo.score;
      }
    });

    return Math.min(combinationScore, 3); // Cap combination bonus
  }

  async calculateRiskFactorUrgency(patientData, responses) {
    let riskScore = 0;

    // Age factor
    if (patientData.age) {
      if (patientData.age > 65) riskScore += 1.0;
      else if (patientData.age > 50) riskScore += 0.5;
    }

    // Gender factor (for cardiac risk)
    if (patientData.gender === 'male') riskScore += 0.3;

    // Medical history risk factors
    const medicalHistoryResponses = responses.filter(r => 
      r.category === 'medical_history' || r.category === 'past_medical_history'
    );

    medicalHistoryResponses.forEach(response => {
      const answer = response.answer?.toLowerCase() || '';
      
      // High-risk conditions
      const highRiskConditions = [
        'heart disease', 'diabetes', 'high blood pressure', 'stroke',
        'heart attack', 'cardiac', 'coronary', 'hypertension'
      ];

      highRiskConditions.forEach(condition => {
        if (answer.includes(condition)) {
          riskScore += 1.5;
        }
      });
    });

    // Lifestyle risk factors
    const lifestyleResponses = responses.filter(r => 
      r.category === 'lifestyle_risk_factors'
    );

    lifestyleResponses.forEach(response => {
      const answer = response.answer?.toLowerCase() || '';
      
      if (answer.includes('smoke') || answer.includes('smoking')) riskScore += 1.0;
      if (answer.includes('drink') && answer.includes('heavy')) riskScore += 0.5;
      if (answer.includes('sedentary') || answer.includes('no exercise')) riskScore += 0.3;
    });

    return Math.min(riskScore, 3); // Cap risk factor score
  }

  async analyzeTemporalPatterns(responses) {
    let temporalScore = 0;
    
    responses.forEach(response => {
      const answer = response.answer?.toLowerCase() || '';
      
      Object.entries(this.temporalFactors).forEach(([pattern, multiplier]) => {
        if (answer.includes(pattern)) {
          temporalScore += (multiplier - 1); // Normalize around 1.0
        }
      });
    });

    return Math.max(temporalScore, 0);
  }

  calculateCompositeUrgency(scores) {
    const { response, symptom, riskFactor, temporal } = scores;
    
    // Weighted combination with emphasis on response and symptom scores
    const weights = {
      response: 0.4,
      symptom: 0.3,
      riskFactor: 0.2,
      temporal: 0.1
    };

    const compositeScore = 
      (response * weights.response) +
      (symptom * weights.symptom) +
      (riskFactor * weights.riskFactor) +
      (temporal * weights.temporal);

    return Math.round(compositeScore * 100) / 100; // Round to 2 decimal places
  }

  determineEscalation(urgencyScore, conversationData) {
    // Immediate escalation thresholds
    if (urgencyScore >= 8) return true;
    
    // Check for specific high-risk combinations
    const { collectedSymptoms, responses } = conversationData;
    
    // Escalate if multiple high-urgency symptoms
    const highUrgencySymptoms = collectedSymptoms?.filter(s => 
      this.getSymptomBaseUrgency(s.name) >= 3.5
    ) || [];
    
    if (highUrgencySymptoms.length >= 2) return true;
    
    // Escalate if red flag responses contain immediate keywords
    const redFlagResponses = responses?.filter(r => r.category === 'red_flags') || [];
    const hasImmediateKeywords = redFlagResponses.some(response => 
      this.urgencyKeywords.immediate.keywords.some(keyword =>
        response.answer?.toLowerCase().includes(keyword)
      )
    );
    
    return hasImmediateKeywords;
  }

  getUrgencyLevel(score) {
    if (score >= 8) return 'critical';
    if (score >= 6) return 'high';
    if (score >= 4) return 'moderate';
    if (score >= 2) return 'low';
    return 'minimal';
  }

  identifyContributingFactors(responses, symptoms, patientData) {
    const factors = [];

    // High urgency keywords found
    responses?.forEach(response => {
      const keywordScore = this.analyzeKeywords(response.answer);
      if (keywordScore > 2) {
        factors.push({
          type: 'keyword',
          description: `High-urgency keywords in ${response.category}`,
          impact: 'high',
          details: response.answer
        });
      }
    });

    // High-risk symptoms
    symptoms?.forEach(symptom => {
      const baseUrgency = this.getSymptomBaseUrgency(symptom.name);
      if (baseUrgency >= 3.0) {
        factors.push({
          type: 'symptom',
          description: `High-urgency symptom: ${symptom.name}`,
          impact: baseUrgency >= 4 ? 'high' : 'moderate',
          details: `Severity: ${symptom.severity || 'Unknown'}`
        });
      }
    });

    // Risk factors from patient data
    if (patientData?.age > 65) {
      factors.push({
        type: 'demographic',
        description: 'Age over 65',
        impact: 'moderate',
        details: `Age: ${patientData.age}`
      });
    }

    return factors;
  }

  generateUrgencyReasoning(score, factors) {
    const level = this.getUrgencyLevel(score);
    
    let reasoning = `Urgency level: ${level} (score: ${score}/10). `;
    
    if (factors.length === 0) {
      reasoning += 'No specific high-risk factors identified.';
    } else {
      reasoning += 'Contributing factors: ';
      reasoning += factors.map(f => f.description).join(', ');
    }

    return reasoning;
  }

  getRecommendedActions(score, escalationRequired) {
    const actions = [];

    if (escalationRequired || score >= 8) {
      actions.push('immediate_doctor_notification');
      actions.push('priority_scheduling');
      actions.push('patient_reassurance');
    } else if (score >= 6) {
      actions.push('urgent_scheduling');
      actions.push('doctor_notification');
      actions.push('follow_up_within_24h');
    } else if (score >= 4) {
      actions.push('schedule_soon');
      actions.push('monitor_symptoms');
    } else {
      actions.push('routine_scheduling');
      actions.push('continue_assessment');
    }

    return actions;
  }
}

module.exports = EnhancedUrgencyProcessor;
