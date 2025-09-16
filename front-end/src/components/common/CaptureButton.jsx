// Simple button component for capturing React Flow visuals
import React from 'react';
import { Button, Progress, message } from 'antd';
import { CameraOutlined, LoadingOutlined } from '@ant-design/icons';
import { useVisualCapture } from '../../hooks/useVisualCapture';

const CaptureButton = ({ 
  selector = '.react-flow', 
  filename = 'visualization',
  type = 'reactflow', // 'reactflow' or 'element'
  children = 'Capture Visual',
  onCaptured = null,
  ...buttonProps 
}) => {
  const { 
    isCapturing, 
    progress, 
    captureReactFlow, 
    captureElement 
  } = useVisualCapture();

  const handleCapture = async () => {
    try {
      let result;
      
      if (type === 'reactflow') {
        result = await captureReactFlow(selector, filename);
      } else {
        result = await captureElement(selector, filename);
      }
      
      if (result) {
        message.success('Visual captured successfully!');
        if (onCaptured) {
          onCaptured(result, filename);
        }
      } else {
        message.warning('No element found to capture');
      }
    } catch (error) {
      message.error('Failed to capture visual');
      console.error('Capture error:', error);
    }
  };

  return (
    <div style={{ display: 'inline-block' }}>
      <Button
        icon={isCapturing ? <LoadingOutlined /> : <CameraOutlined />}
        onClick={handleCapture}
        loading={isCapturing}
        disabled={isCapturing}
        {...buttonProps}
      >
        {isCapturing ? 'Capturing...' : children}
      </Button>
      
      {progress && (
        <div style={{ marginTop: 8, minWidth: 200 }}>
          <Progress
            percent={Math.round((progress.current / progress.total) * 100)}
            status={progress.error ? 'exception' : 'active'}
            size="small"
            format={() => progress.step || `${progress.current}/${progress.total}`}
          />
        </div>
      )}
    </div>
  );
};

export default CaptureButton;