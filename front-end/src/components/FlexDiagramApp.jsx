import React, { useEffect } from 'react';
import { Button, Space, message } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useFlexDiagramStore } from '../store/flexDiagramStore';
import FlexDiagramCanvas from './diagram/FlexDiagramCanvas';
import { FlexModalProvider } from '../contexts/FlexModalContext';

/**
 * Main Flex Diagram Application Component
 * Replaces the old React Flow implementation
 */
function FlexDiagramApp() {
  const {
    diagram,
    isLoading,
    error,
    initializeEmptyDiagram,
    updateDiagram,
    exportDiagram,
    importDiagram,
    getStats
  } = useFlexDiagramStore();

  // Set document title
  useEffect(() => {
    document.title = "Plan d'Occupation des Sols";
  }, []);

  // Initialize empty diagram on mount
  useEffect(() => {
    if (!diagram) {
      console.log('🚀 Initializing new flex diagram...');
      initializeEmptyDiagram();
    }
  }, [diagram, initializeEmptyDiagram]);

  // Note: Electron menu service is now handled globally in App.js

  // Handle export
  const handleExport = () => {
    try {
      const exportData = exportDiagram();
      const jsonString = JSON.stringify(exportData, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      
      const link = document.createElement('a');
      link.href = url;
      link.download = `diagram-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      message.success('Diagramme exporté avec succès');
    } catch (error) {
      console.error('Export error:', error);
      message.error('Erreur lors de l\'export');
    }
  };

  // Handle import
  const handleImport = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
          try {
            const importData = JSON.parse(e.target.result);
            importDiagram(importData);
            message.success('Diagramme importé avec succès');
          } catch (error) {
            console.error('Import error:', error);
            message.error('Erreur lors de l\'import');
          }
        };
        reader.readAsText(file);
      }
    };
    input.click();
  };

  // Handle template load
  const handleLoadTemplate = () => {
    initializeEmptyDiagram();
    message.success('Template POS chargé');
  };

  if (error) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh',
        flexDirection: 'column',
        gap: 16
      }}>
        <div>Erreur: {error}</div>
        <Button onClick={() => window.location.reload()}>
          Recharger
        </Button>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh' 
      }}>
        Chargement...
      </div>
    );
  }

  const stats = getStats();

  return (
    <FlexModalProvider>
      <div style={{ height: '100vh' }}>
        <FlexDiagramCanvas 
          diagram={diagram}
          onUpdateDiagram={updateDiagram}
        />
      </div>
    </FlexModalProvider>
  );
}

export default FlexDiagramApp;