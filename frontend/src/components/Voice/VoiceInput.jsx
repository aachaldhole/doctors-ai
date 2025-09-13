import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import classNames from 'classnames';
import {
  MicrophoneIcon,
  StopIcon,
  XMarkIcon,
  ExclamationTriangleIcon,
  SpeakerWaveIcon
} from '@heroicons/react/24/outline';

const VoiceInput = ({
  isListening = false,
  transcript = '',
  onStop,
  error = null,
  confidence = 0,
  showTranscript = true,
  onCancel = null
}) => {
  const [audioLevel, setAudioLevel] = useState(0);
  const [recordingDuration, setRecordingDuration] = useState(0);
  
  // Simulate audio level animation
  useEffect(() => {
    let interval;
    
    if (isListening) {
      interval = setInterval(() => {
        setAudioLevel(Math.random() * 100);
      }, 100);
      
      // Duration counter
      const durationInterval = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);
      
      return () => {
        clearInterval(interval);
        clearInterval(durationInterval);
      };
    } else {
      setAudioLevel(0);
      setRecordingDuration(0);
    }
    
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isListening]);

  // Format duration
  const formatDuration = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Overlay animation variants
  const overlayVariants = {
    initial: { 
      opacity: 0,
      scale: 0.9
    },
    animate: { 
      opacity: 1,
      scale: 1,
      transition: {
        duration: 0.3,
        ease: "easeOut"
      }
    },
    exit: {
      opacity: 0,
      scale: 0.9,
      transition: {
        duration: 0.2
      }
    }
  };

  // Microphone pulse animation
  const microphoneVariants = {
    listening: {
      scale: [1, 1.1, 1],
      transition: {
        duration: 1.5,
        repeat: Infinity,
        ease: "easeInOut"
      }
    },
    idle: {
      scale: 1
    }
  };

  // Audio wave animation
  const waveVariants = {
    animate: {
      scaleY: [0.5, 1, 0.5],
      transition: {
        duration: 0.5,
        repeat: Infinity,
        ease: "easeInOut"
      }
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        variants={overlayVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
        onClick={(e) => e.target === e.currentTarget && onCancel?.()}
      >
        <motion.div
          className="bg-white rounded-2xl p-8 max-w-md w-full text-center shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl font-semibold text-gray-900">
              Voice Input
            </h3>
            
            {onCancel && (
              <button
                onClick={onCancel}
                className="p-2 text-gray-400 hover:text-gray-600 transition-colors rounded-full hover:bg-gray-100"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Microphone Visual */}
          <div className="relative mb-8">
            {/* Outer pulse rings */}
            {isListening && (
              <>
                <motion.div
                  className="absolute inset-0 rounded-full border-4 border-red-500 opacity-20"
                  animate={{
                    scale: [1, 2, 1],
                    opacity: [0.2, 0, 0.2]
                  }}
                  transition={{
                    duration: 2,
                    repeat: Infinity,
                    ease: "easeOut"
                  }}
                />
                <motion.div
                  className="absolute inset-0 rounded-full border-4 border-red-500 opacity-30"
                  animate={{
                    scale: [1, 1.5, 1],
                    opacity: [0.3, 0, 0.3]
                  }}
                  transition={{
                    duration: 2,
                    repeat: Infinity,
                    ease: "easeOut",
                    delay: 0.5
                  }}
                />
              </>
            )}

            {/* Main microphone button */}
            <motion.div
              variants={microphoneVariants}
              animate={isListening ? "listening" : "idle"}
              className={classNames(
                'relative w-24 h-24 rounded-full flex items-center justify-center mx-auto shadow-lg cursor-pointer',
                isListening 
                  ? 'bg-red-500 text-white' 
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              )}
              onClick={onStop}
            >
              {isListening ? (
                <StopIcon className="w-10 h-10" />
              ) : (
                <MicrophoneIcon className="w-10 h-10" />
              )}
            </motion.div>

            {/* Audio level visualization */}
            {isListening && (
              <div className="absolute -bottom-4 left-1/2 transform -translate-x-1/2 flex items-end space-x-1">
                {[...Array(5)].map((_, index) => (
                  <motion.div
                    key={index}
                    className="w-1 bg-red-500 rounded-full"
                    variants={waveVariants}
                    animate="animate"
                    style={{
                      height: `${8 + (audioLevel / 100) * 16}px`,
                      animationDelay: `${index * 0.1}s`
                    }}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Status */}
          <div className="mb-6">
            {error ? (
              <div className="text-red-600 space-y-2">
                <ExclamationTriangleIcon className="w-8 h-8 mx-auto" />
                <p className="text-sm font-medium">Recording Error</p>
                <p className="text-xs">{error}</p>
              </div>
            ) : isListening ? (
              <div className="text-red-600 space-y-2">
                <div className="flex items-center justify-center space-x-2">
                  <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                  <span className="text-sm font-medium">Recording...</span>
                </div>
                <p className="text-xs text-gray-500">
                  Duration: {formatDuration(recordingDuration)}
                </p>
              </div>
            ) : (
              <div className="text-gray-600 space-y-2">
                <SpeakerWaveIcon className="w-8 h-8 mx-auto" />
                <p className="text-sm font-medium">Ready to record</p>
                <p className="text-xs text-gray-500">
                  Click microphone to start
                </p>
              </div>
            )}
          </div>

          {/* Transcript Display */}
          {showTranscript && transcript && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-gray-50 rounded-lg p-4 mb-6 text-left"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-gray-500 uppercase">
                  Transcript
                </span>
                {confidence > 0 && (
                  <span className={classNames(
                    'text-xs px-2 py-1 rounded-full',
                    confidence > 0.8 
                      ? 'bg-green-100 text-green-700'
                      : confidence > 0.6
                        ? 'bg-yellow-100 text-yellow-700'
                        : 'bg-red-100 text-red-700'
                  )}>
                    {Math.round(confidence * 100)}% confident
                  </span>
                )}
              </div>
              
              <p className="text-sm text-gray-800 leading-relaxed">
                {transcript}
              </p>
            </motion.div>
          )}

          {/* Action Buttons */}
          <div className="space-y-3">
            <button
              onClick={onStop}
              className={classNames(
                'w-full py-3 px-4 rounded-lg font-medium transition-colors',
                isListening
                  ? 'bg-red-500 text-white hover:bg-red-600'
                  : 'bg-medical-blue text-white hover:bg-blue-700'
              )}
            >
              {isListening ? 'Stop Recording' : 'Start Recording'}
            </button>

            {onCancel && (
              <button
                onClick={onCancel}
                className="w-full py-2 px-4 text-gray-600 hover:text-gray-800 transition-colors"
              >
                Cancel
              </button>
            )}
          </div>

          {/* Tips */}
          <div className="mt-6 p-4 bg-blue-50 rounded-lg">
            <h4 className="text-sm font-medium text-blue-800 mb-2">
              Voice Input Tips:
            </h4>
            <ul className="text-xs text-blue-700 space-y-1 text-left">
              <li>• Speak clearly and at normal volume</li>
              <li>• Describe symptoms in simple terms</li>
              <li>• Include when symptoms started</li>
              <li>• Mention severity (mild, moderate, severe)</li>
            </ul>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

// Compact voice button component
export const VoiceButton = ({
  isListening = false,
  onToggle,
  disabled = false,
  size = 'md',
  className = ''
}) => {
  const getSizeClass = () => {
    switch (size) {
      case 'sm': return 'w-8 h-8';
      case 'md': return 'w-10 h-10';
      case 'lg': return 'w-12 h-12';
      default: return 'w-10 h-10';
    }
  };

  const getIconSize = () => {
    switch (size) {
      case 'sm': return 'w-4 h-4';
      case 'md': return 'w-5 h-5';
      case 'lg': return 'w-6 h-6';
      default: return 'w-5 h-5';
    }
  };

  return (
    <motion.button
      onClick={onToggle}
      disabled={disabled}
      whileHover={{ scale: disabled ? 1 : 1.05 }}
      whileTap={{ scale: disabled ? 1 : 0.95 }}
      className={classNames(
        'rounded-full flex items-center justify-center transition-all duration-200',
        'focus:outline-none focus:ring-2 focus:ring-offset-2',
        getSizeClass(),
        isListening
          ? 'bg-red-500 text-white voice-recording focus:ring-red-500'
          : 'bg-gray-100 text-gray-600 hover:bg-gray-200 focus:ring-medical-blue',
        disabled && 'opacity-50 cursor-not-allowed',
        className
      )}
      title={isListening ? 'Stop voice input' : 'Start voice input'}
    >
      {isListening ? (
        <StopIcon className={getIconSize()} />
      ) : (
        <MicrophoneIcon className={getIconSize()} />
      )}
    </motion.button>
  );
};

export default VoiceInput;
