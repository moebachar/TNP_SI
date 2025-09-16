// Utility for generating reports with captured visuals
import visualCaptureService from '../services/visualCaptureService';

/**
 * Generate PDF report with captured visuals
 * @param {Object} reportData - Analysis results data
 * @param {Object} options - Configuration options
 * @returns {Promise<Blob>} PDF blob for download
 */
export const generateReportWithVisuals = async (reportData, options = {}) => {
  const {
    captureVisuals = true,
    apiEndpoint = 'http://localhost:5000/generate-report',
    timeout = 30000
  } = options;

  try {
    let screenshots = {};
    
    // Step 1: Capture visuals if requested
    if (captureVisuals) {
      console.log('📸 Capturing analysis visuals...');
      screenshots = await visualCaptureService.captureAllAnalysisVisuals();
      console.log('✅ Visuals captured:', Object.keys(screenshots));
    }

    // Step 2: Prepare report payload
    const payload = {
      ...reportData,
      screenshots
    };

    // Step 3: Send to backend
    console.log('📄 Generating PDF report...');
    const response = await fetch(apiEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`Report generation failed: ${response.status}`);
    }

    // Step 4: Return PDF blob
    const pdfBlob = await response.blob();
    console.log('✅ PDF report generated:', pdfBlob.size, 'bytes');
    
    return pdfBlob;

  } catch (error) {
    console.error('Report generation error:', error);
    throw error;
  }
};

/**
 * Capture visuals for specific analysis pages
 * @param {string} currentPage - Current page identifier
 * @returns {Promise<Object>} Screenshot data for current page
 */
export const captureCurrentPageVisuals = async (currentPage) => {
  const screenshots = {};
  
  try {
    switch (currentPage) {
      case 'app-prediction':
      case 'predictions':
        // Capture application prediction results
        const appElement = document.querySelector('[data-testid="app-prediction-results"]') ||
                           document.querySelector('.ant-table-wrapper') ||
                           document.querySelector('.prediction-results');
        
        if (appElement) {
          screenshots.appPrediction = await visualCaptureService.captureElement(
            '[data-testid="app-prediction-results"]',
            `app_predictions_${Date.now()}`,
            { backgroundColor: '#ffffff' }
          );
        }
        break;

      case 'link-prediction':
      case 'links':
        // Capture React Flow for link predictions
        const linkFlow = document.querySelector('.react-flow');
        if (linkFlow) {
          screenshots.linkPrediction = await visualCaptureService.captureReactFlow(
            '.react-flow',
            `link_predictions_${Date.now()}`
          );
        }
        break;

      case 'anomaly-detection':
      case 'anomalies':
        // Capture React Flow for anomaly detection
        const anomalyFlow = document.querySelector('.react-flow');
        if (anomalyFlow) {
          screenshots.anomalyDetection = await visualCaptureService.captureReactFlow(
            '.react-flow',
            `anomaly_detection_${Date.now()}`
          );
        }
        break;

      default:
        console.warn('Unknown page for visual capture:', currentPage);
    }

    return screenshots;
  } catch (error) {
    console.error('Error capturing page visuals:', error);
    return {};
  }
};

/**
 * Download PDF with automatic filename
 * @param {Blob} pdfBlob - PDF blob data
 * @param {string} baseFilename - Base filename
 */
export const downloadPDF = (pdfBlob, baseFilename = 'TNP_SI_Report') => {
  const timestamp = new Date().toISOString().slice(0, 16).replace(/[:-]/g, '');
  const filename = `${baseFilename}_${timestamp}.pdf`;
  
  const url = URL.createObjectURL(pdfBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  
  return filename;
};

/**
 * Complete report generation workflow
 * @param {Object} analysisData - All analysis results
 * @param {Function} onProgress - Progress callback
 * @returns {Promise<string>} Downloaded filename
 */
export const generateCompleteReport = async (analysisData, onProgress = null) => {
  try {
    // Step 1: Update progress
    if (onProgress) onProgress({ step: 'Capturing visuals...', progress: 25 });
    
    // Step 2: Capture all visuals
    const screenshots = await visualCaptureService.captureAllAnalysisVisuals();
    
    // Step 3: Update progress
    if (onProgress) onProgress({ step: 'Generating PDF...', progress: 50 });
    
    // Step 4: Generate PDF
    const pdfBlob = await generateReportWithVisuals(analysisData, { screenshots });
    
    // Step 5: Update progress
    if (onProgress) onProgress({ step: 'Downloading...', progress: 90 });
    
    // Step 6: Download
    const filename = downloadPDF(pdfBlob);
    
    // Step 7: Complete
    if (onProgress) onProgress({ step: 'Complete!', progress: 100 });
    
    return filename;
    
  } catch (error) {
    if (onProgress) onProgress({ step: 'Error', progress: 0, error: error.message });
    throw error;
  }
};

// Example usage in React component:
/*
import { generateCompleteReport } from '../utils/reportWithVisuals';
import { useVisualCapture } from '../hooks/useVisualCapture';

// In your component:
const { isCapturing } = useVisualCapture();

const handleGenerateReport = async () => {
  try {
    const filename = await generateCompleteReport(analysisData, (progress) => {
      console.log(progress.step, progress.progress + '%');
    });
    
    message.success(`Report downloaded: ${filename}`);
  } catch (error) {
    message.error('Failed to generate report');
  }
};
*/