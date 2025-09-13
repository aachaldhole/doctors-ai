import React from 'react';
import { motion } from 'framer-motion';
import classNames from 'classnames';
import {
  HandRaisedIcon,
  UserIcon,
  HeartIcon,
  QuestionMarkCircleIcon,
  ExclamationTriangleIcon,
  DocumentTextIcon,
  CheckCircleIcon,
  WifiIcon,
  ExclamationCircleIcon
} from '@heroicons/react/24/outline';

import { CONVERSATION_PHASES, URGENCY_LEVELS } from '../../utils/constants';
import { formatEstimatedTime, formatProgress } from '../../utils/formatters';

const ProgressTracker = ({
  phase = CONVERSATION_PHASES.GREETING,
  progress = 0,
  urgencyLevel = 'normal',
  estimatedTime = null,
  isConnected = true,
  isConnecting = false
}) => {
  
  // Phase configuration with icons and labels
  const phaseConfig = {
    [CONVERSATION_PHASES.GREETING]: {
      icon: HandRaisedIcon,
      label: 'Welcome',
      description: 'Getting started',
      color: 'blue'
    },
    [CONVERSATION_PHASES.BASIC_INFO]: {
      icon: UserIcon,
      label: 'Basic Info',
      description: 'Personal details',
      color: 'blue'
    },
    [CONVERSATION_PHASES.SYMPTOM_COLLECTION]: {
      icon: HeartIcon,
      label: 'Symptoms',
      description: 'Describing symptoms',
      color: 'orange'
    },
    [CONVERSATION_PHASES.FOLLOW_UP_QUESTIONS]: {
      icon: QuestionMarkCircleIcon,
      label: 'Assessment',
      description: 'Detailed questions',
      color: 'purple'
    },
    [CONVERSATION_PHASES.URGENCY_ASSESSMENT]: {
      icon: ExclamationTriangleIcon,
      label: 'Priority Check',
      description: 'Urgency evaluation',
      color: 'red'
    },
    [CONVERSATION_PHASES.SUMMARY]: {
      icon: DocumentTextIcon,
      label: 'Summary',
      description: 'Reviewing information',
      color: 'gray'
    },
    [CONVERSATION_PHASES.COMPLETED]: {
      icon: CheckCircleIcon,
      label: 'Complete',
      description: 'Assessment finished',
      color: 'green'
    }
  };

  const currentPhaseConfig = phaseConfig[phase] || phaseConfig[CONVERSATION_PHASES.GREETING];
  const urgencyConfig = URGENCY_LEVELS[urgencyLevel.toUpperCase()] || URGENCY_LEVELS.LOW;

  // Helper functions for step styling
  const getCompletedStyle = (color) => {
    const styles = {
      blue: 'bg-blue-500 border-blue-500 text-white',
      orange: 'bg-orange-500 border-orange-500 text-white',
      purple: 'bg-purple-500 border-purple-500 text-white',
      red: 'bg-red-500 border-red-500 text-white',
      gray: 'bg-gray-500 border-gray-500 text-white',
      green: 'bg-green-500 border-green-500 text-white'
    };
    return styles[color] || 'bg-blue-500 border-blue-500 text-white';
  };

  const getCurrentStyle = (color) => {
    const styles = {
      blue: 'border-blue-500 bg-white text-blue-500 shadow-md',
      orange: 'border-orange-500 bg-white text-orange-500 shadow-md',
      purple: 'border-purple-500 bg-white text-purple-500 shadow-md',
      red: 'border-red-500 bg-white text-red-500 shadow-md',
      gray: 'border-gray-500 bg-white text-gray-500 shadow-md',
      green: 'border-green-500 bg-white text-green-500 shadow-md'
    };
    return styles[color] || 'border-blue-500 bg-white text-blue-500 shadow-md';
  };

  // Get progress bar color based on urgency
  const getProgressColor = () => {
    switch (urgencyLevel) {
      case 'high': return 'bg-red-500';
      case 'medium': return 'bg-yellow-500';
      default: return 'bg-blue-500';
    }
  };

  // Get connection status indicator
  const getConnectionStatus = () => {
    if (isConnecting) {
      return {
        icon: ExclamationCircleIcon,
        text: 'Connecting...',
        color: 'text-yellow-600',
        bg: 'bg-yellow-100'
      };
    } else if (!isConnected) {
      return {
        icon: ExclamationCircleIcon,
        text: 'Disconnected',
        color: 'text-red-600',
        bg: 'bg-red-100'
      };
    } else {
      return {
        icon: WifiIcon,
        text: 'Connected',
        color: 'text-green-600',
        bg: 'bg-green-100'
      };
    }
  };

  const connectionStatus = getConnectionStatus();

  return (
    <div className="bg-white p-4 space-y-4">
      {/* Header Row */}
      <div className="flex items-center justify-between">
        {/* Current Phase */}
        <div className="flex items-center space-x-3">
          <div className={classNames(
            'w-10 h-10 rounded-full flex items-center justify-center',
            `bg-${currentPhaseConfig.color}-100`
          )}>
            <currentPhaseConfig.icon className={classNames(
              'w-5 h-5',
              `text-${currentPhaseConfig.color}-600`
            )} />
          </div>
          
          <div>
            <h3 className="text-lg font-semibold text-gray-900">
              {currentPhaseConfig.label}
            </h3>
            <p className="text-sm text-gray-500">
              {currentPhaseConfig.description}
            </p>
          </div>
        </div>

        {/* Status Indicators */}
        <div className="flex items-center space-x-3">
          {/* Urgency Level */}
          {urgencyLevel !== 'normal' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className={classNames(
                'px-3 py-1 rounded-full text-xs font-medium flex items-center space-x-1',
                urgencyConfig.bgColor,
                urgencyConfig.textColor
              )}
            >
              <span>{urgencyConfig.icon}</span>
              <span>{urgencyConfig.message}</span>
            </motion.div>
          )}

          {/* Connection Status */}
          <div className={classNames(
            'px-3 py-1 rounded-full text-xs font-medium flex items-center space-x-1',
            connectionStatus.bg,
            connectionStatus.color
          )}>
            <connectionStatus.icon className="w-3 h-3" />
            <span>{connectionStatus.text}</span>
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="space-y-2">
        <div className="flex justify-between items-center text-sm">
          <span className="text-gray-600">
            Assessment Progress
          </span>
          <div className="flex items-center space-x-3 text-gray-500">
            {estimatedTime && (
              <span className="flex items-center space-x-1">
                <span>⏱️</span>
                <span>{formatEstimatedTime(estimatedTime)} remaining</span>
              </span>
            )}
            <span className="font-medium">
              {formatProgress(progress)}
            </span>
          </div>
        </div>
        
        <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
          <motion.div
            className={classNames(
              'h-full rounded-full transition-all duration-500 ease-out',
              getProgressColor(),
              urgencyLevel === 'high' && 'animate-pulse'
            )}
            initial={{ width: 0 }}
            animate={{ width: `${progress * 100}%` }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          />
        </div>
      </div>

      {/* Phase Steps (Desktop) */}
      <div className="hidden md:block">
        <div className="flex items-center justify-between relative">
          {/* Progress Line */}
          <div className="absolute top-5 left-5 right-5 h-0.5 bg-gray-200 -z-10">
            <motion.div
              className={classNames('h-full', getProgressColor())}
              initial={{ width: 0 }}
              animate={{ width: `${progress * 100}%` }}
              transition={{ duration: 0.8, ease: "easeOut" }}
            />
          </div>

          {/* Phase Steps */}
          {Object.entries(phaseConfig).map(([phaseKey, config], index) => {
            const isCompleted = Object.keys(phaseConfig).indexOf(phase) > index;
            const isCurrent = phaseKey === phase;
            const totalPhases = Object.keys(phaseConfig).length;
            const phaseProgress = index / (totalPhases - 1);

            return (
              <motion.div
                key={phaseKey}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className="flex flex-col items-center space-y-2 relative"
              >
                {/* Step Circle */}
                <div className={classNames(
                  'w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-300',
                  isCompleted
                    ? getCompletedStyle(config.color)
                    : isCurrent
                      ? getCurrentStyle(config.color)
                      : 'border-gray-300 bg-gray-100 text-gray-400'
                )}>
                  <config.icon className="w-4 h-4" />
                </div>

                {/* Step Label */}
                <div className="text-center">
                  <div className={classNames(
                    'text-xs font-medium',
                    isCurrent ? 'text-gray-900' : 'text-gray-500'
                  )}>
                    {config.label}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Mobile Phase Indicator */}
      <div className="md:hidden flex items-center justify-center space-x-2">
        {Object.keys(phaseConfig).map((phaseKey, index) => {
          const isCompleted = Object.keys(phaseConfig).indexOf(phase) > index;
          const isCurrent = phaseKey === phase;

          return (
            <div
              key={phaseKey}
              className={classNames(
                'w-2 h-2 rounded-full transition-all duration-300',
                isCompleted
                  ? 'bg-blue-500'
                  : isCurrent
                    ? 'bg-gray-400'
                    : 'bg-gray-200'
              )}
            />
          );
        })}
      </div>

      {/* Urgency Alert (High Priority) */}
      {urgencyLevel === 'high' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-red-50 border border-red-200 rounded-lg p-3"
        >
          <div className="flex items-center space-x-2">
            <ExclamationTriangleIcon className="w-5 h-5 text-red-600" />
            <div className="flex-1">
              <p className="text-sm font-medium text-red-800">
                High Priority Assessment
              </p>
              <p className="text-xs text-red-700">
                Your responses indicate this may require immediate attention.
              </p>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
};

export default ProgressTracker;
