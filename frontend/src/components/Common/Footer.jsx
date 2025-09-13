import React from 'react';
import { 
  HeartIcon, 
  ShieldCheckIcon, 
  InformationCircleIcon,
  ExclamationTriangleIcon 
} from '@heroicons/react/24/outline';

const Footer = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-white border-t border-gray-200 mt-auto">
      {/* Main Footer Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          
          {/* About Section */}
          <div className="space-y-4">
            <div className="flex items-center space-x-2">
              <HeartIcon className="w-6 h-6 text-medical-red" />
              <h3 className="text-lg font-semibold text-gray-900">
                PulseAI
              </h3>
            </div>
            <p className="text-sm text-gray-600 leading-relaxed">
              An intelligent pre-consultation tool that helps cardiologists understand 
              your symptoms better before your appointment. Developed for more efficient 
              and thorough cardiac care.
            </p>
            <div className="flex items-center space-x-2 text-sm text-gray-500">
              <ShieldCheckIcon className="w-4 h-4" />
              <span>HIPAA Compliant • Secure • Private</span>
            </div>
          </div>

          {/* Important Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center">
              <InformationCircleIcon className="w-5 h-5 mr-2 text-medical-blue" />
              Important Information
            </h3>
            <div className="space-y-3 text-sm text-gray-600">
              <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                <p className="font-medium text-yellow-800 mb-1">
                  Not for Emergencies
                </p>
                <p className="text-yellow-700">
                  This tool is not intended for medical emergencies. 
                  If you're experiencing a medical emergency, call 911 immediately.
                </p>
              </div>
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="font-medium text-blue-800 mb-1">
                  Information Collection Only
                </p>
                <p className="text-blue-700">
                  This assistant collects information for your cardiologist. 
                  It does not provide medical advice, diagnosis, or treatment recommendations.
                </p>
              </div>
            </div>
          </div>

          {/* Emergency & Contact */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center">
              <ExclamationTriangleIcon className="w-5 h-5 mr-2 text-medical-red" />
              Emergency & Contact
            </h3>
            <div className="space-y-3">
              {/* Emergency */}
              <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                <p className="font-bold text-red-800 text-lg mb-1">
                  Medical Emergency?
                </p>
                <p className="text-red-700 font-medium mb-2">
                  Call 911 or go to your nearest emergency room
                </p>
                <div className="text-xs text-red-600">
                  Signs of cardiac emergency: severe chest pain, difficulty breathing, 
                  sudden dizziness, fainting
                </div>
              </div>

              {/* Contact Information */}
              <div className="space-y-2 text-sm text-gray-600">
                <div>
                  <span className="font-medium">Cardiology Office:</span>
                  <br />
                  <span>(555) 123-HEART</span>
                </div>
                <div>
                  <span className="font-medium">Technical Support:</span>
                  <br />
                  <span>support@ai-cardiology.com</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Medical Disclaimers */}
      <div className="bg-gray-50 border-t border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="space-y-4">
            
            {/* Primary Disclaimer */}
            <div className="bg-white p-4 rounded-lg border border-gray-200">
              <h4 className="font-semibold text-gray-900 mb-2">Medical Disclaimer</h4>
              <p className="text-xs text-gray-600 leading-relaxed">
                This AI assistant is designed to collect information for healthcare providers and 
                does not replace professional medical advice, diagnosis, or treatment. Always seek 
                the advice of your physician or other qualified health provider with any questions 
                you may have regarding a medical condition. Never disregard professional medical 
                advice or delay in seeking it because of something you have read or interacted with 
                through this application.
              </p>
            </div>

            {/* Privacy & Legal */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-2 sm:space-y-0 text-xs text-gray-500">
              <div className="flex items-center space-x-4">
                <span>© {currentYear} PulseAI</span>
                <span>•</span>
                <button className="hover:text-medical-blue transition-colors">
                  Privacy Policy
                </button>
                <span>•</span>
                <button className="hover:text-medical-blue transition-colors">
                  Terms of Use
                </button>
                <span>•</span>
                <button className="hover:text-medical-blue transition-colors">
                  HIPAA Notice
                </button>
              </div>
              <div className="text-xs text-gray-400">
                Powered by secure medical AI technology
              </div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
