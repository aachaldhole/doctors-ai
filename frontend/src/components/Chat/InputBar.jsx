import React, { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import classNames from 'classnames';
import {
  PaperAirplaneIcon,
  MicrophoneIcon,
  StopIcon,
  ExclamationTriangleIcon
} from '@heroicons/react/24/outline';

// Utils
import { sanitizeAndValidate } from '../../utils/validators';
import { COMMON_SYMPTOMS } from '../../utils/constants';

const InputBar = ({
  onSendMessage,
  onVoiceToggle,
  isListening = false,
  voiceSupported = false,
  disabled = false,
  placeholder = 'Type your message...',
  isConnected = true,
  showSuggestions = true
}) => {
  const [message, setMessage] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [showSymptomSuggestions, setShowSymptomSuggestions] = useState(false);
  const [filteredSuggestions, setFilteredSuggestions] = useState([]);
  const [selectedSuggestionIndex, setSelectedSuggestionIndex] = useState(-1);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const inputRef = useRef(null);
  const suggestionsRef = useRef(null);

  // Auto-resize textarea based on content
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.style.height = 'auto';
      inputRef.current.style.height = Math.min(inputRef.current.scrollHeight, 120) + 'px';
    }
  }, [message]);

  // Handle input change
  const handleInputChange = (e) => {
    const value = e.target.value;
    setMessage(value);

    // Show symptom suggestions for symptom-related keywords
    if (showSuggestions && value.length > 2) {
      const filtered = COMMON_SYMPTOMS.filter(symptom =>
        symptom.toLowerCase().includes(value.toLowerCase()) ||
        value.toLowerCase().includes(symptom.toLowerCase())
      ).slice(0, 5);

      if (filtered.length > 0) {
        setFilteredSuggestions(filtered);
        setShowSymptomSuggestions(true);
        setSelectedSuggestionIndex(-1);
      } else {
        setShowSymptomSuggestions(false);
      }
    } else {
      setShowSymptomSuggestions(false);
    }
  };

  // Handle key press
  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      
      if (showSymptomSuggestions && selectedSuggestionIndex >= 0) {
        // Select highlighted suggestion
        const selectedSuggestion = filteredSuggestions[selectedSuggestionIndex];
        setMessage(selectedSuggestion);
        setShowSymptomSuggestions(false);
        setSelectedSuggestionIndex(-1);
        inputRef.current?.focus();
      } else {
        // Send message
        handleSubmit();
      }
    } else if (e.key === 'ArrowDown' && showSymptomSuggestions) {
      e.preventDefault();
      setSelectedSuggestionIndex(prev => 
        prev < filteredSuggestions.length - 1 ? prev + 1 : 0
      );
    } else if (e.key === 'ArrowUp' && showSymptomSuggestions) {
      e.preventDefault();
      setSelectedSuggestionIndex(prev => 
        prev > 0 ? prev - 1 : filteredSuggestions.length - 1
      );
    } else if (e.key === 'Escape') {
      setShowSymptomSuggestions(false);
      setSelectedSuggestionIndex(-1);
    }
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    
    if (isSubmitting || disabled) return;

    // Validate message
    const validation = sanitizeAndValidate(message, 'message');
    if (!validation.isValid) {
      // Show error to user
      return;
    }

    if (validation.value.trim().length === 0) return;

    setIsSubmitting(true);
    
    try {
      await onSendMessage(validation.value, 'text');
      setMessage('');
      setShowSymptomSuggestions(false);
      setSelectedSuggestionIndex(-1);
    } catch (error) {
      console.error('Failed to send message:', error);
    } finally {
      setIsSubmitting(false);
      inputRef.current?.focus();
    }
  };

  // Handle suggestion selection
  const handleSuggestionSelect = (suggestion) => {
    setMessage(suggestion);
    setShowSymptomSuggestions(false);
    setSelectedSuggestionIndex(-1);
    inputRef.current?.focus();
  };

  // Handle voice button click
  const handleVoiceClick = () => {
    if (!voiceSupported) return;
    onVoiceToggle();
  };

  // Get input styling based on state
  const getInputStyling = () => {
    let borderClass = 'border-gray-300';
    let focusClass = 'focus:border-medical-blue focus:ring-medical-blue';

    if (!isConnected) {
      borderClass = 'border-yellow-300';
      focusClass = 'focus:border-yellow-500 focus:ring-yellow-500';
    } else if (disabled) {
      borderClass = 'border-gray-200';
      focusClass = '';
    }

    return { borderClass, focusClass };
  };

  const styling = getInputStyling();

  return (
    <div className="relative">
      {/* Symptom Suggestions */}
      {showSymptomSuggestions && filteredSuggestions.length > 0 && (
        <motion.div
          ref={suggestionsRef}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          className="absolute bottom-full left-0 right-0 mb-2 bg-white border border-gray-200 rounded-lg shadow-lg z-50 max-h-40 overflow-y-auto"
        >
          <div className="p-2">
            <div className="text-xs text-gray-500 mb-2 px-2">
              💡 Common symptoms:
            </div>
            {filteredSuggestions.map((suggestion, index) => (
              <button
                key={suggestion}
                onClick={() => handleSuggestionSelect(suggestion)}
                className={classNames(
                  'w-full text-left px-3 py-2 rounded-md text-sm transition-colors',
                  index === selectedSuggestionIndex
                    ? 'bg-medical-blue text-white'
                    : 'hover:bg-gray-100 text-gray-700'
                )}
              >
                {suggestion}
              </button>
            ))}
          </div>
        </motion.div>
      )}

      {/* Main Input Form */}
      <form onSubmit={handleSubmit} className="flex items-end space-x-3">
        {/* Text Input Area */}
        <div className="flex-1 relative">
          <textarea
            ref={inputRef}
            value={message}
            onChange={handleInputChange}
            onKeyDown={handleKeyPress}
            onFocus={() => setIsFocused(true)}
            onBlur={() => {
              setIsFocused(false);
              // Small delay to allow suggestion clicks
              setTimeout(() => setShowSymptomSuggestions(false), 150);
            }}
            placeholder={placeholder}
            disabled={disabled}
            rows={1}
            className={classNames(
              'w-full px-4 py-3 border rounded-2xl resize-none transition-all duration-200',
              'placeholder-gray-500 text-gray-900',
              'focus:outline-none focus:ring-2 focus:ring-opacity-50',
              styling.borderClass,
              styling.focusClass,
              disabled && 'bg-gray-100 cursor-not-allowed',
              isFocused && 'shadow-md',
              'min-h-[48px] max-h-[120px]'
            )}
            style={{ 
              scrollbarWidth: 'thin',
              scrollbarColor: '#cbd5e1 transparent'
            }}
          />

          {/* Character count for long messages */}
          {message.length > 800 && (
            <div className="absolute bottom-1 right-3 text-xs text-gray-400">
              {message.length}/1000
            </div>
          )}
        </div>

        {/* Voice Input Button */}
        {voiceSupported && (
          <motion.button
            type="button"
            onClick={handleVoiceClick}
            disabled={disabled}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className={classNames(
              'flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center transition-all duration-200',
              isListening
                ? 'bg-red-500 text-white voice-recording shadow-lg'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200',
              disabled && 'opacity-50 cursor-not-allowed',
              'focus:outline-none focus:ring-2 focus:ring-offset-2',
              isListening 
                ? 'focus:ring-red-500' 
                : 'focus:ring-medical-blue'
            )}
            title={isListening ? 'Stop voice input' : 'Start voice input'}
          >
            {isListening ? (
              <StopIcon className="w-5 h-5" />
            ) : (
              <MicrophoneIcon className="w-5 h-5" />
            )}
          </motion.button>
        )}

        {/* Send Button */}
        <motion.button
          type="submit"
          disabled={disabled || !message.trim() || isSubmitting}
          whileHover={{ scale: message.trim() ? 1.05 : 1 }}
          whileTap={{ scale: message.trim() ? 0.95 : 1 }}
          className={classNames(
            'flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center transition-all duration-200',
            'focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-medical-blue',
            message.trim() && !disabled && !isSubmitting
              ? 'bg-medical-blue text-white hover:bg-blue-700 shadow-md'
              : 'bg-gray-200 text-gray-400 cursor-not-allowed'
          )}
          title="Send message"
        >
          {isSubmitting ? (
            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <PaperAirplaneIcon className="w-5 h-5" />
          )}
        </motion.button>
      </form>

      {/* Connection Status Warning */}
      {!isConnected && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-2 flex items-center space-x-2 text-yellow-700 bg-yellow-50 px-3 py-2 rounded-lg border border-yellow-200"
        >
          <ExclamationTriangleIcon className="w-4 h-4 flex-shrink-0" />
          <span className="text-xs">
            Connection lost. Your message will be sent when reconnected.
          </span>
        </motion.div>
      )}

      {/* Usage Tips */}
      {isFocused && message.length === 0 && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-2 text-xs text-gray-500 flex items-center space-x-4"
        >
          <span>💬 Press Enter to send</span>
          {voiceSupported && <span>🎤 Click microphone for voice input</span>}
          <span>💡 Type symptoms for suggestions</span>
        </motion.div>
      )}
    </div>
  );
};

export default InputBar;
