import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import classNames from 'classnames';
import {
  ClockIcon,
  ExclamationTriangleIcon,
  ChevronUpIcon,
  ChevronDownIcon
} from '@heroicons/react/24/outline';

import { formatSymptom, getSeverityColor, formatRelativeTime } from '../../utils/formatters';
import { SEVERITY_SCALE } from '../../utils/constants';

const SymptomTimeline = ({
  symptoms = [],
  onSymptomUpdate = null,
  isCompact = false,
  showSeverityScale = true,
  maxVisibleSymptoms = 3
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [selectedSymptom, setSelectedSymptom] = useState(null);

  // Format and sort symptoms
  const formattedSymptoms = symptoms
    .map(formatSymptom)
    .sort((a, b) => {
      // Sort by severity (high to low), then by onset time
      if (a.severity !== b.severity) {
        return (b.severity || 0) - (a.severity || 0);
      }
      if (a.onset && b.onset) {
        return new Date(b.onset) - new Date(a.onset);
      }
      return 0;
    });

  // Determine which symptoms to show
  const visibleSymptoms = isCompact && !isExpanded 
    ? formattedSymptoms.slice(0, maxVisibleSymptoms)
    : formattedSymptoms;

  const hasMoreSymptoms = formattedSymptoms.length > maxVisibleSymptoms;

  // Timeline animation variants
  const timelineVariants = {
    initial: { opacity: 0, y: 20 },
    animate: { 
      opacity: 1, 
      y: 0,
      transition: {
        duration: 0.5,
        staggerChildren: 0.1
      }
    },
    exit: { opacity: 0, y: -20 }
  };

  const itemVariants = {
    initial: { opacity: 0, x: -20 },
    animate: { 
      opacity: 1, 
      x: 0,
      transition: { duration: 0.3 }
    }
  };

  if (formattedSymptoms.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <ClockIcon className="w-12 h-12 mx-auto mb-3 text-gray-300" />
        <p className="text-sm">No symptoms recorded yet</p>
      </div>
    );
  }

  return (
    <motion.div
      variants={timelineVariants}
      initial="initial"
      animate="animate"
      className="space-y-4"
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900 flex items-center">
          <ClockIcon className="w-5 h-5 mr-2 text-medical-blue" />
          Symptom Timeline
        </h3>
        
        {/* Compact mode toggle */}
        {isCompact && hasMoreSymptoms && (
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="flex items-center space-x-1 text-sm text-medical-blue hover:text-blue-700 transition-colors"
          >
            <span>
              {isExpanded ? 'Show less' : `Show all (${formattedSymptoms.length})`}
            </span>
            {isExpanded ? (
              <ChevronUpIcon className="w-4 h-4" />
            ) : (
              <ChevronDownIcon className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      {/* Timeline */}
      <div className="relative">
        {/* Timeline line */}
        <div className="absolute left-8 top-0 bottom-0 w-0.5 bg-gray-200" />

        {/* Symptoms */}
        <div className="space-y-6">
          <AnimatePresence>
            {visibleSymptoms.map((symptom, index) => (
              <SymptomTimelineItem
                key={symptom.id || index}
                symptom={symptom}
                index={index}
                isSelected={selectedSymptom === symptom.id}
                onSelect={() => setSelectedSymptom(
                  selectedSymptom === symptom.id ? null : symptom.id
                )}
                onUpdate={onSymptomUpdate}
                showSeverityScale={showSeverityScale}
                variants={itemVariants}
              />
            ))}
          </AnimatePresence>
        </div>
      </div>

      {/* Summary for compact mode */}
      {isCompact && !isExpanded && hasMoreSymptoms && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="bg-gray-50 rounded-lg p-4 text-center"
        >
          <p className="text-sm text-gray-600">
            {formattedSymptoms.length - maxVisibleSymptoms} more symptoms recorded
          </p>
          <button
            onClick={() => setIsExpanded(true)}
            className="text-sm text-medical-blue hover:text-blue-700 font-medium mt-1"
          >
            View complete timeline
          </button>
        </motion.div>
      )}
    </motion.div>
  );
};

// Individual timeline item component
const SymptomTimelineItem = ({
  symptom,
  index,
  isSelected,
  onSelect,
  onUpdate,
  showSeverityScale,
  variants
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [newSeverity, setNewSeverity] = useState(symptom.severity || 0);

  // Handle severity update
  const handleSeverityUpdate = () => {
    if (onUpdate && newSeverity !== symptom.severity) {
      onUpdate(symptom.id, { severity: newSeverity });
    }
    setIsEditing(false);
  };

  // Get urgency indicator
  const isUrgent = symptom.severity >= SEVERITY_SCALE.SEVERE_THRESHOLD;

  return (
    <motion.div
      variants={variants}
      className="relative flex items-start space-x-4 group"
    >
      {/* Timeline dot */}
      <div className="relative z-10">
        <div className={classNames(
          'w-4 h-4 rounded-full border-2 border-white shadow-sm',
          getSeverityColor(symptom.severity),
          isUrgent && 'animate-pulse'
        )} />
        
        {/* Urgency indicator */}
        {isUrgent && (
          <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full flex items-center justify-center">
            <ExclamationTriangleIcon className="w-2 h-2 text-white" />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <motion.div
          className={classNames(
            'bg-white rounded-lg border-2 p-4 shadow-sm transition-all duration-200 cursor-pointer',
            isSelected 
              ? 'border-medical-blue shadow-md' 
              : 'border-gray-200 hover:border-gray-300 hover:shadow-md'
          )}
          onClick={onSelect}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          {/* Header */}
          <div className="flex items-start justify-between mb-2">
            <div className="flex-1">
              <h4 className="text-base font-medium text-gray-900 capitalize">
                {symptom.name}
              </h4>
              
              {symptom.formattedOnset && (
                <p className="text-xs text-gray-500 mt-1 flex items-center">
                  <ClockIcon className="w-3 h-3 mr-1" />
                  Started {symptom.formattedOnset}
                </p>
              )}
            </div>

            {/* Severity badge */}
            <div className={classNames(
              'px-2 py-1 rounded-full text-xs font-medium',
              symptom.severity >= SEVERITY_SCALE.SEVERE_THRESHOLD 
                ? 'bg-red-100 text-red-800'
                : symptom.severity >= SEVERITY_SCALE.MODERATE_THRESHOLD
                  ? 'bg-yellow-100 text-yellow-800'
                  : 'bg-green-100 text-green-800'
            )}>
              {symptom.severity || 0}/10
            </div>
          </div>

          {/* Description */}
          {symptom.description && (
            <p className="text-sm text-gray-600 mb-3">
              {symptom.description}
            </p>
          )}

          {/* Details row */}
          <div className="flex items-center justify-between text-xs text-gray-500">
            <div className="flex items-center space-x-4">
              {symptom.duration && (
                <span>Duration: {symptom.duration}</span>
              )}
              
              {symptom.triggers && symptom.triggers.length > 0 && (
                <span>Triggers: {symptom.triggers.join(', ')}</span>
              )}
            </div>

            <span className="text-gray-400">
              #{index + 1}
            </span>
          </div>

          {/* Expanded details */}
          <AnimatePresence>
            {isSelected && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.3 }}
                className="mt-4 pt-4 border-t border-gray-100 space-y-4"
              >
                {/* Severity description */}
                <div className="bg-gray-50 rounded-lg p-3">
                  <p className="text-sm font-medium text-gray-700 mb-1">
                    Severity Assessment:
                  </p>
                  <p className="text-sm text-gray-600">
                    {symptom.severityDescription}
                  </p>
                </div>

                {/* Severity scale (interactive if editing enabled) */}
                {showSeverityScale && onUpdate && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-gray-700">
                        Update severity rating:
                      </p>
                      {isEditing && (
                        <div className="space-x-2">
                          <button
                            onClick={handleSeverityUpdate}
                            className="text-xs bg-medical-blue text-white px-2 py-1 rounded"
                          >
                            Save
                          </button>
                          <button
                            onClick={() => {
                              setIsEditing(false);
                              setNewSeverity(symptom.severity || 0);
                            }}
                            className="text-xs bg-gray-200 text-gray-700 px-2 py-1 rounded"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>

                    <SeverityScale
                      currentSeverity={isEditing ? newSeverity : symptom.severity}
                      onSeverityChange={setNewSeverity}
                      disabled={!isEditing}
                      onEditToggle={() => setIsEditing(!isEditing)}
                    />
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </motion.div>
  );
};

// Severity scale component
const SeverityScale = ({
  currentSeverity = 0,
  onSeverityChange,
  disabled = false,
  onEditToggle
}) => {
  return (
    <div className="space-y-2">
      <div className="flex items-center space-x-1">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(num => (
          <button
            key={num}
            onClick={() => !disabled && onSeverityChange(num)}
            disabled={disabled}
            className={classNames(
              'w-6 h-6 rounded-full text-xs font-bold transition-all',
              num <= currentSeverity
                ? num <= 3 ? 'bg-green-500 text-white'
                  : num <= 6 ? 'bg-yellow-500 text-white'
                  : 'bg-red-500 text-white'
                : 'bg-gray-200 text-gray-600 hover:bg-gray-300',
              disabled ? 'cursor-default' : 'cursor-pointer',
              !disabled && 'hover:scale-110'
            )}
          >
            {num}
          </button>
        ))}
        
        {disabled && onEditToggle && (
          <button
            onClick={onEditToggle}
            className="ml-2 text-xs text-medical-blue hover:text-blue-700"
          >
            Edit
          </button>
        )}
      </div>
      
      <p className="text-xs text-gray-500">
        {currentSeverity <= 3 && "Mild discomfort"}
        {currentSeverity > 3 && currentSeverity <= 6 && "Moderate concern"}
        {currentSeverity > 6 && currentSeverity <= 8 && "Significant distress"}
        {currentSeverity > 8 && "Severe - requires immediate attention"}
      </p>
    </div>
  );
};

export default SymptomTimeline;
