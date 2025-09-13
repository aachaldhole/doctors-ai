import { useState, useEffect, useCallback, useRef } from 'react';
import { VOICE_CONFIG, ERROR_MESSAGES } from '../utils/constants';

/**
 * Custom hook for managing voice input using Web Speech API
 */
export const useVoice = () => {
  const [isListening, setIsListening] = useState(false);
  const [isSupported, setIsSupported] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [finalTranscript, setFinalTranscript] = useState('');
  const [confidence, setConfidence] = useState(0);
  const [error, setError] = useState(null);
  const [interimResults, setInterimResults] = useState('');

  // Refs for managing recognition
  const recognitionRef = useRef(null);
  const isRecognitionActiveRef = useRef(false);
  const silenceTimeoutRef = useRef(null);
  const restartTimeoutRef = useRef(null);

  // Check browser support on mount
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (SpeechRecognition) {
      setIsSupported(true);
      
      // Initialize recognition instance
      const recognition = new SpeechRecognition();
      
      // Configure recognition
      recognition.continuous = VOICE_CONFIG.CONTINUOUS;
      recognition.interimResults = VOICE_CONFIG.INTERIM_RESULTS;
      recognition.lang = VOICE_CONFIG.LANGUAGE;
      recognition.maxAlternatives = VOICE_CONFIG.MAX_ALTERNATIVES;

      recognitionRef.current = recognition;
      setupRecognitionHandlers(recognition);
    } else {
      setIsSupported(false);
      setError(ERROR_MESSAGES.VOICE_NOT_SUPPORTED);
    }

    return () => {
      cleanup();
    };
  }, []);

  // Setup recognition event handlers
  const setupRecognitionHandlers = (recognition) => {
    recognition.onstart = () => {
      console.log('Voice recognition started');
      setIsListening(true);
      setError(null);
      isRecognitionActiveRef.current = true;
      startSilenceTimer();
    };

    recognition.onend = () => {
      console.log('Voice recognition ended');
      setIsListening(false);
      isRecognitionActiveRef.current = false;
      clearSilenceTimer();
      
      // Auto-restart if still supposed to be listening
      if (isListening && !error) {
        scheduleRestart();
      }
    };

    recognition.onresult = (event) => {
      let interimTranscriptText = '';
      let finalTranscriptText = '';
      
      // Process all results
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcriptText = result[0].transcript;
        const resultConfidence = result[0].confidence;
        
        if (result.isFinal) {
          finalTranscriptText += transcriptText;
          setConfidence(resultConfidence || 0);
        } else {
          interimTranscriptText += transcriptText;
        }
      }
      
      // Update state
      setInterimResults(interimTranscriptText);
      setTranscript(interimTranscriptText + finalTranscriptText);
      
      if (finalTranscriptText) {
        setFinalTranscript(prev => prev + finalTranscriptText);
        resetSilenceTimer();
      }
    };

    recognition.onerror = (event) => {
      console.error('Voice recognition error:', event.error);
      setIsListening(false);
      isRecognitionActiveRef.current = false;
      
      switch (event.error) {
        case 'not-allowed':
        case 'permission-denied':
          setError(ERROR_MESSAGES.VOICE_PERMISSION_DENIED);
          break;
        case 'no-speech':
          setError('No speech detected. Please try again.');
          break;
        case 'audio-capture':
          setError('Microphone not available. Please check your device.');
          break;
        case 'network':
          setError('Network error occurred. Please check your connection.');
          break;
        default:
          setError(`Voice recognition error: ${event.error}`);
      }
    };

    recognition.onnomatch = () => {
      console.warn('No speech recognition match');
      setError('Could not understand the speech. Please try again.');
    };
  };

  // Start listening
  const startListening = useCallback(async () => {
    if (!isSupported) {
      setError(ERROR_MESSAGES.VOICE_NOT_SUPPORTED);
      return false;
    }

    if (!recognitionRef.current) {
      setError('Voice recognition not initialized');
      return false;
    }

    // Request microphone permission
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      setError(ERROR_MESSAGES.VOICE_PERMISSION_DENIED);
      return false;
    }

    try {
      // Reset state
      setTranscript('');
      setFinalTranscript('');
      setInterimResults('');
      setConfidence(0);
      setError(null);
      
      // Start recognition
      recognitionRef.current.start();
      return true;
    } catch (err) {
      console.error('Failed to start voice recognition:', err);
      setError('Failed to start voice recognition');
      return false;
    }
  }, [isSupported]);

  // Stop listening
  const stopListening = useCallback(() => {
    if (recognitionRef.current && isRecognitionActiveRef.current) {
      recognitionRef.current.stop();
    }
    
    setIsListening(false);
    isRecognitionActiveRef.current = false;
    clearSilenceTimer();
    clearRestartTimer();
  }, []);

  // Toggle listening
  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  // Clear transcript
  const clearTranscript = useCallback(() => {
    setTranscript('');
    setFinalTranscript('');
    setInterimResults('');
    setConfidence(0);
  }, []);

  // Reset error
  const resetError = useCallback(() => {
    setError(null);
  }, []);

  // Silence timer management
  const startSilenceTimer = useCallback(() => {
    clearSilenceTimer();
    silenceTimeoutRef.current = setTimeout(() => {
      if (isRecognitionActiveRef.current) {
        console.log('Stopping due to silence');
        stopListening();
      }
    }, 5000); // Stop after 5 seconds of silence
  }, [stopListening]);

  const resetSilenceTimer = useCallback(() => {
    clearSilenceTimer();
    startSilenceTimer();
  }, [startSilenceTimer]);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimeoutRef.current) {
      clearTimeout(silenceTimeoutRef.current);
      silenceTimeoutRef.current = null;
    }
  }, []);

  // Restart timer management
  const scheduleRestart = useCallback(() => {
    clearRestartTimer();
    restartTimeoutRef.current = setTimeout(() => {
      if (!isRecognitionActiveRef.current && isListening) {
        console.log('Restarting voice recognition');
        startListening();
      }
    }, 100);
  }, [isListening, startListening]);

  const clearRestartTimer = useCallback(() => {
    if (restartTimeoutRef.current) {
      clearTimeout(restartTimeoutRef.current);
      restartTimeoutRef.current = null;
    }
  }, []);

  // Cleanup function
  const cleanup = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    clearSilenceTimer();
    clearRestartTimer();
    setIsListening(false);
    isRecognitionActiveRef.current = false;
  }, [clearSilenceTimer, clearRestartTimer]);

  // Get voice input statistics
  const getVoiceStats = useCallback(() => {
    return {
      isSupported,
      isListening,
      hasTranscript: !!transcript,
      hasFinalTranscript: !!finalTranscript,
      confidence,
      transcriptLength: transcript.length,
      wordCount: transcript.split(/\s+/).filter(word => word.length > 0).length,
      hasError: !!error
    };
  }, [isSupported, isListening, transcript, finalTranscript, confidence, error]);

  // Check if transcript meets confidence threshold
  const isTranscriptReliable = useCallback(() => {
    return confidence >= VOICE_CONFIG.CONFIDENCE_THRESHOLD;
  }, [confidence]);

  // Get formatted transcript for display
  const getFormattedTranscript = useCallback(() => {
    if (interimResults && finalTranscript) {
      return {
        final: finalTranscript,
        interim: interimResults,
        combined: finalTranscript + interimResults,
        isReliable: isTranscriptReliable()
      };
    } else if (finalTranscript) {
      return {
        final: finalTranscript,
        interim: '',
        combined: finalTranscript,
        isReliable: isTranscriptReliable()
      };
    } else if (interimResults) {
      return {
        final: '',
        interim: interimResults,
        combined: interimResults,
        isReliable: false
      };
    }
    
    return {
      final: '',
      interim: '',
      combined: '',
      isReliable: false
    };
  }, [finalTranscript, interimResults, isTranscriptReliable]);

  return {
    // State
    isSupported,
    isListening,
    transcript,
    finalTranscript,
    interimResults,
    confidence,
    error,
    
    // Actions
    startListening,
    stopListening,
    toggleListening,
    clearTranscript,
    resetError,
    
    // Utilities
    getVoiceStats,
    isTranscriptReliable,
    getFormattedTranscript,
    cleanup
  };
};
