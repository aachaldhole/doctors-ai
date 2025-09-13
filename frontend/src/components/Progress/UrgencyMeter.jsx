import React from 'react';
import { motion } from 'framer-motion';
import classNames from 'classnames';
import {
  ExclamationTriangleIcon,
  ShieldCheckIcon,
  ExclamationCircleIcon,
  ClockIcon,
  XMarkIcon
} from '@heroicons/react/24/outline';

import { URGENCY_LEVELS } from '../../utils/constants';
import { formatRiskFactors } from '../../utils/formatters';

const UrgencyMeter = ({
  urgencyScore = 0,
  urgencyLevel = null,
  riskFactors = [],
  requiresAttention = false,
  showDetails = true,
  compact = false,
  onDismiss = null,
  dismissible = true
}) => {
  
  // Auto-determine urgency level if not provided
  const resolvedUrgencyLevel = urgencyLevel || (
    urgencyScore >= 7 ? URGENCY_LEVELS.HIGH :
    urgencyScore >= 4 ? URGENCY_LEVELS.MEDIUM :
    URGENCY_LEVELS.LOW
  );

  // Calculate percentage for visual display
  const urgencyPercentage = Math.min((urgencyScore / 10) * 100, 100);

  // Get meter color based on score
  const getMeterColor = () => {
    if (urgencyScore >= 7) return 'from-red-500 to-red-600';
    if (urgencyScore >= 4) return 'from-yellow-500 to-yellow-600';
    return 'from-green-500 to-green-600';
  };

  // Get background color based on urgency
  const getBackgroundColor = () => {
    if (urgencyScore >= 7) return 'bg-red-50 border-red-200';
    if (urgencyScore >= 4) return 'bg-yellow-50 border-yellow-200';
    return 'bg-green-50 border-green-200';
  };

  // Get text color based on urgency
  const getTextColor = () => {
    if (urgencyScore >= 7) return 'text-red-800';
    if (urgencyScore >= 4) return 'text-yellow-800';
    return 'text-green-800';
  };

  // Format risk factors for display
  const formattedRiskFactors = formatRiskFactors(riskFactors);

  if (compact) {
    return (
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className={classNames(
          'flex items-center space-x-3 px-4 py-2 border rounded-lg',
          getBackgroundColor()
        )}
      >
        {/* Urgency Icon */}
        <div className="flex-shrink-0">
          {urgencyScore >= 7 ? (
            <ExclamationTriangleIcon className="w-5 h-5 text-red-600" />
          ) : urgencyScore >= 4 ? (
            <ExclamationCircleIcon className="w-5 h-5 text-yellow-600" />
          ) : (
            <ShieldCheckIcon className="w-5 h-5 text-green-600" />
          )}
        </div>

        {/* Urgency Info */}
        <div className="flex-1">
          <div className={classNames('text-sm font-medium', getTextColor())}>
            {resolvedUrgencyLevel.message}
          </div>
        </div>

        {/* Score */}
        <div className={classNames('text-sm font-bold', getTextColor())}>
          {urgencyScore.toFixed(1)}/10
        </div>

        {/* Close Button for Compact Mode */}
        {dismissible && onDismiss && (
          <button
            onClick={onDismiss}
            className={classNames(
              'p-1 rounded-full hover:bg-opacity-20 transition-colors duration-200 flex-shrink-0',
              urgencyScore >= 7 
                ? 'hover:bg-red-600 text-red-600' 
                : urgencyScore >= 4 
                  ? 'hover:bg-yellow-600 text-yellow-600' 
                  : 'hover:bg-green-600 text-green-600'
            )}
            title="Dismiss urgency alert"
            aria-label="Close urgency assessment"
          >
            <XMarkIcon className="w-4 h-4" />
          </button>
        )}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      className={classNames(
        'border rounded-xl p-6 space-y-4',
        getBackgroundColor()
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className={classNames(
            'w-10 h-10 rounded-full flex items-center justify-center',
            resolvedUrgencyLevel.bgColor
          )}>
            <span className="text-xl">{resolvedUrgencyLevel.icon}</span>
          </div>
          
          <div>
            <h3 className={classNames('text-lg font-semibold', getTextColor())}>
              {resolvedUrgencyLevel.message}
            </h3>
            <p className={classNames('text-sm', getTextColor(), 'opacity-80')}>
              {resolvedUrgencyLevel.description}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          {/* Urgency Score */}
          <div className="text-right">
            <div className={classNames('text-2xl font-bold', getTextColor())}>
              {urgencyScore.toFixed(1)}
            </div>
            <div className="text-xs text-gray-500">/ 10</div>
          </div>
          
          {/* Close Button */}
          {dismissible && onDismiss && (
            <button
              onClick={onDismiss}
              className={classNames(
                'p-1 rounded-full hover:bg-opacity-20 transition-colors duration-200',
                urgencyScore >= 7 
                  ? 'hover:bg-red-600 text-red-600' 
                  : urgencyScore >= 4 
                    ? 'hover:bg-yellow-600 text-yellow-600' 
                    : 'hover:bg-green-600 text-green-600'
              )}
              title="Dismiss urgency alert"
              aria-label="Close urgency assessment"
            >
              <XMarkIcon className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Urgency Meter */}
      <div className="space-y-2">
        <div className="flex justify-between items-center text-sm">
          <span className={classNames('font-medium', getTextColor())}>
            Priority Level
          </span>
          <span className={classNames('text-xs', getTextColor(), 'opacity-80')}>
            {urgencyPercentage.toFixed(0)}%
          </span>
        </div>
        
        {/* Progress Bar */}
        <div className="w-full bg-gray-200 rounded-full h-4 overflow-hidden relative">
          {/* Background Gradient */}
          <div className="absolute inset-0 bg-gradient-to-r from-green-200 via-yellow-200 to-red-200" />
          
          {/* Progress Fill */}
          <motion.div
            className={classNames(
              'h-full bg-gradient-to-r rounded-full relative z-10',
              getMeterColor(),
              urgencyScore >= 7 && 'animate-pulse'
            )}
            initial={{ width: 0 }}
            animate={{ width: `${urgencyPercentage}%` }}
            transition={{ duration: 1, ease: "easeOut" }}
          />
          
          {/* Score markers */}
          <div className="absolute inset-0 flex justify-between items-center px-1">
            {[2, 4, 6, 8].map((marker) => (
              <div
                key={marker}
                className="w-0.5 h-full bg-white bg-opacity-50"
                style={{ left: `${(marker / 10) * 100}%` }}
              />
            ))}
          </div>
        </div>
        
        {/* Scale Labels */}
        <div className="flex justify-between text-xs text-gray-500">
          <span>Low</span>
          <span>Medium</span>
          <span>High</span>
          <span>Critical</span>
        </div>
      </div>

      {/* Risk Factors */}
      {showDetails && formattedRiskFactors.length > 0 && (
        <div className="space-y-3">
          <h4 className={classNames('text-sm font-medium', getTextColor())}>
            Assessment Factors:
          </h4>
          
          <div className="space-y-2">
            {formattedRiskFactors.slice(0, 3).map((factor, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
                className="flex items-center space-x-3 text-sm"
              >
                <div className={classNames(
                  'w-2 h-2 rounded-full flex-shrink-0',
                  factor.weight > 3 ? 'bg-red-500' :
                  factor.weight > 1 ? 'bg-yellow-500' : 'bg-green-500'
                )} />
                
                <span className={classNames('flex-1', getTextColor())}>
                  {factor.description}
                </span>
                
                <span className={classNames(
                  'text-xs px-2 py-1 rounded-full',
                  factor.weight > 3 ? 'bg-red-100 text-red-700' :
                  factor.weight > 1 ? 'bg-yellow-100 text-yellow-700' : 'bg-green-100 text-green-700'
                )}>
                  {factor.formattedWeight}
                </span>
              </motion.div>
            ))}
            
            {formattedRiskFactors.length > 3 && (
              <div className="text-xs text-gray-500 text-center pt-2">
                +{formattedRiskFactors.length - 3} more factors
              </div>
            )}
          </div>
        </div>
      )}

      {/* Action Required Alert */}
      {requiresAttention && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white bg-opacity-50 border border-current border-opacity-30 rounded-lg p-4"
        >
          <div className="flex items-start space-x-3">
            <ExclamationTriangleIcon className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            
            <div className="flex-1">
              <h5 className="text-sm font-medium text-red-800 mb-1">
                Immediate Attention Recommended
              </h5>
              <p className="text-xs text-red-700 leading-relaxed">
                Based on your responses, this assessment indicates a need for prompt 
                medical evaluation. The cardiologist will be notified immediately.
              </p>
            </div>
          </div>
        </motion.div>
      )}

      {/* Timeline Information */}
      <div className={classNames(
        'flex items-center space-x-2 text-xs',
        getTextColor(),
        'opacity-80'
      )}>
        <ClockIcon className="w-4 h-4" />
        <span>
          Assessment updated in real-time based on your responses
        </span>
      </div>
    </motion.div>
  );
};

// Simplified urgency indicator for headers/navigation
export const UrgencyIndicator = ({ urgencyScore = 0, size = 'sm' }) => {
  const getColor = () => {
    if (urgencyScore >= 7) return 'bg-red-500';
    if (urgencyScore >= 4) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  const getSizeClass = () => {
    switch (size) {
      case 'xs': return 'w-2 h-2';
      case 'sm': return 'w-3 h-3';
      case 'md': return 'w-4 h-4';
      case 'lg': return 'w-5 h-5';
      default: return 'w-3 h-3';
    }
  };

  return (
    <motion.div
      initial={{ scale: 0 }}
      animate={{ scale: 1 }}
      className={classNames(
        'rounded-full flex-shrink-0',
        getColor(),
        getSizeClass(),
        urgencyScore >= 7 && 'animate-pulse'
      )}
      title={`Urgency: ${urgencyScore.toFixed(1)}/10`}
    />
  );
};

export default UrgencyMeter;
