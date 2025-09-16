// React hook for easy visual capture functionality
import { useState, useCallback } from 'react';
import visualCaptureService from '../services/visualCaptureService';

export const useVisualCapture = () => {
  const [isCapturing, setIsCapturing] = useState(false);
  const [progress, setProgress] = useState(null);
  const [lastCaptured, setLastCaptured] = useState({});

  /**
   * Capture a single React Flow element
   */
  const captureReactFlow = useCallback(async (selector, filename) => {
    setIsCapturing(true);
    try {
      const result = await visualCaptureService.captureReactFlow(selector, filename);
      setLastCaptured(prev => ({ ...prev, [filename]: result }));
      return result;
    } catch (error) {
      console.error('Capture failed:', error);
      return null;
    } finally {
      setIsCapturing(false);
    }
  }, []);

  /**
   * Capture any DOM element
   */
  const captureElement = useCallback(async (selector, filename, options = {}) => {
    setIsCapturing(true);
    try {
      const result = await visualCaptureService.captureElement(selector, filename, options);
      setLastCaptured(prev => ({ ...prev, [filename]: result }));
      return result;
    } catch (error) {
      console.error('Capture failed:', error);
      return null;
    } finally {
      setIsCapturing(false);
    }
  }, []);

  /**
   * Capture all analysis visuals at once
   */
  const captureAllAnalyses = useCallback(async () => {
    setIsCapturing(true);
    setProgress({ current: 0, total: 3, step: 'Starting capture...' });
    
    try {
      const results = await visualCaptureService.captureAllAnalysisVisuals();
      setLastCaptured(results);
      setProgress({ current: 3, total: 3, step: 'Complete!' });
      
      // Clear progress after 2 seconds
      setTimeout(() => setProgress(null), 2000);
      
      return results;
    } catch (error) {
      console.error('Bulk capture failed:', error);
      setProgress({ error: error.message });
      return {};
    } finally {
      setIsCapturing(false);
    }
  }, []);

  /**
   * Capture with custom configuration
   */
  const captureWithConfig = useCallback(async (captureList, onProgress) => {
    setIsCapturing(true);
    
    try {
      const results = await visualCaptureService.bulkCapture(captureList, (progressData) => {
        setProgress(progressData);
        if (onProgress) onProgress(progressData);
      });
      
      setLastCaptured(results);
      return results;
    } catch (error) {
      console.error('Custom capture failed:', error);
      return {};
    } finally {
      setIsCapturing(false);
      setTimeout(() => setProgress(null), 2000);
    }
  }, []);

  return {
    // State
    isCapturing,
    progress,
    lastCaptured,
    
    // Actions
    captureReactFlow,
    captureElement,
    captureAllAnalyses,
    captureWithConfig,
    
    // Utils
    clearProgress: useCallback(() => setProgress(null), []),
    clearLastCaptured: useCallback(() => setLastCaptured({}), [])
  };
};