/**
 * Settings Service - Configuration management
 * Provides centralized access to application configurations
 */

const STORAGE_KEY = 'tnp_si_settings';

class SettingsService {
  constructor() {
    this.config = null;
    this.subscribers = new Set();
  }

  /**
   * Load configuration from localStorage
   * @returns {Object} Configuration object
   */
  loadConfig() {
    try {
      const savedConfig = localStorage.getItem(STORAGE_KEY);
      if (savedConfig) {
        this.config = JSON.parse(savedConfig);
      } else {
        this.config = this.getDefaultConfig();
      }
      return this.config;
    } catch (error) {
      console.error('Error loading configuration:', error);
      this.config = this.getDefaultConfig();
      return this.config;
    }
  }

  /**
   * Save configuration to localStorage
   * @param {Object} config - Configuration to save
   */
  saveConfig(config) {
    try {
      this.config = config;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
      this.notifySubscribers();
      return true;
    } catch (error) {
      console.error('Error saving configuration:', error);
      return false;
    }
  }

  /**
   * Get current configuration (loads if not cached)
   * @returns {Object} Current configuration
   */
  getConfig() {
    if (!this.config) {
      return this.loadConfig();
    }
    return this.config;
  }

  /**
   * Get configuration for a specific section
   * @param {string} section - Section name (e.g., 'prediction', 'compliance')
   * @returns {Object} Section configuration
   */
  getSectionConfig(section) {
    const config = this.getConfig();
    return config[section] || {};
  }

  /**
   * Update a specific section configuration
   * @param {string} section - Section name
   * @param {Object} sectionConfig - New section configuration
   */
  updateSectionConfig(section, sectionConfig) {
    const config = this.getConfig();
    config[section] = { ...config[section], ...sectionConfig };
    this.saveConfig(config);
  }

  /**
   * Subscribe to configuration changes
   * @param {Function} callback - Callback function to call on config change
   * @returns {Function} Unsubscribe function
   */
  subscribe(callback) {
    this.subscribers.add(callback);
    return () => {
      this.subscribers.delete(callback);
    };
  }

  /**
   * Notify all subscribers of configuration changes
   */
  notifySubscribers() {
    this.subscribers.forEach(callback => {
      try {
        callback(this.config);
      } catch (error) {
        console.error('Error in settings subscriber:', error);
      }
    });
  }

  /**
   * Reset configuration to defaults
   */
  resetToDefaults() {
    const defaultConfig = this.getDefaultConfig();
    this.saveConfig(defaultConfig);
    return defaultConfig;
  }

  /**
   * Export configuration as JSON string
   * @returns {string} JSON string of current configuration
   */
  exportConfig() {
    return JSON.stringify(this.getConfig(), null, 2);
  }

  /**
   * Import configuration from JSON string
   * @param {string} jsonString - JSON configuration string
   * @returns {boolean} Success status
   */
  importConfig(jsonString) {
    try {
      const importedConfig = JSON.parse(jsonString);
      const mergedConfig = this.mergeWithDefaults(importedConfig);
      this.saveConfig(mergedConfig);
      return true;
    } catch (error) {
      console.error('Error importing configuration:', error);
      return false;
    }
  }

  /**
   * Merge imported config with defaults to ensure all required fields exist
   * @param {Object} userConfig - User configuration
   * @returns {Object} Merged configuration
   */
  mergeWithDefaults(userConfig) {
    const defaultConfig = this.getDefaultConfig();
    return this.deepMerge(defaultConfig, userConfig);
  }

  /**
   * Deep merge two objects
   * @param {Object} target - Target object
   * @param {Object} source - Source object
   * @returns {Object} Merged object
   */
  deepMerge(target, source) {
    const result = { ...target };
    
    Object.keys(source).forEach(key => {
      if (typeof source[key] === 'object' && !Array.isArray(source[key]) && source[key] !== null) {
        result[key] = this.deepMerge(target[key] || {}, source[key]);
      } else {
        result[key] = source[key];
      }
    });
    
    return result;
  }

  /**
   * Get default configuration structure
   * @returns {Object} Default configuration
   */
  getDefaultConfig() {
    return {
      // Global Server Settings
      server: {
        cors_origins: ['http://localhost:3000'],
        logging_level: 'INFO',
        dataset_paths: {
          apps_path: 'clean_data/apps_with_domains.csv',
          links_path: 'clean_data/links.csv',
          apps_fallback: 'applications_cleaned.csv',
          links_fallback: 'links_cleaned_with_weights.csv'
        }
      },

      // Prediction API Configuration
      prediction: {
        default_top_k: 5,
        max_top_k: 50,
        gcn_model: {
          model_path: 'best_clean_gcn.pth',
          device: 'auto',
          hidden_dim: 256,
          feature_encoding_columns: [
            'technologie', 
            'protocoles_supportes', 
            'formats_donnees_supportes', 
            'environnement', 
            'type_application'
          ]
        }
      },

      // Anomaly Detection Configuration
      anomaly: {
        training_samples_path: 'clean_data/si_samples/all_samples_with_targets.json',
        training_samples_limit: 50,
        isolation_forest_contamination: 0.1,
        removal_impact_threshold: 0.1
      },

      // Link Prediction Configuration
      linkPrediction: {
        default_max_predictions: 10,
        max_predictions_limit: 50,
        default_min_similarity: 0.3,
        default_optimization_mode: 'balanced',
        node2vec: {
          embedding_dim: 64,
          walk_length: 30,
          num_walks: 200
        },
        optimization_thresholds: {
          quality: {
            min_similarity: 0.5,
            max_predictions: 5
          },
          quantity: {
            similarity_reduction: 0.1,
            predictions_increase: 5,
            max_predictions: 15
          }
        }
      },

      // Compliance Configuration
      compliance: {
        default_regulations: ['RGPD', 'PSSI', 'RGAA'],
        use_api_default: false,
        local_model_config: {
          docs_dir: 'reg',
          db_path: 'chroma_db',
          embedding_model: 'nomic-embed-text',
          chat_model: 'mistral:7b'
        },
        api_config: {
          provider: 'openai',
          chat_models: {
            openai: ['gpt-3.5-turbo', 'gpt-4', 'gpt-4-turbo', 'gpt-4o-mini'],
            anthropic: ['claude-3-haiku', 'claude-3-sonnet', 'claude-3-opus']
          },
          embedding_models: ['text-embedding-3-small', 'text-embedding-3-large', 'text-embedding-ada-002'],
          api_key: '',
          openai_api_key: '',
          base_url: ''
        }
      },

      // Interoperability Scoring Configuration
      interoperability: {
        weights: {
          alpha1: 0.35, alpha2: 0.40, alpha3: 0.25,
          beta1: 0.5, beta2: 0.5,
          gamma1: 0.6, gamma2: 0.4,
          delta1: 0.7, delta2: 0.3,
          w1: 0.30, w2: 0.30, w3: 0.25, w4: 0.15
        },
        default_scores: {
          governance_score: 3.0,
          semantic_score: 3.0,
          legal_score: 3.5
        },
        standard_values: {
          standard_formats: ['JSON', 'XML', 'CSV', 'REST', 'HTTP'],
          modern_architectures: ['SOA', 'MICROSERVICES', 'API', 'REST', 'CLOUD'],
          standard_protocols: ['HTTP', 'HTTPS', 'REST', 'SOAP', 'TCP', 'KAFKA']
        }
      },

      // Application Categories Configuration
      categories: {
        multi_categorical_columns: ['technologie', 'protocoles_supportes', 'formats_donnees_supportes'],
        single_categorical_columns: ['environnement', 'type_application'],
        separator: '|'
      },

      // Error Handling Configuration
      errorHandling: {
        timeout_ms: 300000, // 5 minutes
        retry_attempts: 3,
        retry_delay_ms: 1000
      }
    };
  }

  // Helper methods for specific configurations

  /**
   * Get API configuration for compliance endpoint
   * @returns {Object} API configuration
   */
  getComplianceApiConfig() {
    const compliance = this.getSectionConfig('compliance');
    return {
      use_api: compliance.use_api_default || false,
      api_config: compliance.api_config || {}
    };
  }

  /**
   * Get prediction configuration
   * @returns {Object} Prediction configuration
   */
  getPredictionConfig() {
    return this.getSectionConfig('prediction');
  }

  /**
   * Get anomaly detection configuration
   * @returns {Object} Anomaly configuration
   */
  getAnomalyConfig() {
    return this.getSectionConfig('anomaly');
  }

  /**
   * Get link prediction configuration
   * @returns {Object} Link prediction configuration
   */
  getLinkPredictionConfig() {
    return this.getSectionConfig('linkPrediction');
  }

  /**
   * Get interoperability scoring configuration
   * @returns {Object} Interoperability configuration
   */
  getInteroperabilityConfig() {
    return this.getSectionConfig('interoperability');
  }

  /**
   * Get error handling configuration
   * @returns {Object} Error handling configuration
   */
  getErrorHandlingConfig() {
    return this.getSectionConfig('errorHandling');
  }

  /**
   * Validate configuration integrity
   * @returns {Object} Validation result with errors if any
   */
  validateConfig() {
    const config = this.getConfig();
    const errors = [];
    const warnings = [];

    try {
      // Validate interoperability weights sum to 1
      const weights = config.interoperability?.weights || {};
      const finalWeightsSum = (weights.w1 || 0) + (weights.w2 || 0) + (weights.w3 || 0) + (weights.w4 || 0);
      if (Math.abs(finalWeightsSum - 1.0) > 0.01) {
        warnings.push(`Final dimension weights sum to ${finalWeightsSum.toFixed(3)}, should be 1.0`);
      }

      // Validate API keys if API mode is enabled
      if (config.compliance?.use_api_default && !config.compliance?.api_config?.api_key) {
        errors.push('API key is required when API mode is enabled');
      }

      // Validate numeric ranges
      if (config.prediction?.default_top_k > config.prediction?.max_top_k) {
        errors.push('Default top_k cannot be greater than max_top_k');
      }

      if (config.linkPrediction?.default_max_predictions > config.linkPrediction?.max_predictions_limit) {
        errors.push('Default max predictions cannot be greater than max predictions limit');
      }

    } catch (error) {
      errors.push(`Configuration validation error: ${error.message}`);
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }
}

// Create singleton instance
const settingsService = new SettingsService();

export default settingsService;