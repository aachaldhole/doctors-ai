const logger = require('../../utils/logger');

class UrgencyProcessor {
  constructor() {
    this.urgencyRules = {
      immediate: {
        keywords: [
          'crushing chest pain', 'severe chest pain', 'can\'t breathe',
          'sudden severe pain', 'radiating to arm', 'jaw pain with chest pain',
          'sudden shortness of breath', 'severe dizziness', 'fainting',
          'cold sweat with chest pain', 'feeling like dying'
        ],
        score: 10,
        action: 'immediate_escalation'
      },
      high: {
        keywords: [
          'chest pain', 'shortness of breath', 'heart racing',
          'severe fatigue', 'leg swelling', 'sudden onset',
          'irregular heartbeat', 'palpitations', 'dizzy'
        ],
        score: 7,
        action: 'priority_scheduling'
      },
      medium: {
        keywords: [
          'tired', 'mild chest discomfort', 'getting worse',
          'swollen legs', 'fast heartbeat', 'skipped beats'
        ],
        score: 4,
        action: 'normal_scheduling'
      },
      low: {
        keywords: [
          'occasional', 'mild', 'sometimes', 'rare'
        ],
        score: 2,
        action: 'routine_scheduling'
      }
    };

    this.symptomCombinations = {
      critical: [
        ['chest pain', 'shortness of breath'],
        ['chest pain', 'dizziness'],
        ['chest pain', 'sweating'],
        ['sudden onset', 'severe'],
        ['radiating pain', 'chest'],
        ['crushing', 'pressure']
      ],
      concerning: [
        ['fatigue', 'shortness of breath'],
        ['palpitations', 'dizziness'],
        ['leg swelling', 'shortness of breath'],
        ['irregular heartbeat', 'chest'],
        ['heart racing', 'dizzy']
      ],
      moderate: [
        ['tired', 'exercise'],
        ['swelling', 'legs'],
        ['fast heartbeat', 'stress']
      ]
    };

    this.temporalModifiers = {
      immediate: ['suddenly', 'just started', 'right now', 'immediate', 'just now'],
      recent: ['today', 'this morning', 'last night', 'yesterday', 'past few days'],
      progressive: ['getting worse', 'worsening', 'progressive', 'increasing', 'more frequent'],
      chronic: ['for months', 'for years', 'chronic', 'always', 'long time']
    };

    this.severityModifiers = {
      severe: ['severe', 'terrible', 'unbearable', 'excruciating', 'intense'],
      moderate: ['moderate', 'noticeable', 'significant', 'bothersome'],
      mild: ['mild', 'slight', 'minimal', 'barely noticeable']
    };

    this.contextualFactors = {
      age_risk: {
        high: 65,
        medium: 50
      },
      activity_limitations: [
        'can\'t walk', 'can\'t climb stairs', 'can\'t exercise',
        'stops me from', 'prevents me from', 'unable to'
      ],
      emergency_indicators: [
        'call 911', 'emergency room', 'urgent care',
        'paramedics', 'ambulance', 'hospital'
      ]
    };
  }

  async analyzeInput(userInput, conversationState) {
    const analysis = {
      urgencyScore: 0,
      riskFactors: [],
      recommendations: [],
      confidence: 0,
      escalationRequired: false,
      detectedSymptoms: [],
      temporalPattern: null,
      severityLevel: null
    };

    try {
      logger.info('Starting urgency analysis', {
        inputLength: userInput.length,
        currentUrgency: conversationState.urgencyScore || 0
      });

      // Normalize input for analysis
      const normalizedInput = userInput.toLowerCase().trim();

      // 1. Keyword-based analysis
      const keywordAnalysis = this.analyzeKeywords(normalizedInput);
      analysis.urgencyScore += keywordAnalysis.score;
      analysis.riskFactors.push(...keywordAnalysis.factors);
      analysis.detectedSymptoms.push(...keywordAnalysis.symptoms);

      // 2. Symptom combination analysis
      const combinationAnalysis = this.analyzeSymptomCombinations(
        normalizedInput,
        conversationState.collectedSymptoms || []
      );
      analysis.urgencyScore += combinationAnalysis.score;
      analysis.riskFactors.push(...combinationAnalysis.factors);

      // 3. Temporal pattern analysis
      const temporalAnalysis = this.analyzeTemporalPatterns(normalizedInput);
      analysis.urgencyScore += temporalAnalysis.score;
      analysis.temporalPattern = temporalAnalysis.pattern;
      analysis.riskFactors.push(...temporalAnalysis.factors);

      // 4. Severity modifier analysis
      const severityAnalysis = this.analyzeSeverityModifiers(normalizedInput);
      analysis.urgencyScore += severityAnalysis.score;
      analysis.severityLevel = severityAnalysis.level;
      analysis.riskFactors.push(...severityAnalysis.factors);

      // 5. Contextual factors analysis
      const contextualAnalysis = this.analyzeContextualFactors(
        normalizedInput,
        conversationState.patientData || {}
      );
      analysis.urgencyScore += contextualAnalysis.score;
      analysis.riskFactors.push(...contextualAnalysis.factors);

      // 6. Historical trend analysis
      const trendAnalysis = this.analyzeTrends(
        analysis.urgencyScore,
        conversationState.urgencyScore || 0,
        conversationState.responses || []
      );
      analysis.urgencyScore = trendAnalysis.adjustedScore;
      analysis.confidence = trendAnalysis.confidence;

      // Cap urgency score and determine escalation
      analysis.urgencyScore = Math.min(Math.max(analysis.urgencyScore, 0), 10);
      analysis.escalationRequired = analysis.urgencyScore >= 7;
      analysis.recommendations = this.generateRecommendations(analysis.urgencyScore, analysis.riskFactors);

      // Log analysis results
      logger.info('Urgency analysis completed', {
        urgencyScore: analysis.urgencyScore,
        escalationRequired: analysis.escalationRequired,
        riskFactorsCount: analysis.riskFactors.length,
        confidence: analysis.confidence
      });

      return analysis;

    } catch (error) {
      logger.error('Urgency analysis error:', error);
      
      // Return safe default analysis
      return {
        urgencyScore: conversationState.urgencyScore || 0,
        riskFactors: [],
        recommendations: ['Standard consultation recommended'],
        confidence: 0.1,
        escalationRequired: false,
        detectedSymptoms: [],
        temporalPattern: null,
        severityLevel: null
      };
    }
  }

  analyzeKeywords(input) {
    const analysis = {
      score: 0,
      factors: [],
      symptoms: []
    };

    // Check each urgency level
    Object.keys(this.urgencyRules).forEach(level => {
      const rule = this.urgencyRules[level];
      
      rule.keywords.forEach(keyword => {
        if (input.includes(keyword)) {
          const factor = {
            type: 'keyword_match',
            level,
            keyword,
            score: rule.score,
            action: rule.action
          };
          
          analysis.score += rule.score;
          analysis.factors.push(factor);
          analysis.symptoms.push(keyword);

          logger.debug('Keyword match found', factor);
        }
      });
    });

    return analysis;
  }

  analyzeSymptomCombinations(currentInput, existingSymptoms) {
    const analysis = {
      score: 0,
      factors: []
    };

    // Combine current input with existing symptoms
    const allSymptomText = [
      ...existingSymptoms.map(s => s.name || s),
      currentInput
    ].join(' ').toLowerCase();

    // Check critical combinations
    this.symptomCombinations.critical.forEach(combination => {
      if (combination.every(symptom => allSymptomText.includes(symptom))) {
        const factor = {
          type: 'critical_combination',
          combination,
          score: 5,
          priority: 'immediate'
        };
        
        analysis.score += 5;
        analysis.factors.push(factor);

        logger.warn('Critical symptom combination detected', factor);
      }
    });

    // Check concerning combinations
    this.symptomCombinations.concerning.forEach(combination => {
      if (combination.every(symptom => allSymptomText.includes(symptom))) {
        const factor = {
          type: 'concerning_combination',
          combination,
          score: 3,
          priority: 'high'
        };
        
        analysis.score += 3;
        analysis.factors.push(factor);
      }
    });

    // Check moderate combinations
    this.symptomCombinations.moderate.forEach(combination => {
      if (combination.every(symptom => allSymptomText.includes(symptom))) {
        const factor = {
          type: 'moderate_combination',
          combination,
          score: 1,
          priority: 'medium'
        };
        
        analysis.score += 1;
        analysis.factors.push(factor);
      }
    });

    return analysis;
  }

  analyzeTemporalPatterns(input) {
    const analysis = {
      score: 0,
      factors: [],
      pattern: null
    };

    // Check temporal modifiers
    Object.keys(this.temporalModifiers).forEach(pattern => {
      this.temporalModifiers[pattern].forEach(modifier => {
        if (input.includes(modifier)) {
          let score = 0;
          
          switch (pattern) {
            case 'immediate':
              score = 3;
              break;
            case 'progressive':
              score = 2;
              break;
            case 'recent':
              score = 1;
              break;
            case 'chronic':
              score = -1; // Chronic conditions may be less urgent
              break;
          }

          const factor = {
            type: 'temporal_pattern',
            pattern,
            modifier,
            score
          };

          analysis.score += score;
          analysis.factors.push(factor);
          analysis.pattern = pattern;
        }
      });
    });

    return analysis;
  }

  analyzeSeverityModifiers(input) {
    const analysis = {
      score: 0,
      factors: [],
      level: null
    };

    // Check severity modifiers
    Object.keys(this.severityModifiers).forEach(level => {
      this.severityModifiers[level].forEach(modifier => {
        if (input.includes(modifier)) {
          let score = 0;
          
          switch (level) {
            case 'severe':
              score = 3;
              break;
            case 'moderate':
              score = 1;
              break;
            case 'mild':
              score = -1;
              break;
          }

          const factor = {
            type: 'severity_modifier',
            level,
            modifier,
            score
          };

          analysis.score += score;
          analysis.factors.push(factor);
          analysis.level = level;
        }
      });
    });

    return analysis;
  }

  analyzeContextualFactors(input, patientData) {
    const analysis = {
      score: 0,
      factors: []
    };

    // Age-based risk assessment
    if (patientData.age) {
      const age = parseInt(patientData.age);
      if (age >= this.contextualFactors.age_risk.high) {
        analysis.score += 2;
        analysis.factors.push({
          type: 'age_risk_high',
          age,
          score: 2
        });
      } else if (age >= this.contextualFactors.age_risk.medium) {
        analysis.score += 1;
        analysis.factors.push({
          type: 'age_risk_medium',
          age,
          score: 1
        });
      }
    }

    // Activity limitations
    this.contextualFactors.activity_limitations.forEach(limitation => {
      if (input.includes(limitation)) {
        analysis.score += 2;
        analysis.factors.push({
          type: 'activity_limitation',
          limitation,
          score: 2
        });
      }
    });

    // Emergency indicators
    this.contextualFactors.emergency_indicators.forEach(indicator => {
      if (input.includes(indicator)) {
        analysis.score += 4;
        analysis.factors.push({
          type: 'emergency_indicator',
          indicator,
          score: 4
        });
      }
    });

    return analysis;
  }

  analyzeTrends(currentScore, previousScore, conversationHistory) {
    const analysis = {
      adjustedScore: currentScore,
      confidence: 0.8
    };

    // Trend analysis based on conversation history
    if (conversationHistory.length > 0) {
      const recentResponses = conversationHistory.slice(-3);
      const urgencyTrend = this.calculateUrgencyTrend(recentResponses);
      
      // Adjust score based on trend
      if (urgencyTrend === 'increasing') {
        analysis.adjustedScore = Math.min(currentScore + 1, 10);
        analysis.confidence = 0.9;
      } else if (urgencyTrend === 'decreasing') {
        analysis.adjustedScore = Math.max(currentScore - 0.5, 0);
        analysis.confidence = 0.7;
      }
    }

    // Consistency check
    if (Math.abs(currentScore - previousScore) > 3) {
      // Large changes reduce confidence
      analysis.confidence = Math.max(analysis.confidence - 0.2, 0.3);
    }

    return analysis;
  }

  calculateUrgencyTrend(responses) {
    if (responses.length < 2) return 'stable';

    let increasingCount = 0;
    let decreasingCount = 0;

    for (let i = 1; i < responses.length; i++) {
      const current = responses[i].urgencyScore || 0;
      const previous = responses[i - 1].urgencyScore || 0;
      
      if (current > previous) increasingCount++;
      if (current < previous) decreasingCount++;
    }

    if (increasingCount > decreasingCount) return 'increasing';
    if (decreasingCount > increasingCount) return 'decreasing';
    return 'stable';
  }

  generateRecommendations(urgencyScore, riskFactors) {
    const recommendations = [];

    if (urgencyScore >= 8) {
      recommendations.push('Immediate doctor notification required');
      recommendations.push('Priority scheduling within 1 hour');
      recommendations.push('Consider emergency room evaluation');
      recommendations.push('Enhanced monitoring and follow-up');
    } else if (urgencyScore >= 6) {
      recommendations.push('Same-day doctor notification');
      recommendations.push('Schedule within 24 hours');
      recommendations.push('Flag for priority review');
      recommendations.push('Follow-up confirmation required');
    } else if (urgencyScore >= 4) {
      recommendations.push('Schedule within 48-72 hours');
      recommendations.push('Standard doctor notification');
      recommendations.push('Regular follow-up monitoring');
    } else {
      recommendations.push('Routine scheduling appropriate');
      recommendations.push('Standard consultation process');
      recommendations.push('Regular appointment timeline');
    }

    // Add specific recommendations based on risk factors
    const criticalFactors = riskFactors.filter(f => f.type === 'critical_combination');
    if (criticalFactors.length > 0) {
      recommendations.unshift('Multiple concerning symptoms detected - urgent evaluation needed');
    }

    const emergencyFactors = riskFactors.filter(f => f.type === 'emergency_indicator');
    if (emergencyFactors.length > 0) {
      recommendations.unshift('Patient has mentioned emergency-level concerns');
    }

    return recommendations;
  }

  // Calculate urgency for completed conversation
  async calculateUrgency(conversation) {
    const { responses, collectedSymptoms, patientData } = conversation;
    
    let totalScore = 0;
    const allRiskFactors = [];

    // Analyze all responses
    for (const response of responses || []) {
      const analysis = await this.analyzeInput(response.answer || '', {
        collectedSymptoms,
        patientData,
        urgencyScore: totalScore
      });
      
      totalScore = Math.max(totalScore, analysis.urgencyScore);
      allRiskFactors.push(...analysis.riskFactors);
    }

    // Final calculation
    const finalScore = Math.min(totalScore, 10);
    const escalationRequired = finalScore >= 7;
    const recommendations = this.generateRecommendations(finalScore, allRiskFactors);

    return {
      urgencyScore: finalScore,
      riskFactors: allRiskFactors,
      escalationRequired,
      recommendations,
      confidence: 0.85
    };
  }
}

module.exports = UrgencyProcessor;
