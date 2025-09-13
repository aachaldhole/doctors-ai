const express = require('express');
const MedicalDataService = require('../services/data/MedicalDataService');
const logger = require('../utils/logger');

const router = express.Router();
const medicalDataService = new MedicalDataService();

// Get all supported symptoms
router.get('/', (req, res) => {
  try {
    const symptoms = medicalDataService.getAllSymptoms();
    const stats = medicalDataService.getDatasetStats();
    
    res.json({
      success: true,
      data: {
        symptoms: symptoms,
        total: symptoms.length,
        categories: {
          high: symptoms.filter(s => s.priority === 'high').length,
          medium: symptoms.filter(s => s.priority === 'medium').length,
          low: symptoms.filter(s => s.priority === 'low').length
        },
        stats: stats
      }
    });
  } catch (error) {
    logger.error('Error retrieving supported symptoms:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve symptoms'
    });
  }
});

// Get questions for a specific symptom
router.get('/:symptom/questions', (req, res) => {
  try {
    const { symptom } = req.params;
    const decodedSymptom = decodeURIComponent(symptom);
    
    const symptomData = medicalDataService.getSymptomByName(decodedSymptom);
    
    if (!symptomData) {
      return res.status(404).json({
        success: false,
        error: 'Symptom not found',
        supportedSymptoms: medicalDataService.getAllSymptoms().map(s => s.name)
      });
    }

    const questions = medicalDataService.getFollowUpQuestions(decodedSymptom);
    
    res.json({
      success: true,
      data: {
        symptom: symptomData.symptom,
        questions: questions,
        questionCount: medicalDataService.countQuestions(symptomData),
        priority: medicalDataService.calculatePriority(symptomData),
        redFlags: medicalDataService.getRedFlags(decodedSymptom)
      }
    });

  } catch (error) {
    logger.error('Error retrieving symptom questions:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve symptom questions'
    });
  }
});

// Get next question for a symptom
router.post('/:symptom/next-question', async (req, res) => {
  try {
    const { symptom } = req.params;
    const { answeredQuestions = [] } = req.body;
    
    const decodedSymptom = decodeURIComponent(symptom);
    
    if (!symptomProcessor.isCardiologySymptom(decodedSymptom)) {
      return res.status(404).json({
        success: false,
        error: 'Symptom not supported for cardiology'
      });
    }

    const nextQuestion = await symptomProcessor.getNextQuestion(
      { name: decodedSymptom },
      answeredQuestions
    );

    if (!nextQuestion) {
      return res.json({
        success: true,
        data: {
          hasMoreQuestions: false,
          message: 'All questions for this symptom have been answered',
          completionStatus: 'completed'
        }
      });
    }

    res.json({
      success: true,
      data: {
        hasMoreQuestions: true,
        question: nextQuestion,
        progress: {
          answered: answeredQuestions.length,
          category: nextQuestion.category,
          priority: nextQuestion.priority,
          urgencyWeight: nextQuestion.urgencyWeight
        }
      }
    });

  } catch (error) {
    logger.error('Error getting next question:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get next question'
    });
  }
});

// Identify symptoms from text
router.post('/identify', (req, res) => {
  try {
    const { text } = req.body;
    
    if (!text || typeof text !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Text is required and must be a string'
      });
    }

    const identifiedSymptoms = symptomProcessor.identifySymptoms(text);
    
    res.json({
      success: true,
      data: {
        symptoms: identifiedSymptoms,
        total: identifiedSymptoms.length,
        inputText: text.substring(0, 100) + (text.length > 100 ? '...' : ''),
        confidence: identifiedSymptoms.length > 0 ? 
          identifiedSymptoms.reduce((acc, s) => acc + s.confidence, 0) / identifiedSymptoms.length : 0
      }
    });

  } catch (error) {
    logger.error('Error identifying symptoms:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to identify symptoms'
    });
  }
});

// Check completion status for a symptom
router.post('/:symptom/completion-status', (req, res) => {
  try {
    const { symptom } = req.params;
    const { answeredQuestions = [] } = req.body;
    
    const decodedSymptom = decodeURIComponent(symptom);
    
    if (!symptomProcessor.isCardiologySymptom(decodedSymptom)) {
      return res.status(404).json({
        success: false,
        error: 'Symptom not supported'
      });
    }

    const hasSufficientQuestions = symptomProcessor.hasAskedSufficientQuestions(
      decodedSymptom,
      answeredQuestions
    );

    const completionPercentage = symptomProcessor.getCompletionPercentage(
      decodedSymptom,
      answeredQuestions
    );

    res.json({
      success: true,
      data: {
        symptom: decodedSymptom,
        hasSufficientQuestions,
        completionPercentage: Math.round(completionPercentage),
        questionsAnswered: answeredQuestions.length,
        status: completionPercentage === 100 ? 'completed' : 
                completionPercentage >= 70 ? 'mostly_complete' :
                completionPercentage >= 40 ? 'in_progress' : 'just_started'
      }
    });

  } catch (error) {
    logger.error('Error checking completion status:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to check completion status'
    });
  }
});

// Validate symptom data
router.post('/validate', (req, res) => {
  try {
    const { symptom, responses } = req.body;
    
    if (!symptom || !symptom.name) {
      return res.status(400).json({
        success: false,
        error: 'Symptom object with name is required'
      });
    }

    const validation = {
      isValid: true,
      errors: [],
      warnings: [],
      suggestions: []
    };

    // Check if symptom is supported
    if (!symptomProcessor.isCardiologySymptom(symptom.name)) {
      validation.isValid = false;
      validation.errors.push('Symptom not supported for cardiology consultations');
    }

    // Validate severity if provided
    if (symptom.severity !== undefined) {
      if (typeof symptom.severity !== 'number' || symptom.severity < 0 || symptom.severity > 10) {
        validation.isValid = false;
        validation.errors.push('Severity must be a number between 0 and 10');
      } else if (symptom.severity >= 8) {
        validation.warnings.push('High severity symptom detected - consider urgent evaluation');
      }
    }

    // Validate duration format
    if (symptom.duration && typeof symptom.duration !== 'string') {
      validation.warnings.push('Duration should be provided as a descriptive string (e.g., "2 days", "1 week")');
    }

    // Check response completeness
    if (responses && Array.isArray(responses)) {
      const completionPercentage = symptomProcessor.getCompletionPercentage(
        symptom.name,
        responses
      );
      
      if (completionPercentage < 50) {
        validation.suggestions.push('Consider asking more follow-up questions for better assessment');
      }
    }

    res.json({
      success: true,
      data: validation
    });

  } catch (error) {
    logger.error('Error validating symptom data:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to validate symptom data'
    });
  }
});

// Get symptom statistics
router.get('/statistics', (req, res) => {
  try {
    const symptoms = symptomProcessor.getSupportedSymptoms();
    
    const statistics = {
      totalSymptoms: symptoms.length,
      byPriority: {
        high: symptoms.filter(s => s.priority === 'high').length,
        medium: symptoms.filter(s => s.priority === 'medium').length,
        low: symptoms.filter(s => s.priority === 'low').length
      },
      averageQuestionsPerSymptom: Math.round(
        symptoms.reduce((acc, s) => acc + s.questionCount, 0) / symptoms.length
      ),
      totalQuestions: symptoms.reduce((acc, s) => acc + s.questionCount, 0),
      specialties: ['Cardiology'], // Currently only cardiology
      lastUpdated: new Date().toISOString()
    };

    res.json({
      success: true,
      data: statistics
    });

  } catch (error) {
    logger.error('Error retrieving symptom statistics:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve symptom statistics'
    });
  }
});

module.exports = router;
