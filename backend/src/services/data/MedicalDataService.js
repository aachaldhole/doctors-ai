const fs = require('fs');
const path = require('path');
const logger = require('../../utils/logger');

class MedicalDataService {
  constructor() {
    this.medicalData = null;
    this.symptomsIndex = new Map();
    this.loadMedicalData();
  }

  loadMedicalData() {
    try {
      const dataPath = path.join(__dirname, '../../../data/medical-dataset.json');
      const rawData = fs.readFileSync(dataPath, 'utf8');
      this.medicalData = JSON.parse(rawData);
      
      // Create index for faster symptom lookup
      this.medicalData.forEach((item, index) => {
        const symptomKey = item.symptom.toLowerCase().trim();
        this.symptomsIndex.set(symptomKey, index);
        
        // Add variations for better matching
        if (symptomKey.includes('chest pain')) {
          this.symptomsIndex.set('chest pain', index);
          this.symptomsIndex.set('cardiac pain', index);
          this.symptomsIndex.set('heart pain', index);
        }
        
        if (symptomKey.includes('shortness of breath')) {
          this.symptomsIndex.set('shortness of breath', index);
          this.symptomsIndex.set('breathing difficulty', index);
          this.symptomsIndex.set('dyspnea', index);
        }
        
        if (symptomKey.includes('heart palpitations')) {
          this.symptomsIndex.set('palpitations', index);
          this.symptomsIndex.set('heart racing', index);
          this.symptomsIndex.set('irregular heartbeat', index);
        }
      });

      logger.info('Medical dataset loaded successfully', {
        totalSymptoms: this.medicalData.length,
        indexedSymptoms: this.symptomsIndex.size
      });

    } catch (error) {
      logger.error('Failed to load medical dataset:', error);
      this.medicalData = [];
    }
  }

  getAllSymptoms() {
    return this.medicalData.map(item => ({
      name: item.symptom,
      priority: this.calculatePriority(item),
      questionCount: this.countQuestions(item)
    }));
  }

  getSymptomByName(symptomName) {
    const key = symptomName.toLowerCase().trim();
    const index = this.symptomsIndex.get(key);
    
    if (index !== undefined) {
      return this.medicalData[index];
    }
    
    // Fuzzy search if exact match not found
    return this.fuzzySearchSymptom(symptomName);
  }

  fuzzySearchSymptom(symptomName) {
    const searchTerm = symptomName.toLowerCase();
    
    for (const item of this.medicalData) {
      if (item.symptom.toLowerCase().includes(searchTerm) || 
          searchTerm.includes(item.symptom.toLowerCase())) {
        return item;
      }
    }
    
    return null;
  }

  getFollowUpQuestions(symptomName, category = null) {
    const symptom = this.getSymptomByName(symptomName);
    
    if (!symptom || !symptom.follow_up_questions) {
      return [];
    }

    if (category) {
      return symptom.follow_up_questions[category] || [];
    }

    // Return all questions organized by category
    return symptom.follow_up_questions;
  }

  getRedFlags(symptomName) {
    const symptom = this.getSymptomByName(symptomName);
    return symptom?.follow_up_questions?.red_flags || [];
  }

  calculateUrgencyScore(symptomName, userResponses = {}) {
    const symptom = this.getSymptomByName(symptomName);
    if (!symptom) return 0;

    let urgencyScore = 0;
    
    // Base urgency by symptom type
    const highUrgencySymptoms = ['chest pain', 'shortness of breath'];
    const mediumUrgencySymptoms = ['palpitations', 'dizziness'];
    
    const symptomLower = symptom.symptom.toLowerCase();
    
    if (highUrgencySymptoms.some(s => symptomLower.includes(s))) {
      urgencyScore += 60;
    } else if (mediumUrgencySymptoms.some(s => symptomLower.includes(s))) {
      urgencyScore += 40;
    } else {
      urgencyScore += 20;
    }

    // Increase urgency based on red flags
    const redFlags = this.getRedFlags(symptomName);
    if (redFlags.length > 0) {
      urgencyScore += redFlags.length * 10;
    }

    // Analyze user responses for keywords that increase urgency
    const urgentKeywords = [
      'severe', 'sudden', 'crushing', 'radiating', 'sweating', 
      'nausea', 'difficulty', 'worse', 'can\'t breathe', 'chest'
    ];

    const responseText = Object.values(userResponses).join(' ').toLowerCase();
    const urgentMatches = urgentKeywords.filter(keyword => 
      responseText.includes(keyword)
    ).length;

    urgencyScore += urgentMatches * 5;

    // Cap at 100
    return Math.min(urgencyScore, 100);
  }

  getQuestionsByPhase(symptomName, phase) {
    const symptom = this.getSymptomByName(symptomName);
    if (!symptom) return [];

    const phaseMapping = {
      'BASIC_INFO': ['symptom_details'],
      'SYMPTOM_COLLECTION': ['symptom_details', 'vital_signs'],
      'FOLLOW_UP_QUESTIONS': ['medical_history', 'past_medical_history', 'lifestyle_risk_factors'],
      'URGENCY_ASSESSMENT': ['red_flags', 'psychosocial']
    };

    const categories = phaseMapping[phase] || [];
    const questions = [];

    categories.forEach(category => {
      if (symptom.follow_up_questions[category]) {
        questions.push(...symptom.follow_up_questions[category]);
      }
    });

    return questions;
  }

  calculatePriority(symptom) {
    const symptomLower = symptom.symptom.toLowerCase();
    
    if (symptomLower.includes('chest pain') || symptomLower.includes('shortness of breath')) {
      return 'high';
    } else if (symptomLower.includes('palpitations') || symptomLower.includes('dizziness')) {
      return 'medium';
    } else {
      return 'low';
    }
  }

  countQuestions(symptom) {
    if (!symptom.follow_up_questions) return 0;
    
    return Object.values(symptom.follow_up_questions)
      .reduce((total, questions) => total + (questions?.length || 0), 0);
  }

  // Get symptom recommendations based on current conversation
  getSymptomRecommendations(currentSymptoms = [], userInput = '') {
    const inputLower = userInput.toLowerCase();
    const recommendations = [];

    // Look for symptom mentions in user input
    this.medicalData.forEach(item => {
      const symptomWords = item.symptom.toLowerCase().split(/[\/\s,()]+/);
      const hasMatch = symptomWords.some(word => 
        word.length > 3 && inputLower.includes(word)
      );

      if (hasMatch && !currentSymptoms.includes(item.symptom)) {
        recommendations.push({
          symptom: item.symptom,
          confidence: this.calculateConfidence(inputLower, item.symptom),
          priority: this.calculatePriority(item)
        });
      }
    });

    return recommendations
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 3);
  }

  calculateConfidence(userInput, symptom) {
    const symptomWords = symptom.toLowerCase().split(/[\/\s,()]+/);
    const inputWords = userInput.split(/[\s,\.!?]+/);
    
    let matches = 0;
    symptomWords.forEach(sWord => {
      if (sWord.length > 2) {
        inputWords.forEach(iWord => {
          if (iWord.includes(sWord) || sWord.includes(iWord)) {
            matches++;
          }
        });
      }
    });

    return (matches / symptomWords.length) * 100;
  }

  getDatasetStats() {
    return {
      totalSymptoms: this.medicalData.length,
      totalQuestions: this.medicalData.reduce((total, item) => 
        total + this.countQuestions(item), 0),
      categories: Object.keys(this.medicalData[0]?.follow_up_questions || {}),
      highPrioritySymptoms: this.medicalData.filter(item => 
        this.calculatePriority(item) === 'high').length
    };
  }
}

module.exports = MedicalDataService;
