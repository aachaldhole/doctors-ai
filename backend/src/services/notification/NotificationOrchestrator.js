const TelegramService = require('./TelegramService');
const EmailService = require('./EmailService');
const CalendarService = require('./CalendarService');
const SMSService = require('./SMSService');
const logger = require('../../utils/logger');

class NotificationOrchestrator {
  constructor() {
    this.telegramService = new TelegramService();
    this.emailService = new EmailService();
    this.calendarService = new CalendarService();
    this.smsService = new SMSService();
    
    this.urgencyLevels = {
      critical: {
        priority: 1,
        responseTime: 5, // 5 minutes
        channels: ['telegram', 'phone_call', 'sms'],
        escalationTime: 10 // escalate after 10 minutes
      },
      urgent: {
        priority: 2,
        responseTime: 15, // 15 minutes
        channels: ['telegram', 'sms', 'email'],
        escalationTime: 30 // escalate after 30 minutes
      },
      priority: {
        priority: 3,
        responseTime: 60, // 1 hour
        channels: ['telegram', 'email'],
        escalationTime: 120 // escalate after 2 hours
      },
      standard: {
        priority: 4,
        responseTime: 240, // 4 hours
        channels: ['email', 'telegram'],
        escalationTime: 480 // escalate after 8 hours
      },
      routine: {
        priority: 5,
        responseTime: 1440, // 24 hours
        channels: ['email'],
        escalationTime: 2880 // escalate after 48 hours
      }
    };

    this.doctorContacts = {
      primary: {
        name: "Dr. Sarah Johnson",
        email: "dr.johnson@cardiology.example.com",
        telegram: "@DrJohnsonCardio",
        phone: "+1-555-0123",
        specialty: "Cardiology",
        availability: {
          timezone: "America/New_York",
          hours: "8:00-18:00",
          emergency: true
        }
      },
      secondary: {
        name: "Dr. Michael Chen",
        email: "dr.chen@cardiology.example.com", 
        telegram: "@DrChenCardio",
        phone: "+1-555-0124",
        specialty: "Interventional Cardiology",
        availability: {
          timezone: "America/New_York",
          hours: "7:00-17:00",
          emergency: true
        }
      },
      on_call: {
        name: "Cardiology On-Call Service",
        email: "oncall@cardiology.example.com",
        telegram: "@CardiologyOnCall",
        phone: "+1-555-0125",
        specialty: "Emergency Cardiology",
        availability: {
          timezone: "America/New_York", 
          hours: "24/7",
          emergency: true
        }
      }
    };
  }

  async processPatientCompletion(patientData) {
    const { sessionId, patientData: patient, symptoms, responses, urgencyScore } = patientData;
    
    try {
      logger.info('Processing patient completion notification', {
        sessionId,
        urgencyScore,
        symptomsCount: symptoms.length
      });

      // Determine urgency level
      const urgencyLevel = this.calculateUrgencyLevel(urgencyScore);
      const urgencyConfig = this.urgencyLevels[urgencyLevel];

      // Create comprehensive patient summary
      const patientSummary = this.createPatientSummary({
        sessionId,
        patient,
        symptoms,
        urgencyScore,
        urgencyLevel,
        responses
      });

      // Send notifications based on urgency
      const notificationResults = await this.sendNotifications(
        patientSummary,
        urgencyLevel,
        urgencyConfig
      );

      // Schedule appointment if needed
      const appointmentResult = await this.scheduleAppointment(
        patientSummary,
        urgencyLevel
      );

      // Set up follow-up monitoring
      this.setupFollowUpMonitoring(sessionId, urgencyLevel, urgencyConfig);

      const result = {
        sessionId,
        notificationSent: notificationResults.success,
        channels: notificationResults.channels,
        appointmentScheduled: appointmentResult.scheduled,
        appointmentTime: appointmentResult.time,
        estimatedResponseTime: urgencyConfig.responseTime,
        urgencyLevel,
        doctorNotified: notificationResults.doctorNotified,
        followUpScheduled: true
      };

      logger.info('Patient completion processing completed', result);
      
      return result;

    } catch (error) {
      logger.error('Error processing patient completion:', error);
      
      // Emergency fallback notification
      await this.sendEmergencyFallbackNotification(patientData, error);
      
      return {
        sessionId,
        notificationSent: false,
        error: error.message,
        fallbackSent: true
      };
    }
  }

  async processUrgentCase(sessionId, urgencyData) {
    try {
      logger.warn('Processing urgent case escalation', {
        sessionId,
        urgencyScore: urgencyData.urgencyScore,
        riskFactors: urgencyData.riskFactors?.length || 0
      });

      const urgencyLevel = this.calculateUrgencyLevel(urgencyData.urgencyScore);
      
      if (urgencyLevel === 'critical' || urgencyLevel === 'urgent') {
        // Immediate notification to on-call doctor
        const urgentNotification = {
          sessionId,
          urgencyScore: urgencyData.urgencyScore,
          riskFactors: urgencyData.riskFactors,
          timestamp: new Date().toISOString(),
          escalationRequired: true
        };

        await this.sendImmediateUrgentNotification(urgentNotification);
        
        // Log urgent escalation
        logger.warn('Urgent case escalated to doctor', urgentNotification);
      }

    } catch (error) {
      logger.error('Error processing urgent case:', error);
    }
  }

  calculateUrgencyLevel(urgencyScore) {
    if (urgencyScore >= 9) return 'critical';
    if (urgencyScore >= 7) return 'urgent';
    if (urgencyScore >= 5) return 'priority';
    if (urgencyScore >= 3) return 'standard';
    return 'routine';
  }

  createPatientSummary(data) {
    const { sessionId, patient, symptoms, urgencyScore, urgencyLevel, responses } = data;
    
    const summary = {
      // Patient Information
      sessionId,
      timestamp: new Date().toISOString(),
      urgencyLevel,
      urgencyScore,
      
      patient: {
        name: patient.name || 'Not provided',
        email: patient.email || 'Not provided',
        age: patient.age || 'Not provided',
        gender: patient.gender || 'Not provided'
      },
      
      // Clinical Information
      chiefComplaint: this.extractChiefComplaint(symptoms, responses),
      symptoms: symptoms.map(symptom => ({
        name: symptom.name,
        severity: symptom.severity,
        duration: symptom.duration,
        description: symptom.description,
        onset: symptom.onset
      })),
      
      // Assessment
      riskFactors: this.extractRiskFactors(responses),
      redFlags: this.identifyRedFlags(symptoms, responses, urgencyScore),
      
      // Recommendations
      recommendations: this.generateRecommendations(urgencyLevel, symptoms),
      estimatedTimeToSee: this.urgencyLevels[urgencyLevel].responseTime,
      
      // Technical
      collectedAt: new Date(),
      totalResponses: responses.length,
      assessmentQuality: this.assessCompleteness(patient, symptoms, responses)
    };

    return summary;
  }

  async sendNotifications(patientSummary, urgencyLevel, urgencyConfig) {
    const results = {
      success: false,
      channels: [],
      doctorNotified: false,
      errors: []
    };

    try {
      // Select appropriate doctor based on urgency and availability
      const selectedDoctor = this.selectDoctor(urgencyLevel);
      
      // Send notifications through configured channels
      for (const channel of urgencyConfig.channels) {
        try {
          let notificationResult;
          
          switch (channel) {
            case 'telegram':
              notificationResult = await this.sendTelegramNotification(
                patientSummary, 
                selectedDoctor
              );
              break;
              
            case 'email':
              notificationResult = await this.sendEmailNotification(
                patientSummary, 
                selectedDoctor
              );
              break;
              
            case 'sms':
              notificationResult = await this.sendSMSNotification(
                patientSummary, 
                selectedDoctor
              );
              break;
              
            case 'phone_call':
              notificationResult = await this.initiatePhoneCall(
                patientSummary, 
                selectedDoctor
              );
              break;
          }

          if (notificationResult.success) {
            results.channels.push(channel);
            results.success = true;
            results.doctorNotified = true;
          } else {
            results.errors.push({ channel, error: notificationResult.error });
          }

        } catch (error) {
          results.errors.push({ channel, error: error.message });
          logger.error(`Notification failed for channel ${channel}:`, error);
        }
      }

      return results;

    } catch (error) {
      logger.error('Error sending notifications:', error);
      results.errors.push({ general: error.message });
      return results;
    }
  }

  selectDoctor(urgencyLevel) {
    const now = new Date();
    const currentHour = now.getHours();
    
    // For critical/urgent cases, always use on-call
    if (urgencyLevel === 'critical' || urgencyLevel === 'urgent') {
      return this.doctorContacts.on_call;
    }
    
    // During business hours (8 AM - 6 PM), use primary doctor
    if (currentHour >= 8 && currentHour < 18) {
      return this.doctorContacts.primary;
    }
    
    // After hours, use on-call service
    return this.doctorContacts.on_call;
  }

  async sendTelegramNotification(patientSummary, doctor) {
    try {
      const message = this.formatTelegramMessage(patientSummary);
      const result = await this.telegramService.sendMessage(
        doctor.telegram,
        message,
        {
          urgency: patientSummary.urgencyLevel,
          sessionId: patientSummary.sessionId
        }
      );
      
      return { success: true, messageId: result.messageId };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async sendEmailNotification(patientSummary, doctor) {
    try {
      const emailContent = this.formatEmailContent(patientSummary);
      const result = await this.emailService.sendEmail({
        to: doctor.email,
        subject: `🩺 ${patientSummary.urgencyLevel.toUpperCase()} - New Patient Assessment`,
        html: emailContent.html,
        text: emailContent.text,
        priority: patientSummary.urgencyLevel
      });
      
      return { success: true, messageId: result.messageId };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async sendSMSNotification(patientSummary, doctor) {
    try {
      const message = this.formatSMSMessage(patientSummary);
      const result = await this.smsService.sendSMS(
        doctor.phone,
        message,
        { urgency: patientSummary.urgencyLevel }
      );
      
      return { success: true, messageId: result.messageId };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async initiatePhoneCall(patientSummary, doctor) {
    // Simulated phone call - in real implementation, integrate with Twilio
    logger.info('Initiating phone call to doctor', {
      doctorPhone: doctor.phone,
      urgency: patientSummary.urgencyLevel,
      sessionId: patientSummary.sessionId
    });
    
    return { success: true, callId: 'simulated-call-' + Date.now() };
  }

  async scheduleAppointment(patientSummary, urgencyLevel) {
    try {
      const urgencyConfig = this.urgencyLevels[urgencyLevel];
      const appointmentTime = new Date(
        Date.now() + urgencyConfig.responseTime * 60 * 1000
      );

      // Schedule in doctor's calendar
      const appointmentResult = await this.calendarService.scheduleAppointment({
        patientName: patientSummary.patient.name,
        patientEmail: patientSummary.patient.email,
        appointmentTime,
        duration: this.getAppointmentDuration(urgencyLevel),
        urgency: urgencyLevel,
        symptoms: patientSummary.symptoms.map(s => s.name).join(', '),
        notes: `AI Assessment Session: ${patientSummary.sessionId}`
      });

      return {
        scheduled: appointmentResult.success,
        time: appointmentTime,
        appointmentId: appointmentResult.appointmentId
      };

    } catch (error) {
      logger.error('Error scheduling appointment:', error);
      return { scheduled: false, error: error.message };
    }
  }

  setupFollowUpMonitoring(sessionId, urgencyLevel, urgencyConfig) {
    // Set up automated follow-up checks
    const followUpTime = urgencyConfig.escalationTime * 60 * 1000; // Convert to milliseconds
    
    setTimeout(async () => {
      await this.checkFollowUpRequired(sessionId, urgencyLevel);
    }, followUpTime);
    
    logger.info('Follow-up monitoring scheduled', {
      sessionId,
      urgencyLevel,
      followUpInMinutes: urgencyConfig.escalationTime
    });
  }

  async checkFollowUpRequired(sessionId, urgencyLevel) {
    // Check if doctor has responded or appointment was scheduled
    // In real implementation, check appointment status and doctor response
    logger.info('Checking follow-up requirements', { sessionId, urgencyLevel });
    
    // Escalate if no response (simulated)
    if (urgencyLevel === 'critical' || urgencyLevel === 'urgent') {
      logger.warn('Follow-up escalation may be required', { sessionId });
    }
  }

  // Message formatting methods
  formatTelegramMessage(summary) {
    const urgencyEmoji = {
      critical: '🚨',
      urgent: '⚠️',
      priority: '📋',
      standard: '📝',
      routine: '📅'
    };

    return `${urgencyEmoji[summary.urgencyLevel]} **${summary.urgencyLevel.toUpperCase()} PATIENT ASSESSMENT**

**Patient:** ${summary.patient.name} (${summary.patient.age}, ${summary.patient.gender})
**Email:** ${summary.patient.email}
**Urgency Score:** ${summary.urgencyScore}/10

**Chief Complaint:** ${summary.chiefComplaint}

**Symptoms:**
${summary.symptoms.map(s => `• ${s.name} (${s.severity}/10) - ${s.description || 'No additional details'}`).join('\n')}

**Red Flags:** ${summary.redFlags.length > 0 ? summary.redFlags.join(', ') : 'None identified'}

**Recommended Response Time:** ${summary.estimatedTimeToSee} minutes

**Session ID:** ${summary.sessionId}
**Assessment Time:** ${summary.timestamp}`;
  }

  formatEmailContent(summary) {
    const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; text-align: center;">
        <h1>🩺 Medical AI Assistant</h1>
        <h2>${summary.urgencyLevel.toUpperCase()} Patient Assessment</h2>
      </div>
      
      <div style="padding: 20px; background: #f8f9fa;">
        <div style="background: white; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
          <h3>Patient Information</h3>
          <p><strong>Name:</strong> ${summary.patient.name}</p>
          <p><strong>Email:</strong> ${summary.patient.email}</p>
          <p><strong>Age:</strong> ${summary.patient.age}</p>
          <p><strong>Gender:</strong> ${summary.patient.gender}</p>
          <p><strong>Urgency Score:</strong> <span style="color: ${this.getUrgencyColor(summary.urgencyScore)}; font-weight: bold;">${summary.urgencyScore}/10</span></p>
        </div>
        
        <div style="background: white; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
          <h3>Clinical Summary</h3>
          <p><strong>Chief Complaint:</strong> ${summary.chiefComplaint}</p>
          <h4>Symptoms:</h4>
          <ul>
            ${summary.symptoms.map(s => `<li><strong>${s.name}</strong> (Severity: ${s.severity}/10)<br>${s.description || 'No additional details'}</li>`).join('')}
          </ul>
        </div>
        
        ${summary.redFlags.length > 0 ? `
        <div style="background: #fff3cd; padding: 20px; border-radius: 8px; border-left: 4px solid #ffc107; margin-bottom: 20px;">
          <h3 style="color: #856404;">⚠️ Red Flags Identified</h3>
          <ul style="color: #856404;">
            ${summary.redFlags.map(flag => `<li>${flag}</li>`).join('')}
          </ul>
        </div>
        ` : ''}
        
        <div style="background: white; padding: 20px; border-radius: 8px;">
          <h3>Recommendations</h3>
          <p><strong>Recommended Response Time:</strong> ${summary.estimatedTimeToSee} minutes</p>
          <ul>
            ${summary.recommendations.map(rec => `<li>${rec}</li>`).join('')}
          </ul>
        </div>
        
        <div style="text-align: center; margin-top: 20px; font-size: 12px; color: #6c757d;">
          <p>Session ID: ${summary.sessionId}</p>
          <p>Assessment completed at: ${summary.timestamp}</p>
        </div>
      </div>
    </div>`;

    const text = `
MEDICAL AI ASSISTANT - ${summary.urgencyLevel.toUpperCase()} PATIENT ASSESSMENT

Patient: ${summary.patient.name} (${summary.patient.age}, ${summary.patient.gender})
Email: ${summary.patient.email}
Urgency Score: ${summary.urgencyScore}/10

Chief Complaint: ${summary.chiefComplaint}

Symptoms:
${summary.symptoms.map(s => `- ${s.name} (${s.severity}/10): ${s.description || 'No additional details'}`).join('\n')}

${summary.redFlags.length > 0 ? `Red Flags: ${summary.redFlags.join(', ')}` : ''}

Recommended Response Time: ${summary.estimatedTimeToSee} minutes

Recommendations:
${summary.recommendations.map(rec => `- ${rec}`).join('\n')}

Session ID: ${summary.sessionId}
Assessment Time: ${summary.timestamp}
    `;

    return { html, text };
  }

  formatSMSMessage(summary) {
    return `🩺 ${summary.urgencyLevel.toUpperCase()}: ${summary.patient.name} - ${summary.chiefComplaint}. Urgency: ${summary.urgencyScore}/10. Respond within ${summary.estimatedTimeToSee}min. Session: ${summary.sessionId}`;
  }

  // Helper methods
  extractChiefComplaint(symptoms, responses) {
    if (symptoms.length > 0) {
      return symptoms[0].name;
    }
    
    // Extract from responses if no structured symptoms
    for (const response of responses) {
      if (response.content && response.content.length > 10) {
        return response.content.substring(0, 100) + '...';
      }
    }
    
    return 'Patient assessment completed';
  }

  extractRiskFactors(responses) {
    const riskKeywords = [
      'family history', 'diabetes', 'hypertension', 'smoking',
      'chest pain', 'shortness of breath', 'heart disease'
    ];
    
    const factors = [];
    responses.forEach(response => {
      const content = (response.content || '').toLowerCase();
      riskKeywords.forEach(keyword => {
        if (content.includes(keyword)) {
          factors.push(keyword);
        }
      });
    });
    
    return [...new Set(factors)]; // Remove duplicates
  }

  identifyRedFlags(symptoms, responses, urgencyScore) {
    const redFlags = [];
    
    // High urgency score itself is a red flag
    if (urgencyScore >= 7) {
      redFlags.push('High urgency score detected');
    }
    
    // Symptom-based red flags
    symptoms.forEach(symptom => {
      if (symptom.name.includes('chest pain') && symptom.severity >= 7) {
        redFlags.push('Severe chest pain');
      }
      if (symptom.name.includes('shortness of breath')) {
        redFlags.push('Breathing difficulties');
      }
    });
    
    return redFlags;
  }

  generateRecommendations(urgencyLevel, symptoms) {
    const baseRecommendations = [
      'Schedule consultation with cardiologist',
      'Review patient history and medications',
      'Consider diagnostic tests based on symptoms'
    ];
    
    if (urgencyLevel === 'critical' || urgencyLevel === 'urgent') {
      baseRecommendations.unshift('Immediate medical evaluation required');
      baseRecommendations.push('Consider emergency department referral if appropriate');
    }
    
    return baseRecommendations;
  }

  assessCompleteness(patient, symptoms, responses) {
    let score = 0;
    
    if (patient.name) score += 0.2;
    if (patient.email) score += 0.2;
    if (patient.age) score += 0.1;
    if (symptoms.length > 0) score += 0.3;
    if (responses.length >= 3) score += 0.2;
    
    return Math.min(score, 1.0);
  }

  getAppointmentDuration(urgencyLevel) {
    const durations = {
      critical: 60, // 1 hour
      urgent: 45,   // 45 minutes
      priority: 30, // 30 minutes
      standard: 30, // 30 minutes
      routine: 30   // 30 minutes
    };
    
    return durations[urgencyLevel] || 30;
  }

  getUrgencyColor(score) {
    if (score >= 7) return '#dc3545'; // Red
    if (score >= 5) return '#fd7e14'; // Orange
    if (score >= 3) return '#ffc107'; // Yellow
    return '#28a745'; // Green
  }

  async sendEmergencyFallbackNotification(patientData, error) {
    try {
      // Emergency notification to on-call service
      const emergencyMessage = `🚨 SYSTEM ERROR - Patient assessment failed
Session: ${patientData.sessionId}
Patient: ${patientData.patientData?.name || 'Unknown'}
Error: ${error.message}
Time: ${new Date().toISOString()}

Please contact patient directly: ${patientData.patientData?.email || 'No email provided'}`;

      await this.telegramService.sendMessage(
        this.doctorContacts.on_call.telegram,
        emergencyMessage,
        { urgency: 'critical', emergency: true }
      );
      
      logger.info('Emergency fallback notification sent');
    } catch (fallbackError) {
      logger.error('Emergency fallback notification failed:', fallbackError);
    }
  }

  async sendImmediateUrgentNotification(urgentData) {
    try {
      const message = `🚨 URGENT ESCALATION REQUIRED

Session: ${urgentData.sessionId}
Urgency Score: ${urgentData.urgencyScore}/10
Time: ${urgentData.timestamp}

Risk Factors:
${urgentData.riskFactors.map(factor => `• ${factor.description || factor.type}`).join('\n')}

IMMEDIATE ATTENTION REQUIRED`;

      // Send to on-call doctor immediately
      await this.telegramService.sendMessage(
        this.doctorContacts.on_call.telegram,
        message,
        { urgency: 'critical', immediate: true }
      );
      
      logger.warn('Immediate urgent notification sent to on-call doctor');
    } catch (error) {
      logger.error('Failed to send immediate urgent notification:', error);
    }
  }
}

module.exports = NotificationOrchestrator;
