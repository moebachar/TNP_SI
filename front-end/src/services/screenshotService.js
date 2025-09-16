// Screenshot Service for capturing React Flow visualizations
import html2canvas from 'html2canvas';

class ScreenshotService {
  
  /**
   * Capture a screenshot of a specific DOM element
   * @param {string} elementSelector - CSS selector of the element to capture
   * @param {Object} options - html2canvas options
   * @returns {Promise<string>} Base64 encoded image
   */
  async captureElement(elementSelector, options = {}) {
    try {
      const element = document.querySelector(elementSelector);
      if (!element) {
        throw new Error(`Element not found: ${elementSelector}`);
      }

      // Wait for any animations to complete
      await this.waitForAnimations(300);

      // Default options for better quality
      const defaultOptions = {
        backgroundColor: '#fafafa',
        scale: 2, // Higher resolution
        useCORS: true,
        allowTaint: false,
        foreignObjectRendering: true,
        logging: false,
        width: element.scrollWidth,
        height: element.scrollHeight,
        ...options
      };

      const canvas = await html2canvas(element, defaultOptions);
      return canvas.toDataURL('image/png', 0.9);
    } catch (error) {
      console.error('Error capturing screenshot:', error);
      return null;
    }
  }

  /**
   * Capture React Flow visualization
   * @param {string} containerSelector - React Flow container selector
   * @returns {Promise<string>} Base64 encoded image
   */
  async captureReactFlow(containerSelector) {
    try {
      // Find React Flow viewport
      const viewport = document.querySelector(`${containerSelector} .react-flow__viewport`);
      if (!viewport) {
        // Fallback to container
        return this.captureElement(containerSelector);
      }

      // Capture with React Flow specific settings
      return this.captureElement(containerSelector, {
        backgroundColor: '#fafafa',
        scale: 1.5,
        ignoreElements: (element) => {
          // Ignore React Flow controls and background patterns
          return element.classList?.contains('react-flow__controls') || 
                 element.classList?.contains('react-flow__attribution');
        }
      });
    } catch (error) {
      console.error('Error capturing React Flow:', error);
      return null;
    }
  }

  /**
   * Wait for animations and transitions to complete
   * @param {number} ms - Milliseconds to wait
   */
  waitForAnimations(ms = 100) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Capture all analysis visualizations for report generation
   * @returns {Promise<Object>} Object containing all captured screenshots
   */
  async captureAllAnalysisVisuals() {
    const screenshots = {};

    try {
      // 1. Integration Links - if we're on the right page
      const integrationsContainer = document.querySelector('[data-screenshot="integrations"]');
      if (integrationsContainer) {
        screenshots.integrations = await this.captureElement('[data-screenshot="integrations"]');
      }

      // 2. Application Prediction - look for the results table
      const appPredictionContainer = document.querySelector('[data-screenshot="app-prediction"]');
      if (appPredictionContainer) {
        screenshots.appPrediction = await this.captureElement('[data-screenshot="app-prediction"]');
      }

      // 3. Link Prediction - React Flow visualization
      const linkPredictionFlow = document.querySelector('[data-screenshot="link-prediction-flow"]');
      if (linkPredictionFlow) {
        screenshots.linkPrediction = await this.captureReactFlow('[data-screenshot="link-prediction-flow"]');
      }

      // 4. Anomaly Detection - React Flow visualization
      const anomalyFlow = document.querySelector('[data-screenshot="anomaly-flow"]');
      if (anomalyFlow) {
        screenshots.anomalyDetection = await this.captureReactFlow('[data-screenshot="anomaly-flow"]');
      }

      console.log('📸 Screenshots captured:', Object.keys(screenshots));
      return screenshots;

    } catch (error) {
      console.error('Error capturing analysis visuals:', error);
      return {};
    }
  }

  /**
   * Navigate through analysis pages and capture screenshots
   * @param {Function} navigationCallback - Function to handle navigation
   * @returns {Promise<Object>} All screenshots
   */
  async captureWithNavigation(navigationCallback) {
    const screenshots = {};
    
    try {
      // Application Predictions
      await navigationCallback('prediction');
      await this.waitForAnimations(500); // Wait for page load
      const appScreen = await this.captureElement('.ant-card', { 
        backgroundColor: '#fff',
        scale: 1.2
      });
      if (appScreen) screenshots.appPrediction = appScreen;

      // Link Predictions  
      await navigationCallback('links');
      await this.waitForAnimations(500);
      const linkScreen = await this.captureReactFlow('.react-flow');
      if (linkScreen) screenshots.linkPrediction = linkScreen;

      // Anomaly Detection
      await navigationCallback('anomalies');
      await this.waitForAnimations(500);
      const anomalyScreen = await this.captureReactFlow('.react-flow');
      if (anomalyScreen) screenshots.anomalyDetection = anomalyScreen;

      return screenshots;
    } catch (error) {
      console.error('Error capturing with navigation:', error);
      return {};
    }
  }

  /**
   * Optimize image for PDF (reduce size while maintaining quality)
   * @param {string} base64Image - Base64 encoded image
   * @param {number} maxWidth - Maximum width for the image
   * @returns {Promise<string>} Optimized base64 image
   */
  async optimizeForPDF(base64Image, maxWidth = 800) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        
        // Calculate new dimensions
        const ratio = Math.min(maxWidth / img.width, maxWidth / img.height);
        canvas.width = img.width * ratio;
        canvas.height = img.height * ratio;
        
        // Draw and compress
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = base64Image;
    });
  }
}

export default new ScreenshotService();