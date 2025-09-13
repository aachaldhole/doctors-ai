import axios from 'axios';
import { API_ENDPOINTS } from '../utils/constants';

// Create axios instance with default configuration
const api = axios.create({
  baseURL: process.env.REACT_APP_BACKEND_URL || 'http://localhost:5000',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor
api.interceptors.request.use(
  (config) => {
    // Add auth token if available
    const token = localStorage.getItem('auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    
    // Add request timestamp
    config.metadata = { startTime: new Date() };
    
    console.log(`API Request: ${config.method?.toUpperCase()} ${config.url}`);
    return config;
  },
  (error) => {
    console.error('API Request Error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor
api.interceptors.response.use(
  (response) => {
    // Calculate request duration
    const duration = new Date() - response.config.metadata.startTime;
    console.log(`API Response: ${response.config.method?.toUpperCase()} ${response.config.url} (${duration}ms)`);
    
    return response;
  },
  (error) => {
    const duration = error.config?.metadata ? new Date() - error.config.metadata.startTime : 0;
    console.error(`API Error: ${error.config?.method?.toUpperCase()} ${error.config?.url} (${duration}ms)`, error);
    
    // Handle common error scenarios
    if (error.response?.status === 401) {
      // Handle unauthorized - redirect to login or refresh token
      localStorage.removeItem('auth_token');
      // Could trigger logout here
    }
    
    if (error.response?.status >= 500) {
      // Handle server errors
      console.error('Server error detected:', error.response.data);
    }
    
    return Promise.reject(error);
  }
);

// API service methods
class ApiService {
  // Health check
  async healthCheck() {
    try {
      const response = await api.get(API_ENDPOINTS.HEALTH);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Conversation methods
  async getConversation(sessionId) {
    try {
      const response = await api.get(`${API_ENDPOINTS.CONVERSATIONS}/${sessionId}`);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async createConversation(patientData) {
    try {
      const response = await api.post(API_ENDPOINTS.CONVERSATIONS, patientData);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async updateConversation(sessionId, data) {
    try {
      const response = await api.patch(`${API_ENDPOINTS.CONVERSATIONS}/${sessionId}`, data);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async getConversationHistory(sessionId) {
    try {
      const response = await api.get(`${API_ENDPOINTS.CONVERSATIONS}/${sessionId}/history`);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Symptom methods
  async getSymptomRules(symptomName) {
    try {
      const response = await api.get(`${API_ENDPOINTS.SYMPTOMS}/rules`, {
        params: { symptom: symptomName }
      });
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async searchSymptoms(query) {
    try {
      const response = await api.get(`${API_ENDPOINTS.SYMPTOMS}/search`, {
        params: { q: query }
      });
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async getCommonSymptoms() {
    try {
      const response = await api.get(`${API_ENDPOINTS.SYMPTOMS}/common`);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Analytics methods
  async getConversationAnalytics(sessionId) {
    try {
      const response = await api.get(`${API_ENDPOINTS.ANALYTICS}/conversation/${sessionId}`);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async getSystemAnalytics(timeRange = '24h') {
    try {
      const response = await api.get(`${API_ENDPOINTS.ANALYTICS}/system`, {
        params: { range: timeRange }
      });
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // File upload (for potential future use)
  async uploadFile(file, type = 'general') {
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('type', type);

      const response = await api.post('/api/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress: (progressEvent) => {
          const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          console.log(`Upload progress: ${progress}%`);
        },
      });

      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Feedback submission
  async submitFeedback(feedbackData) {
    try {
      const response = await api.post('/api/feedback', feedbackData);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Emergency contact
  async triggerEmergencyProtocol(sessionId, urgencyData) {
    try {
      const response = await api.post('/api/emergency', {
        sessionId,
        ...urgencyData,
        timestamp: new Date().toISOString()
      });
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Error handling
  handleError(error) {
    if (error.response) {
      // Server responded with error status
      const { status, data } = error.response;
      
      switch (status) {
        case 400:
          return new Error(data.message || 'Invalid request data');
        case 401:
          return new Error('Authentication required');
        case 403:
          return new Error('Access denied');
        case 404:
          return new Error('Resource not found');
        case 422:
          return new Error(data.message || 'Validation error');
        case 429:
          return new Error('Too many requests. Please try again later.');
        case 500:
          return new Error('Internal server error. Please try again.');
        case 503:
          return new Error('Service temporarily unavailable');
        default:
          return new Error(data.message || `HTTP Error ${status}`);
      }
    } else if (error.request) {
      // Network error
      return new Error('Network error. Please check your connection and try again.');
    } else {
      // Other error
      return new Error(error.message || 'An unexpected error occurred');
    }
  }

  // Utility methods
  async ping() {
    try {
      const start = Date.now();
      await this.healthCheck();
      const latency = Date.now() - start;
      return { latency, status: 'ok' };
    } catch (error) {
      return { latency: null, status: 'error', error: error.message };
    }
  }

  // Cancel all pending requests
  cancelAllRequests() {
    // This would require tracking request tokens
    console.log('Cancelling all pending API requests');
  }
}

// Create singleton instance
const apiService = new ApiService();

// Export both the service and the axios instance
export default apiService;
export { api };
