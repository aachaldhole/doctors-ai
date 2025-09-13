import React, { useState } from 'react';
import { motion } from 'framer-motion';
import classNames from 'classnames';
import { ExclamationTriangleIcon, InformationCircleIcon } from '@heroicons/react/24/outline';

import { SEVERITY_SCALE } from '../../utils/constants';
import { getSeverityDescription, getSeverityColor } from '../../utils/formatters';

const SeverityScale = ({
  currentSeverity = 0,
  onSeverityChange,
  symptomName = 'this symptom',
  disabled = false,
  showDescription = true,
  showLabels = true,
  size = 'md',
  orientation = 'horizontal',
  className = ''
}) => {
  const [hoveredSeverity, setHoveredSeverity] = useState(null);
  const [showInfo, setShowInfo] = useState(false);

  // Handle severity selection
  const handleSeverityClick = (severity) => {
    if (disabled) return;
    
    onSeverityChange?.(severity);
  };

  // Get button size based on size prop
  const getButtonSize = () => {
    switch (size) {
      case 'sm': return 'w-6 h-6 text-xs';
      case 'md': return 'w-8 h-8 text-sm';
      case 'lg': return 'w-10 h-10 text-base';
      default: return 'w-8 h-8 text-sm';
    }
  };

  // Get container classes based on orientation
  const getContainerClasses = () => {
    const baseClasses = "flex items-center";
    
    if (orientation === 'vertical') {
      return `${baseClasses} flex-col space-y-2`;
    } else {
      return `${baseClasses} space-x-2`;
    }
  };

  // Get severity for display (current or hovered)
  const displaySeverity = hoveredSeverity || currentSeverity;
  const severityDescription = getSeverityDescription(displaySeverity);

  // Animation variants for buttons
  const buttonVariants = {
    initial: { scale: 1 },
    hover: { 
      scale: 1.1,
      transition: { duration: 0.2 }
    },
    tap: { 
      scale: 0.95,
      transition: { duration: 0.1 }
    }
  };

  return (
    <div className={classNames('space-y-4', className)}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <h4 className="font-medium text-gray-900">
            Rate severity of {symptomName} (1-10):
          </h4>
          
          {/* Info button */}
          <button
            onClick={() => setShowInfo(!showInfo)}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <InformationCircleIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Current severity display */}
        {currentSeverity > 0 && (
          <div className="flex items-center space-x-2">
            <span className="text-sm text-gray-600">Current:</span>
            <div className={classNames(
              'px-2 py-1 rounded-full text-xs font-medium',
              currentSeverity >= SEVERITY_SCALE.SEVERE_THRESHOLD 
                ? 'bg-red-100 text-red-800'
                : currentSeverity >= SEVERITY_SCALE.MODERATE_THRESHOLD
                  ? 'bg-yellow-100 text-yellow-800'
                  : 'bg-green-100 text-green-800'
            )}>
              {currentSeverity}/10
            </div>
          </div>
        )}
      </div>

      {/* Info panel */}
      {showInfo && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="bg-blue-50 border border-blue-200 rounded-lg p-4"
        >
          <h5 className="text-sm font-medium text-blue-800 mb-2">
            How to rate severity:
          </h5>
          <div className="space-y-2 text-xs text-blue-700">
            <div className="flex items-center space-x-2">
              <div className="w-4 h-4 bg-green-500 rounded"></div>
              <span><strong>1-3:</strong> Mild discomfort, doesn't interfere with daily activities</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-4 h-4 bg-yellow-500 rounded"></div>
              <span><strong>4-6:</strong> Moderate symptoms, some impact on daily life</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-4 h-4 bg-red-500 rounded"></div>
              <span><strong>7-10:</strong> Severe symptoms, significant impact or emergency</span>
            </div>
          </div>
        </motion.div>
      )}

      {/* Severity scale buttons */}
      <div className="bg-gray-50 rounded-lg p-4">
        <div className={getContainerClasses()}>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(severity => {
            const isSelected = severity <= currentSeverity;
            const isHovered = hoveredSeverity && severity <= hoveredSeverity;
            const buttonColor = severity <= SEVERITY_SCALE.MILD_THRESHOLD 
              ? 'green' 
              : severity <= SEVERITY_SCALE.MODERATE_THRESHOLD 
                ? 'yellow' 
                : 'red';

            return (
              <motion.button
                key={severity}
                variants={buttonVariants}
                initial="initial"
                whileHover={!disabled ? "hover" : "initial"}
                whileTap={!disabled ? "tap" : "initial"}
                onClick={() => handleSeverityClick(severity)}
                onMouseEnter={() => !disabled && setHoveredSeverity(severity)}
                onMouseLeave={() => !disabled && setHoveredSeverity(null)}
                disabled={disabled}
                className={classNames(
                  'rounded-full font-bold transition-all duration-200 border-2',
                  getButtonSize(),
                  isSelected || isHovered
                    ? buttonColor === 'green' 
                      ? 'bg-green-500 text-white border-green-600'
                      : buttonColor === 'yellow'
                        ? 'bg-yellow-500 text-white border-yellow-600'
                        : 'bg-red-500 text-white border-red-600'
                    : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400',
                  disabled 
                    ? 'cursor-not-allowed opacity-50' 
                    : 'cursor-pointer hover:shadow-md',
                  severity === currentSeverity && 'ring-2 ring-offset-2 ring-blue-500'
                )}
                title={`Rate severity as ${severity} out of 10`}
              >
                {severity}
              </motion.button>
            );
          })}
        </div>

        {/* Scale labels */}
        {showLabels && (
          <div className="flex justify-between mt-3 text-xs text-gray-500">
            <span>Mild</span>
            <span>Moderate</span>
            <span>Severe</span>
            <span>Emergency</span>
          </div>
        )}
      </div>

      {/* Severity description */}
      {showDescription && displaySeverity > 0 && (
        <motion.div
          key={displaySeverity}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className={classNames(
            'p-3 rounded-lg border-l-4 flex items-center space-x-3',
            displaySeverity >= SEVERITY_SCALE.SEVERE_THRESHOLD 
              ? 'bg-red-50 border-red-500'
              : displaySeverity >= SEVERITY_SCALE.MODERATE_THRESHOLD
                ? 'bg-yellow-50 border-yellow-500'
                : 'bg-green-50 border-green-500'
          )}
        >
          {displaySeverity >= SEVERITY_SCALE.SEVERE_THRESHOLD && (
            <ExclamationTriangleIcon className="w-5 h-5 text-red-600 flex-shrink-0" />
          )}
          
          <div className="flex-1">
            <p className={classNames(
              'text-sm font-medium',
              displaySeverity >= SEVERITY_SCALE.SEVERE_THRESHOLD 
                ? 'text-red-800'
                : displaySeverity >= SEVERITY_SCALE.MODERATE_THRESHOLD
                  ? 'text-yellow-800'
                  : 'text-green-800'
            )}>
              Level {displaySeverity}: {severityDescription}
            </p>
            
            {displaySeverity >= SEVERITY_SCALE.SEVERE_THRESHOLD && (
              <p className="text-xs text-red-700 mt-1">
                This level may require immediate medical attention.
              </p>
            )}
          </div>
        </motion.div>
      )}

      {/* Usage tips */}
      {!disabled && currentSeverity === 0 && (
        <div className="text-xs text-gray-500 bg-gray-50 rounded-lg p-3">
          <p className="font-medium mb-1">💡 Tips for rating severity:</p>
          <ul className="space-y-1">
            <li>• Consider how much the symptom affects your daily activities</li>
            <li>• Think about whether the symptom is getting worse or better</li>
            <li>• Rate based on the worst the symptom has been recently</li>
          </ul>
        </div>
      )}
    </div>
  );
};

// Compact severity scale for inline use
export const CompactSeverityScale = ({
  currentSeverity = 0,
  onSeverityChange,
  disabled = false,
  showValue = true
}) => {
  return (
    <div className="flex items-center space-x-2">
      <span className="text-sm text-gray-600 whitespace-nowrap">Severity:</span>
      
      <div className="flex items-center space-x-1">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(severity => (
          <button
            key={severity}
            onClick={() => !disabled && onSeverityChange?.(severity)}
            disabled={disabled}
            className={classNames(
              'w-4 h-4 rounded-full transition-all duration-200',
              severity <= currentSeverity
                ? severity <= 3 ? 'bg-green-500'
                  : severity <= 6 ? 'bg-yellow-500'
                  : 'bg-red-500'
                : 'bg-gray-200 hover:bg-gray-300',
              disabled ? 'cursor-not-allowed' : 'cursor-pointer'
            )}
          />
        ))}
      </div>
      
      {showValue && currentSeverity > 0 && (
        <span className="text-sm font-medium text-gray-700">
          {currentSeverity}/10
        </span>
      )}
    </div>
  );
};

// Visual severity indicator (read-only)
export const SeverityIndicator = ({ severity = 0, size = 'md', showLabel = false }) => {
  const getSizeClass = () => {
    switch (size) {
      case 'sm': return 'w-3 h-3';
      case 'md': return 'w-4 h-4';
      case 'lg': return 'w-6 h-6';
      default: return 'w-4 h-4';
    }
  };

  const getColor = () => {
    if (severity <= 3) return 'bg-green-500';
    if (severity <= 6) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  return (
    <div className="flex items-center space-x-2">
      <div className={classNames(
        'rounded-full flex-shrink-0',
        getSizeClass(),
        getColor()
      )} />
      
      {showLabel && (
        <span className="text-sm text-gray-600">
          {severity}/10 - {getSeverityDescription(severity)}
        </span>
      )}
    </div>
  );
};

export default SeverityScale;
