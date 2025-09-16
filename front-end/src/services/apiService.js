// API Service for communicating with the TNP SI backend
import settingsService from './settingsService';

const API_BASE_URL = 'http://localhost:5000';

class ApiService {
  constructor() {
    this.baseURL = API_BASE_URL;
  }

  // Generic fetch method with configuration-aware error handling
  async request(endpoint, options = {}) {
    const config = settingsService.getConfig();
    const errorHandling = config.errorHandling || {};
    
    const url = `${this.baseURL}${endpoint}`;
    const requestConfig = {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    };

    let attempts = 0;
    const maxAttempts = errorHandling.retry_attempts || 3;
    const retryDelay = errorHandling.retry_delay_ms || 1000;

    while (attempts < maxAttempts) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), errorHandling.timeout_ms || 300000);
        
        const response = await fetch(url, {
          ...requestConfig,
          signal: controller.signal
        });
        
        clearTimeout(timeout);
        
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        return data;
      } catch (error) {
        attempts++;
        
        if (attempts >= maxAttempts) {
          console.error(`API request failed after ${maxAttempts} attempts for ${endpoint}:`, error);
          throw error;
        }

        // Wait before retry
        await new Promise(resolve => setTimeout(resolve, retryDelay));
        console.warn(`API request failed, retrying (${attempts}/${maxAttempts}) for ${endpoint}:`, error.message);
      }
    }
  }

  // Health check - verify backend is running
  async healthCheck() {
    return this.request('/');
  }

  // Get complete datasets (applications and links)
  async getDatasets() {
    return this.request('/datasets');
  }

  // Get applications only
  async getApplications() {
    return this.request('/apps');
  }

  // Get links only
  async getLinks() {
    return this.request('/links');
  }

  // Predict next applications for an SI - Uses prediction configuration
  async predictApplications(siData, options = {}) {
    const config = settingsService.getPredictionConfig();
    
    const payload = {
      ...siData,
      top_k: options.topK || config.default_top_k || 5,
      max_top_k: options.maxTopK || config.max_top_k || 50,
      model_config: {
        ...config.gcn_model,
        ...options.modelConfig
      }
    };

    return this.request('/predict', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  // Detect anomalies in SI - Uses anomaly configuration
  async detectAnomalies(siData, options = {}) {
    const config = settingsService.getAnomalyConfig();
    
    const payload = {
      ...siData,
      contamination: options.contamination || config.isolation_forest_contamination || 0.1,
      removal_threshold: options.removalThreshold || config.removal_impact_threshold || 0.1,
      training_limit: options.trainingLimit || config.training_samples_limit || 50,
      training_samples_path: config.training_samples_path
    };

    return this.request('/anomaly', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  // Predict optimal links for SI - Uses link prediction configuration
  async predictLinks(siData, options = {}) {
    const config = settingsService.getLinkPredictionConfig();
    
    const payload = {
      ...siData,
      max_predictions: options.maxPredictions || config.default_max_predictions || 10,
      min_similarity: options.minSimilarity || config.default_min_similarity || 0.3,
      optimization_mode: options.optimizationMode || config.default_optimization_mode || 'balanced',
      node2vec_config: {
        ...config.node2vec,
        ...options.node2vecConfig
      }
    };

    return this.request('/links/predict', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  // Generate compliance report - Uses compliance configuration
  async generateComplianceReport(siData, options = {}) {
    const config = settingsService.getSectionConfig('compliance');
    
    const payload = {
      ...siData,
      regulations: options.regulations || config.default_regulations || ['RGPD', 'PSSI', 'RGAA'],
      use_api: options.useApi || config.use_api_default || false,
      api_config: {
        ...config.api_config,
        ...options.apiConfig
      },
      local_model_config: {
        ...config.local_model_config,
        ...options.localConfig
      }
    };

    // Special handling for compliance reports - they take a long time
    const url = `${this.baseURL}/compliance`;
    const requestConfig = {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    };

    try {
      const controller = new AbortController();
      // 15 minutes timeout for compliance reports
      const timeout = setTimeout(() => controller.abort(), 15 * 60 * 1000);
      
      console.log('🚀 Starting compliance report generation (up to 15 minutes)...');
      
      const response = await fetch(url, {
        ...requestConfig,
        signal: controller.signal
      });
      
      clearTimeout(timeout);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      console.log('✅ Compliance report generation completed');
      return data;
      
    } catch (error) {
      console.error('❌ Compliance report generation failed:', error);
      throw error;
    }
  }

  // Calculate interoperability score for SI - Uses interoperability configuration
  async calculateInteroperabilityScore(siData, options = {}) {
    const config = settingsService.getInteroperabilityConfig();
    
    const payload = {
      ...siData,
      weights: {
        ...config.weights,
        ...options.weights
      },
      default_scores: {
        ...config.default_scores,
        ...options.defaultScores
      },
      standard_values: {
        ...config.standard_values,
        ...options.standardValues
      }
    };

    return this.request('/interoperability/score', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }
}

// Export a singleton instance
export default new ApiService();