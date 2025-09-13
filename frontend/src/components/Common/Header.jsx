import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  HeartIcon,
  InformationCircleIcon,
  PhoneIcon,
  Bars3Icon,
  XMarkIcon,
  ExclamationTriangleIcon
} from '@heroicons/react/24/outline';
import { HeartIcon as HeartIconSolid } from '@heroicons/react/24/solid';

const Header = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const toggleMobileMenu = () => {
    setIsMobileMenuOpen(!isMobileMenuOpen);
  };

  return (
    <>
      <header className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo and Brand */}
            <div className="flex items-center">
              <Link to="/" className="flex items-center space-x-3 group">
                <div className="relative">
                  <HeartIcon className="w-8 h-8 text-medical-red group-hover:hidden" />
                  <HeartIconSolid className="w-8 h-8 text-medical-red hidden group-hover:block" />
                  <div className="absolute -top-1 -right-1 w-3 h-3 bg-medical-blue rounded-full flex items-center justify-center">
                    <div className="w-1.5 h-1.5 bg-white rounded-full"></div>
                  </div>
                </div>
                <div>
                  <h1 className="text-xl font-bold text-gray-900">
                    PulseAI
                  </h1>
                  <p className="text-xs text-gray-500 hidden sm:block">
                    Pre-consultation symptom assessment
                  </p>
                </div>
              </Link>
            </div>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center space-x-6">
              {/* Emergency Notice */}
              <div className="flex items-center space-x-2 bg-red-50 px-3 py-1 rounded-full">
                <ExclamationTriangleIcon className="w-4 h-4 text-red-600" />
                <span className="text-xs font-medium text-red-800">
                  Emergency? Call 911
                </span>
              </div>

              {/* Navigation Links */}
              <nav className="flex items-center space-x-4">
                <button
                  className="flex items-center space-x-1 text-gray-600 hover:text-medical-blue transition-colors px-3 py-2 rounded-lg hover:bg-blue-50"
                  onClick={() => {/* Open info modal */}}
                >
                  <InformationCircleIcon className="w-5 h-5" />
                  <span className="text-sm font-medium">How it works</span>
                </button>
                
                <button
                  className="flex items-center space-x-1 text-gray-600 hover:text-medical-blue transition-colors px-3 py-2 rounded-lg hover:bg-blue-50"
                  onClick={() => {/* Open contact modal */}}
                >
                  <PhoneIcon className="w-5 h-5" />
                  <span className="text-sm font-medium">Contact</span>
                </button>
              </nav>
            </div>

            {/* Mobile menu button */}
            <div className="md:hidden">
              <button
                onClick={toggleMobileMenu}
                className="p-2 rounded-md text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors"
                aria-label="Toggle mobile menu"
              >
                {isMobileMenuOpen ? (
                  <XMarkIcon className="w-6 h-6" />
                ) : (
                  <Bars3Icon className="w-6 h-6" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation Menu */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-gray-200 bg-white">
            <div className="px-4 py-3 space-y-3">
              {/* Emergency Notice - Mobile */}
              <div className="flex items-center justify-center space-x-2 bg-red-50 px-4 py-3 rounded-lg">
                <ExclamationTriangleIcon className="w-5 h-5 text-red-600" />
                <span className="text-sm font-medium text-red-800">
                  Medical Emergency? Call 911 Immediately
                </span>
              </div>

              {/* Mobile Navigation Links */}
              <div className="space-y-2">
                <button
                  className="w-full flex items-center space-x-2 text-gray-600 hover:text-medical-blue transition-colors px-3 py-3 rounded-lg hover:bg-blue-50"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    /* Open info modal */
                  }}
                >
                  <InformationCircleIcon className="w-5 h-5" />
                  <span className="font-medium">How this assessment works</span>
                </button>
                
                <button
                  className="w-full flex items-center space-x-2 text-gray-600 hover:text-medical-blue transition-colors px-3 py-3 rounded-lg hover:bg-blue-50"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    /* Open contact modal */
                  }}
                >
                  <PhoneIcon className="w-5 h-5" />
                  <span className="font-medium">Contact cardiologist</span>
                </button>
              </div>

              {/* Disclaimer */}
              <div className="pt-3 border-t border-gray-200">
                <p className="text-xs text-gray-500 text-center">
                  This tool is for information gathering only and does not replace professional medical advice.
                </p>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Mobile menu backdrop */}
      {isMobileMenuOpen && (
        <div 
          className="md:hidden fixed inset-0 bg-black bg-opacity-25 z-40"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}
    </>
  );
};

export default Header;
