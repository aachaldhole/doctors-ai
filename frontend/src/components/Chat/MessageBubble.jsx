import React from 'react';
import { motion } from 'framer-motion';
import classNames from 'classnames';
import { 
  UserIcon, 
  ComputerDesktopIcon,
  MicrophoneIcon,
  ExclamationTriangleIcon,
  ClockIcon
} from '@heroicons/react/24/outline';

// Utils
import { MESSAGE_CATEGORIES, URGENCY_LEVELS } from '../../utils/constants';
import { formatMessageTime } from '../../utils/formatters';

const MessageBubble = ({ 
  message, 
  urgencyLevel = 'normal', 
  isLatest = false,
  showTimestamp = true 
}) => {
  const { id, type, content, timestamp, category, messageType, metadata } = message;
  
  // Get message styling based on type and category
  const getMessageStyling = () => {
    if (type === 'user') {
      return {
        containerClass: 'justify-end',
        bubbleClass: classNames(
          'max-w-xs lg:max-w-md px-4 py-3 rounded-2xl shadow-sm',
          messageType === 'voice' 
            ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white'
            : 'bg-medical-blue text-white',
          urgencyLevel === 'high' && 'ring-2 ring-red-300 shadow-md'
        ),
        showAvatar: false
      };
    }

    // AI message styling based on category
    const categoryConfig = MESSAGE_CATEGORIES[category?.toUpperCase()] || MESSAGE_CATEGORIES.BASIC_INFO;
    
    return {
      containerClass: 'justify-start',
      bubbleClass: classNames(
        'max-w-xs lg:max-w-md px-4 py-3 rounded-2xl shadow-sm',
        categoryConfig.lightColor,
        'border border-gray-200',
        urgencyLevel === 'high' && category === 'red_flags' && 'urgent-pulse ring-2 ring-red-400'
      ),
      textClass: categoryConfig.textColor,
      showAvatar: true,
      categoryIcon: categoryConfig.icon
    };
  };

  const styling = getMessageStyling();

  // Animation variants
  const messageVariants = {
    initial: { 
      opacity: 0, 
      y: 20,
      scale: 0.95
    },
    animate: { 
      opacity: 1, 
      y: 0,
      scale: 1,
      transition: {
        duration: 0.3,
        ease: "easeOut"
      }
    },
    exit: {
      opacity: 0,
      y: -20,
      transition: {
        duration: 0.2
      }
    }
  };

  return (
    <motion.div
      variants={messageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className={classNames(
        'flex items-end space-x-3 mb-4',
        styling.containerClass
      )}
    >
      {/* AI Avatar */}
      {styling.showAvatar && (
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-r from-medical-blue to-blue-600 flex items-center justify-center shadow-sm">
          <ComputerDesktopIcon className="w-4 h-4 text-white" />
        </div>
      )}

      {/* Message Content */}
      <div className="flex flex-col space-y-1">
        {/* Message Bubble */}
        <div className={styling.bubbleClass}>
          {/* Category indicator for AI messages */}
          {type === 'ai' && category && (
            <div className="flex items-center space-x-2 mb-2 pb-2 border-b border-gray-200 border-opacity-50">
              <span className="text-lg">{styling.categoryIcon}</span>
              <span className="text-xs font-medium text-gray-600">
                {getCategoryLabel(category)}
              </span>
            </div>
          )}

          {/* Message Text */}
          <p className={classNames(
            'text-sm leading-relaxed',
            styling.textClass || (type === 'user' ? 'text-white' : 'text-gray-800')
          )}>
            {content}
          </p>

          {/* Voice message indicator */}
          {messageType === 'voice' && (
            <div className="flex items-center space-x-1 mt-2 pt-2 border-t border-white border-opacity-30">
              <MicrophoneIcon className="w-3 h-3 opacity-75" />
              <span className="text-xs opacity-75">Voice message</span>
            </div>
          )}

          {/* Urgency indicator for high-priority messages */}
          {urgencyLevel === 'high' && category === 'red_flags' && (
            <div className="flex items-center space-x-1 mt-2 pt-2 border-t border-red-200">
              <ExclamationTriangleIcon className="w-3 h-3 text-red-600" />
              <span className="text-xs text-red-700 font-medium">Priority Question</span>
            </div>
          )}

          {/* Metadata display for system messages */}
          {metadata?.isCompletion && (
            <div className="mt-2 pt-2 border-t border-gray-200 border-opacity-50">
              <div className="text-xs text-gray-500 space-y-1">
                {metadata.notificationSent && (
                  <div>✅ Doctor notified</div>
                )}
                {metadata.appointmentScheduled && (
                  <div>📅 Appointment scheduled</div>
                )}
                {metadata.estimatedResponseTime && (
                  <div>⏱️ Response within {metadata.estimatedResponseTime}</div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Timestamp */}
        {showTimestamp && (
          <div className={classNames(
            'text-xs text-gray-500 flex items-center space-x-1',
            type === 'user' ? 'justify-end' : 'justify-start'
          )}>
            <ClockIcon className="w-3 h-3" />
            <span>{formatMessageTime(timestamp)}</span>
          </div>
        )}
      </div>

      {/* User Avatar */}
      {type === 'user' && (
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-r from-gray-600 to-gray-700 flex items-center justify-center shadow-sm">
          <UserIcon className="w-4 h-4 text-white" />
        </div>
      )}
    </motion.div>
  );
};

// Helper function to get category label
const getCategoryLabel = (category) => {
  const labels = {
    'greeting': 'Welcome',
    'basic_info': 'Basic Information',
    'symptoms': 'Symptoms',
    'medical_history': 'Medical History', 
    'red_flags': 'Important Assessment',
    'vital_signs': 'Vital Signs',
    'follow_up': 'Follow-up Questions',
    'summary': 'Summary',
    'general': 'General'
  };
  
  return labels[category] || 'General';
};

export default MessageBubble;
