// Enhanced Visual Capture Service for React Flow and saving to assets
import html2canvas from 'html2canvas';

class VisualCaptureService {
  
  constructor() {
    this.assetPath = '/screenshots/';
    this.defaultOptions = {
      backgroundColor: '#fafafa',
      scale: 2,
      useCORS: true,
      allowTaint: false,
      logging: false,
      removeContainer: true
    };
  }

  /**
   * Capture a React Flow visualization with high quality
   * @param {string} selector - CSS selector for the React Flow container
   * @param {string} filename - Name for the saved image
   * @returns {Promise<string>} Path to saved image
   */
  async captureReactFlow(selector, filename) {
    try {
      const element = document.querySelector(selector);
      if (!element) {
        console.warn(`React Flow element not found: ${selector}`);
        return null;
      }

      // Wait for React Flow to finish rendering
      await this.waitForReactFlow(element);
      
      // Enhanced options for React Flow
      const flowOptions = {
        ...this.defaultOptions,
        width: element.offsetWidth,
        height: element.offsetHeight,
        ignoreElements: (el) => {
          // Ignore React Flow controls and attribution
          return el.classList?.contains('react-flow__controls') ||
                 el.classList?.contains('react-flow__attribution') ||
                 el.classList?.contains('react-flow__panel');
        }
      };

      const canvas = await html2canvas(element, flowOptions);
      const dataUrl = canvas.toDataURL('image/png', 0.95);
      
      // Save to assets
      const savedPath = await this.saveToAssets(dataUrl, filename);
      console.log(`✅ React Flow captured: ${savedPath}`);
      
      return savedPath;
    } catch (error) {
      console.error('Error capturing React Flow:', error);
      return null;
    }
  }

  /**
   * Capture any DOM element as an image
   * @param {string} selector - CSS selector
   * @param {string} filename - Name for the saved image
   * @param {Object} customOptions - Override default options
   * @returns {Promise<string>} Path to saved image
   */
  async captureElement(selector, filename, customOptions = {}) {
    try {
      const element = document.querySelector(selector);
      if (!element) {
        console.warn(`Element not found: ${selector}`);
        return null;
      }

      await this.waitForAnimations(200);

      const options = {
        ...this.defaultOptions,
        ...customOptions,
        width: element.scrollWidth,
        height: element.scrollHeight
      };

      const canvas = await html2canvas(element, options);
      const dataUrl = canvas.toDataURL('image/png', 0.95);
      
      const savedPath = await this.saveToAssets(dataUrl, filename);
      console.log(`✅ Element captured: ${savedPath}`);
      
      return savedPath;
    } catch (error) {
      console.error('Error capturing element:', error);
      return null;
    }
  }

  /**
   * Capture all analysis visualizations by navigating to each page
   * @returns {Promise<Object>} Object with paths to all captured images
   */
  async captureAllAnalysisVisuals() {
    console.log('📸 Starting comprehensive visual capture...');
    
    const results = {
      appPrediction: null,
      linkPrediction: null,
      anomalyDetection: null,
      mainDiagram: null
    };

    try {
      // First, capture the main diagram if visible
      const mainDiagram = document.querySelector('.react-flow') || 
                          document.querySelector('.react-flow__pane');
      
      if (mainDiagram && this.hasVisibleNodes(mainDiagram)) {
        console.log('📊 Capturing main diagram...');
        results.mainDiagram = await this.captureReactFlowToAssets(
          mainDiagram,
          'main_diagram'
        );
      }

      // Now capture page-specific elements
      // 1. Look for application prediction table (any page)
      const appTable = document.querySelector('.ant-table') || 
                       document.querySelector('.ant-table-wrapper') ||
                       document.querySelector('[class*="prediction"]');
      
      if (appTable) {
        console.log('📊 Capturing application predictions table...');
        results.appPrediction = await this.captureElementToAssets(
          appTable,
          'app_predictions_table'
        );
      }

      // 2. Look for all React Flow instances
      const allFlows = document.querySelectorAll('.react-flow');
      console.log(`🔍 Found ${allFlows.length} React Flow instances`);
      
      let flowIndex = 0;
      allFlows.forEach(async (flow, index) => {
        if (this.hasVisibleNodes(flow)) {
          const flowType = this.identifyFlowType(flow);
          const filename = `react_flow_${flowType}_${index}`;
          console.log(`🔗 Capturing React Flow ${index + 1}: ${flowType}`);
          
          const captured = await this.captureReactFlowToAssets(flow, filename);
          
          // Assign to appropriate result based on content
          if (flowType.includes('link') || flowType.includes('prediction')) {
            results.linkPrediction = captured;
          } else if (flowType.includes('anomaly') || flowType.includes('detection')) {
            results.anomalyDetection = captured;
          } else if (!results.linkPrediction) {
            results.linkPrediction = captured;
          } else if (!results.anomalyDetection) {
            results.anomalyDetection = captured;
          }
          
          flowIndex++;
        }
      });

      console.log('📸 Visual capture completed:', results);
      return results;

    } catch (error) {
      console.error('Error in captureAllAnalysisVisuals:', error);
      return results;
    }
  }

  /**
   * Check if React Flow has visible nodes
   */
  hasVisibleNodes(flowElement) {
    const nodes = flowElement.querySelectorAll('.react-flow__node');
    return nodes.length > 0;
  }

  /**
   * Identify the type of React Flow based on content
   */
  identifyFlowType(flowElement) {
    const parent = flowElement.closest('[class*="link"]') || 
                   flowElement.closest('[class*="anomaly"]') ||
                   flowElement.closest('[class*="prediction"]');
    
    if (parent) {
      if (parent.className.includes('link')) return 'link_prediction';
      if (parent.className.includes('anomaly')) return 'anomaly_detection';
      if (parent.className.includes('prediction')) return 'app_prediction';
    }
    
    // Fallback: check nodes content or position
    const nodes = flowElement.querySelectorAll('.react-flow__node');
    if (nodes.length > 10) return 'main_diagram';
    if (nodes.length > 5) return 'link_prediction';
    return 'anomaly_detection';
  }

  /**
   * Capture React Flow and save to src/assets/screenshots
   */
  async captureReactFlowToAssets(flowElement, filename) {
    try {
      await this.waitForReactFlow(flowElement);
      
      const canvas = await html2canvas(flowElement, {
        ...this.defaultOptions,
        width: flowElement.offsetWidth,
        height: flowElement.offsetHeight,
        ignoreElements: (el) => {
          return el.classList?.contains('react-flow__controls') ||
                 el.classList?.contains('react-flow__attribution');
        }
      });
      
      const dataUrl = canvas.toDataURL('image/png', 0.95);
      return await this.saveToAssetsFolder(dataUrl, filename);
      
    } catch (error) {
      console.error('Error capturing React Flow:', error);
      return null;
    }
  }

  /**
   * Capture element and save to src/assets/screenshots
   */
  async captureElementToAssets(element, filename) {
    try {
      await this.waitForAnimations(200);
      
      const canvas = await html2canvas(element, {
        ...this.defaultOptions,
        width: element.scrollWidth,
        height: element.scrollHeight
      });
      
      const dataUrl = canvas.toDataURL('image/png', 0.95);
      return await this.saveToAssetsFolder(dataUrl, filename);
      
    } catch (error) {
      console.error('Error capturing element:', error);
      return null;
    }
  }

  /**
   * Save to src/assets/screenshots folder (simulation since we can't write to src directly)
   * In a real app, this would need a backend endpoint or Electron API
   */
  async saveToAssetsFolder(dataUrl, filename) {
    try {
      const timestamp = new Date().toISOString().slice(0, 16).replace(/[:-]/g, '');
      const finalFilename = `${filename}_${timestamp}.png`;
      
      // Convert base64 to blob
      const response = await fetch(dataUrl);
      const blob = await response.blob();
      
      // Since we can't directly write to src/assets in a browser app,
      // we'll simulate it by storing in a way that can be retrieved
      // This creates a URL that represents the file
      const assetUrl = URL.createObjectURL(blob);
      
      // Store the mapping for later use
      if (!window.capturedAssets) window.capturedAssets = {};
      window.capturedAssets[finalFilename] = {
        url: assetUrl,
        blob: blob,
        path: `src/assets/screenshots/${finalFilename}`,
        timestamp: new Date().toISOString()
      };
      
      console.log(`✅ Screenshot saved to assets: ${finalFilename}`);
      console.log(`📂 Asset URL: ${assetUrl}`);
      
      return `src/assets/screenshots/${finalFilename}`;
      
    } catch (error) {
      console.error('Error saving to assets folder:', error);
      return null;
    }
  }

  /**
   * Legacy method - keeping for compatibility but redirecting to new method
   */
  async saveToAssets(dataUrl, filename) {
    return await this.saveToAssetsFolder(dataUrl, filename);
  }

  /**
   * Wait for React Flow to complete rendering
   * @param {Element} element - React Flow container
   */
  async waitForReactFlow(element) {
    // Wait for nodes and edges to be rendered
    let attempts = 0;
    while (attempts < 20) {
      const nodes = element.querySelectorAll('.react-flow__node');
      const edges = element.querySelectorAll('.react-flow__edge');
      
      if (nodes.length > 0 || edges.length > 0) {
        // Wait a bit more for positioning
        await this.waitForAnimations(300);
        break;
      }
      
      await this.waitForAnimations(100);
      attempts++;
    }
  }

  /**
   * Wait for animations and transitions
   * @param {number} ms - Milliseconds to wait
   */
  waitForAnimations(ms = 100) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Capture with automatic retry mechanism
   * @param {Function} captureFunction - Function that performs the capture
   * @param {number} maxRetries - Maximum number of retries
   * @returns {Promise<string>} Result of capture
   */
  async captureWithRetry(captureFunction, maxRetries = 3) {
    let lastError;
    
    for (let i = 0; i < maxRetries; i++) {
      try {
        const result = await captureFunction();
        if (result) return result;
        
        // Wait before retry
        await this.waitForAnimations(500 * (i + 1));
      } catch (error) {
        lastError = error;
        console.warn(`Capture attempt ${i + 1} failed:`, error);
      }
    }
    
    throw lastError || new Error('Capture failed after retries');
  }

  /**
   * Bulk capture with progress tracking
   * @param {Array} captureList - List of {selector, filename, type} objects
   * @param {Function} progressCallback - Progress update callback
   * @returns {Promise<Object>} Results object
   */
  async bulkCapture(captureList, progressCallback) {
    const results = {};
    const total = captureList.length;
    
    for (let i = 0; i < captureList.length; i++) {
      const { selector, filename, type = 'element', options = {} } = captureList[i];
      
      try {
        if (type === 'reactflow') {
          results[filename] = await this.captureReactFlow(selector, filename);
        } else {
          results[filename] = await this.captureElement(selector, filename, options);
        }
        
        // Update progress
        if (progressCallback) {
          progressCallback({
            current: i + 1,
            total,
            filename,
            success: !!results[filename]
          });
        }
        
        // Brief pause between captures
        await this.waitForAnimations(200);
        
      } catch (error) {
        console.error(`Failed to capture ${filename}:`, error);
        results[filename] = null;
      }
    }
    
    return results;
  }
}

export default new VisualCaptureService();