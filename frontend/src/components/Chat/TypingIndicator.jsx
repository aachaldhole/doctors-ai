import React from 'react';
import { motion } from 'framer-motion';
import classNames from 'classnames';
import { ComputerDesktopIcon } from '@heroicons/react/24/outline';

const TypingIndicator = ({ urgencyLevel = 'normal', message = 'AI is thinking...' }) => {
  // Get styling based on urgency level
  const getIndicatorStyling = () => {
    switch (urgencyLevel) {
      case 'high':
        return {
          containerClass: 'bg-red-50 border-red-200',
          textClass: 'text-red-700',
          dotClass: 'bg-red-500'
        };
      case 'medium':
        return {
          containerClass: 'bg-yellow-50 border-yellow-200',
          textClass: 'text-yellow-700',
          dotClass: 'bg-yellow-500'
        };
      default:
        return {
          containerClass: 'bg-blue-50 border-blue-200',
          textClass: 'text-blue-700',
          dotClass: 'bg-blue-500'
        };
    }
  };

  const styling = getIndicatorStyling();

  // Animation variants for the container
  const containerVariants = {
    initial: { 
      opacity: 0, 
      y: 10,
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
      y: -10,
      scale: 0.95,
      transition: {
        duration: 0.2
      }
    }
  };

  // Animation variants for typing dots
  const dotVariants = {
    initial: { 
      scale: 0,
      opacity: 0.5
    },
    animate: { 
      scale: 1,
      opacity: 1,
      transition: {
        duration: 0.6,
        ease: "easeInOut",
        repeat: Infinity,
        repeatType: "reverse"
      }
    }
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="flex items-end space-x-3 mb-4"
    >
      {/* AI Avatar */}
      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-r from-medical-blue to-blue-600 flex items-center justify-center shadow-sm">
        <ComputerDesktopIcon className="w-4 h-4 text-white" />
      </div>

      {/* Typing Bubble */}
      <div className="flex flex-col space-y-1">
        <div className={classNames(
          'max-w-xs px-4 py-3 rounded-2xl shadow-sm border',
          styling.containerClass
        )}>
          <div className="flex items-center space-x-3">
            {/* Typing Dots */}
            <div className="flex items-center space-x-1">
              {[0, 1, 2].map((index) => (
                <motion.div
                  key={index}
                  variants={dotVariants}
                  initial="initial"
                  animate="animate"
                  className={classNames(
                    'w-2 h-2 rounded-full',
                    styling.dotClass
                  )}
                  style={{
                    animationDelay: `${index * 0.2}s`
                  }}
                />
              ))}
            </div>

            {/* Typing Message */}
            <span className={classNames(
              'text-sm font-medium',
              styling.textClass
            )}>
              {message}
            </span>
          </div>

          {/* Additional context for high urgency */}
          {urgencyLevel === 'high' && (
            <div className="mt-2 pt-2 border-t border-red-200">
              <div className="flex items-center space-x-1">
                <span className="text-xs text-red-600">
                  🚨 Processing priority assessment
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Status indicator */}
        <div className="text-xs text-gray-500 flex items-center space-x-1">
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
          <span>AI assistant is responding</span>
        </div>
      </div>
    </motion.div>
  );
};

// Alternative typing indicator with just dots (minimal version)
export const MinimalTypingIndicator = ({ urgencyLevel = 'normal' }) => {
  const styling = urgencyLevel === 'high' 
    ? { dotClass: 'bg-red-500' }
    : { dotClass: 'bg-blue-500' };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="flex items-end space-x-3 mb-4"
    >
      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-r from-medical-blue to-blue-600 flex items-center justify-center shadow-sm">
        <ComputerDesktopIcon className="w-4 h-4 text-white" />
      </div>

      <div className="bg-gray-100 px-4 py-3 rounded-2xl">
        <div className="typing-indicator flex items-center space-x-1">
          {[0, 1, 2].map((index) => (
            <motion.span
              key={index}
              className={classNames('w-2 h-2 rounded-full', styling.dotClass)}
              animate={{
                scale: [1, 1.2, 1],
                opacity: [0.5, 1, 0.5]
              }}
              transition={{
                duration: 1.4,
                ease: "easeInOut",
                repeat: Infinity,
                delay: index * 0.16
              }}
            />
          ))}
        </div>
      </div>
    </motion.div>
  );
};

// Typing indicator with custom message and avatar
export const CustomTypingIndicator = ({ 
  message = 'Typing...', 
  avatar = null, 
  urgencyLevel = 'normal',
  showDots = true 
}) => {
  const styling = urgencyLevel === 'high' 
    ? { 
        containerClass: 'bg-red-50 border-red-200',
        textClass: 'text-red-700',
        dotClass: 'bg-red-500'
      }
    : { 
        containerClass: 'bg-blue-50 border-blue-200',
        textClass: 'text-blue-700',
        dotClass: 'bg-blue-500'
      };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="flex items-end space-x-3 mb-4"
    >
      {avatar || (
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-r from-medical-blue to-blue-600 flex items-center justify-center shadow-sm">
          <ComputerDesktopIcon className="w-4 h-4 text-white" />
        </div>
      )}

      <div className={classNames(
        'px-4 py-3 rounded-2xl shadow-sm border max-w-xs',
        styling.containerClass
      )}>
        <div className="flex items-center space-x-3">
          {showDots && (
            <div className="typing-indicator flex items-center space-x-1">
              {[0, 1, 2].map((index) => (
                <motion.span
                  key={index}
                  className={classNames('w-1.5 h-1.5 rounded-full', styling.dotClass)}
                  animate={{
                    scale: [1, 1.3, 1],
                    opacity: [0.4, 1, 0.4]
                  }}
                  transition={{
                    duration: 1.2,
                    ease: "easeInOut",
                    repeat: Infinity,
                    delay: index * 0.15
                  }}
                />
              ))}
            </div>
          )}
          
          <span className={classNames(
            'text-sm',
            styling.textClass
          )}>
            {message}
          </span>
        </div>
      </div>
    </motion.div>
  );
};

export default TypingIndicator;
