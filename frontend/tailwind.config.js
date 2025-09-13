/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        medical: {
          blue: '#2563eb',
          green: '#059669',
          orange: '#ea580c',
          red: '#dc2626',
          purple: '#9333ea',
        },
        urgency: {
          red: '#b91c1c',
          yellow: '#d97706',
          green: '#065f46',
        },
        ui: {
          primary: '#f8fafc',
          secondary: '#ffffff',
          text: {
            primary: '#1f2937',
            secondary: '#6b7280',
          }
        }
      },
      fontFamily: {
        'sans': ['Inter', 'ui-sans-serif', 'system-ui'],
        'medical': ['Inter', 'sans-serif'],
      },
      animation: {
        'typing': 'typing 1.4s ease-in-out infinite both',
        'urgent-pulse': 'urgentPulse 2s infinite',
        'voice-record': 'voiceRecord 1.5s ease-in-out infinite alternate',
        'fade-in': 'fadeIn 0.3s ease-in-out',
        'slide-up': 'slideUp 0.3s ease-out',
      },
      keyframes: {
        typing: {
          '0%, 80%, 100%': {
            transform: 'scale(0)',
            opacity: '0.5',
          },
          '40%': {
            transform: 'scale(1)',
            opacity: '1',
          },
        },
        urgentPulse: {
          '0%, 100%': {
            boxShadow: '0 0 0 0 rgba(185, 28, 28, 0.7)',
          },
          '70%': {
            boxShadow: '0 0 0 10px rgba(185, 28, 28, 0)',
          },
        },
        voiceRecord: {
          '0%': {
            transform: 'scale(1)',
            boxShadow: '0 0 0 0 rgba(59, 130, 246, 0.7)',
          },
          '100%': {
            transform: 'scale(1.05)',
            boxShadow: '0 0 0 15px rgba(59, 130, 246, 0)',
          },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { 
            opacity: '0',
            transform: 'translateY(20px)',
          },
          '100%': {
            opacity: '1',
            transform: 'translateY(0)',
          },
        },
      },
      spacing: {
        '18': '4.5rem',
        '88': '22rem',
        '128': '32rem',
      },
      borderRadius: {
        'xl': '1rem',
        '2xl': '1.5rem',
        '3xl': '2rem',
      },
      boxShadow: {
        'medical': '0 4px 6px -1px rgba(37, 99, 235, 0.1), 0 2px 4px -1px rgba(37, 99, 235, 0.06)',
        'urgent': '0 4px 6px -1px rgba(185, 28, 28, 0.1), 0 2px 4px -1px rgba(185, 28, 28, 0.06)',
        'soft': '0 2px 15px 0 rgba(0, 0, 0, 0.1)',
      },
      backdropBlur: {
        xs: '2px',
      },
    },
  },
  plugins: [],
}
