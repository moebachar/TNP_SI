import React, { useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, useNavigate } from "react-router-dom";
import { Layout, Spin, Alert, message, ConfigProvider } from "antd";
import Sidebar from "./components/common/Sidebar";
import Home from "./pages/Home";
import Editor from "./pages/Editor";
import FlexDiagramApp from "./components/FlexDiagramApp";
import LinksPage from "./pages/LinksPage";
import Analysis from "./pages/Analysis";
import ComplianceIA from "./pages/ComplianceIA";
import { ModalProvider, useModals } from "./contexts/ModalContext";
import { useDatasetStore } from "./store/datasetStore";
import { useProjectStore } from "./store/projectStore";
import { useDiagramStore } from "./store/diagramStore";
import { useFlexDiagramStore } from "./store/flexDiagramStore";
import { listenToMenuActions, removeMenuActionListener, openFileDialog, saveFileDialog, saveToFile } from "./services/electronService";
import { parseXMLToFlexDiagram, validateXMLStructure } from './services/xmlImportService';
import { exportDiagramToXML } from './services/xmlExportService';
import { exportDiagramToPNG } from './services/pngExportService';
import { convertXMLToDataFrames } from './utils/xmlToDataframes';
import "./styles/App.css";

const { Content } = Layout;

// Inner component that has access to modal context and router
const AppContent = () => {
  const { openLoadProjectModal } = useModals();
  const navigate = useNavigate();
  const { loadProjectFromXml } = useProjectStore();
  const { loadProject } = useDiagramStore();
  const { loadDiagram, initializeEmptyDiagram, diagram, currentFilePath, setCurrentFilePath, links: manualLinks } = useFlexDiagramStore();

  // Handle new FlexDiagram file import
  const handleFlexDiagramImport = async () => {
    console.log('📂 Starting FlexDiagram import from App.js...');
    try {
      const result = await openFileDialog();
      console.log('📁 File dialog result:', result);
      
      if (result.success && result.content) {
        console.log('📂 File selected:', result.fileName);
        
        // Validate XML structure
        const validation = validateXMLStructure(result.content);
        if (!validation.valid) {
          console.error('❌ XML validation failed:', validation.error);
          message.error(`Fichier XML invalide: ${validation.error}`);
          return;
        }
        
        // Parse and load diagram
        console.log('🔄 Parsing XML to FlexDiagram...');
        const diagram = await parseXMLToFlexDiagram(result.content);
        console.log('📊 Diagram parsed:', diagram);
        
        console.log('💾 Loading diagram to FlexDiagramStore...');
        // loadDiagram now handles both diagram and manual links automatically
        loadDiagram(diagram);
        
        // Set current file path for save functionality
        setCurrentFilePath(result.filePath);
        
        // Navigate to flex diagram
        console.log('🧭 Navigating to /flex...');
        navigate('/flex');
        
        message.success(`Diagramme "${diagram.title}" importé avec succès!`);
        console.log('✅ FlexDiagram import completed successfully');
      } else if (result.error) {
        console.error('❌ File dialog error:', result.error);
        message.error(`Erreur lors de l'ouverture du fichier: ${result.error}`);
      } else {
        console.log('🚫 File dialog was canceled');
      }
    } catch (error) {
      console.error('❌ FlexDiagram import error:', error);
      message.error(`Erreur lors de l'import: ${error.message}`);
    }
  };

  // Handle FlexDiagram save (to existing file)
  const handleFlexDiagramSave = async () => {
    console.log('💾 Starting FlexDiagram save from App.js...');
    try {
      if (!diagram) {
        message.warning('Aucun diagramme à sauvegarder');
        return;
      }
      
      // Get fresh links from store to avoid stale closure issues
      const currentLinks = useFlexDiagramStore.getState().links;
      const xmlContent = exportDiagramToXML(diagram, currentLinks);
      
      if (currentFilePath) {
        // Save to existing file path
        console.log('💾 Saving to existing file:', currentFilePath);
        const result = await saveToFile(xmlContent, currentFilePath);
        
        if (result.success) {
          message.success('Projet sauvegardé avec succès');
          console.log('✅ Project saved successfully');
        } else {
          message.error(`Erreur lors de la sauvegarde: ${result.error}`);
          console.error('❌ Save failed:', result.error);
        }
      } else {
        // No current file path, fall back to save-as
        console.log('⚠️ No current file path, falling back to save-as');
        await handleFlexDiagramSaveAs();
      }
    } catch (error) {
      console.error('❌ FlexDiagram save error:', error);
      message.error(`Erreur lors de la sauvegarde: ${error.message}`);
    }
  };

  // Handle FlexDiagram save-as (choose new location)
  const handleFlexDiagramSaveAs = async () => {
    console.log('💾 Starting FlexDiagram save-as from App.js...');
    try {
      if (!diagram) {
        message.warning('Aucun diagramme à sauvegarder');
        return;
      }
      
      // Get fresh links from store to avoid stale closure issues
      const currentLinks = useFlexDiagramStore.getState().links;
      const xmlContent = exportDiagramToXML(diagram, currentLinks);
      const defaultName = `${diagram.title.replace(/[^a-zA-Z0-9]/g, '-')}-${new Date().toISOString().split('T')[0]}.xml`;
      
      const result = await saveFileDialog(xmlContent, defaultName);
      
      if (result.success) {
        // Update current file path
        setCurrentFilePath(result.filePath);
        message.success(`Projet sauvegardé sous: ${result.fileName}`);
        console.log('✅ Project saved as:', result.filePath);
      } else if (result.error) {
        message.error(`Erreur lors de la sauvegarde: ${result.error}`);
      }
    } catch (error) {
      console.error('❌ FlexDiagram save-as error:', error);
      message.error(`Erreur lors de la sauvegarde: ${error.message}`);
    }
  };

  // Handle FlexDiagram export as XML
  const handleFlexDiagramExportXML = async () => {
    console.log('📤 Starting FlexDiagram XML export from App.js...');
    try {
      if (!diagram) {
        message.warning('Aucun diagramme à exporter');
        return;
      }
      
      const xmlContent = exportDiagramToXML(diagram, manualLinks);
      const defaultName = `export-${diagram.title.replace(/[^a-zA-Z0-9]/g, '-')}-${new Date().toISOString().split('T')[0]}.xml`;
      
      const result = await saveFileDialog(xmlContent, defaultName);
      
      if (result.success) {
        message.success(`Diagramme exporté en XML: ${result.fileName}`);
        console.log('✅ XML export completed:', result.filePath);
      } else if (result.error) {
        message.error(`Erreur lors de l'export XML: ${result.error}`);
      }
    } catch (error) {
      console.error('❌ FlexDiagram XML export error:', error);
      message.error(`Erreur lors de l'export XML: ${error.message}`);
    }
  };

  // Handle FlexDiagram export as PNG
  const handleFlexDiagramExportPNG = async () => {
    console.log('📸 Starting FlexDiagram PNG export from App.js...');
    try {
      if (!diagram) {
        message.warning('Aucun diagramme à exporter');
        return;
      }

      const filename = `export-${diagram.title.replace(/[^a-zA-Z0-9]/g, '-')}-${new Date().toISOString().split('T')[0]}.png`;
      
      message.loading('Génération de l\'image en cours...', 0);
      
      await exportDiagramToPNG(filename);
      
      message.destroy(); // Clear loading message
      message.success(`Diagramme exporté en PNG: ${filename}`);
      console.log('✅ PNG export completed:', filename);
      
    } catch (error) {
      message.destroy(); // Clear loading message
      console.error('❌ FlexDiagram PNG export error:', error);
      message.error(`Erreur lors de l'export PNG: ${error.message}`);
    }
  };

  // Handle new file creation for FlexDiagram
  const handleNewFlexDiagram = async () => {
    console.log('🆕 Creating new FlexDiagram from App.js (menu)...');
    try {
      // Create the empty diagram first
      const emptyDiagram = initializeEmptyDiagram();
      
      // Generate XML content for the empty diagram
      const xmlContent = exportDiagramToXML(emptyDiagram);
      
      // Ask user where to save the new project
      const defaultName = `nouveau-projet-${new Date().toISOString().split('T')[0]}.xml`;
      const saveResult = await saveFileDialog(xmlContent, defaultName);
      
      if (saveResult.success) {
        // Set current file path for save functionality
        setCurrentFilePath(saveResult.filePath);
        
        // Navigate to flex diagram after successful save
        navigate('/flex');
        message.success(`Nouveau projet créé et sauvé: ${saveResult.fileName}`);
        console.log('✅ New project created and saved from menu:', saveResult.filePath);
      } else if (saveResult.error) {
        message.error(`Erreur lors de la sauvegarde: ${saveResult.error}`);
      } else {
        // User canceled save dialog, but diagram is still created in memory
        navigate('/flex');
        message.info('Nouveau diagramme créé (non sauvegardé)');
      }
    } catch (error) {
      console.error('❌ Error creating new project from menu:', error);
      message.error(`Erreur lors de la création: ${error.message}`);
    }
  };

  // Handle direct file loading from Electron menu (Legacy for old system)
  const handleDirectFileLoad = async () => {
    try {
      const { loadProjectFromElectron } = await import('./services/electronService');
      
      const file = await loadProjectFromElectron();
      const loadedProject = await loadProjectFromXml(file);
      
      loadProject(loadedProject);
      message.success(`Projet "${loadedProject.name}" chargé avec succès!`);
      navigate('/editor');
      
    } catch (error) {
      if (error.message === 'CANCELED') {
        return; // User canceled, do nothing
      }
      console.error('Direct file load error:', error);
      message.error(`Erreur lors du chargement: ${error.message}`);
    }
  };

  // Handle Electron menu actions
  useEffect(() => {
    const handleMenuAction = (data) => {
      console.log('🎯 App.js received menu action:', data.action);
      
      switch (data.action) {
        case 'new-file':
          console.log('🆕 Handling new-file from App.js');
          handleNewFlexDiagram();
          break;
        case 'import-file':
          console.log('📂 Handling import-file from App.js');
          // Use new FlexDiagram import
          handleFlexDiagramImport();
          break;
        case 'export-xml':
          console.log('📤 Handling export-xml from App.js');
          handleFlexDiagramExportXML();
          break;
        case 'export-png':
          console.log('📸 Handling export-png from App.js');
          handleFlexDiagramExportPNG();
          break;
        case 'save':
          console.log('💾 Handling save from App.js');
          handleFlexDiagramSave();
          break;
        case 'save-as':
          console.log('💾 Handling save-as from App.js');
          handleFlexDiagramSaveAs();
          break;
        default:
          console.log('🤷 Unhandled menu action:', data.action);
      }
    };

    listenToMenuActions(handleMenuAction);
    
    // Add global test function for debugging
    window.testFlexImport = handleFlexDiagramImport;
    window.testFlexExportXML = handleFlexDiagramExportXML;
    window.testFlexExportPNG = handleFlexDiagramExportPNG;
    window.testNewFlex = handleNewFlexDiagram;
    
    // Add XML to DataFrames test function
    window.testXmlToDataframes = async () => {
      try {
        console.log('🧪 Starting XML to DataFrames test with current diagram...\n');
        
        // Export current diagram to XML format
        if (!diagram) {
          console.error('❌ No diagram loaded. Please load a diagram first.');
          return null;
        }
        
        const currentLinks = useFlexDiagramStore.getState().links;
        const xmlContent = exportDiagramToXML(diagram, currentLinks);
        
        console.log('📁 XML generated from current diagram');
        console.log(`📊 XML content length: ${xmlContent.length} characters`);
        console.log(`🔗 Links in store: ${currentLinks.length}\n`);

        // Convert to dataframes
        const result = convertXMLToDataFrames(xmlContent);
        
        console.log('\n' + '='.repeat(60));
        console.log('📋 XML TO DATAFRAMES TEST RESULTS');
        console.log('='.repeat(60));
        
        // Summary
        console.log(`\n🏢 Applications: ${result.apps.length}`);
        console.log(`🔗 Total Links: ${result.links.length}`);
        console.log(`   - Manual Links: ${result.links.filter(l => l.type === 'manual').length}`);
        console.log(`   - Interconnections: ${result.links.filter(l => l.type === 'interconnection').length}`);
        console.log(`📊 Data Completeness: ${result.metadata.dataCompleteness.completenessPercentage}%`);
        
        // Show manual links
        const manualLinks = result.links.filter(l => l.type === 'manual');
        if (manualLinks.length > 0) {
          console.log('\n🔧 Manual Links Found:');
          manualLinks.forEach((link, i) => {
            console.log(`   ${i+1}. ${link.source} → ${link.target} (weight: ${link.weight})`);
            if (link.description) console.log(`      Description: ${link.description}`);
          });
        }
        
        // Show sample applications
        console.log('\n📱 Sample Applications (first 3):');
        result.apps.slice(0, 3).forEach((app, i) => {
          console.log(`\n   ${i+1}. ${app.nom_application}`);
          console.log(`      Function: ${app.fonction}`);
          console.log(`      Technology: ${app.technologie}`);
          console.log(`      Database: ${app.base_donnees}`);
        });
        
        // Show warnings if any
        if (result.metadata.dataCompleteness.warnings.length > 0) {
          console.log('\n⚠️  Warnings:');
          result.metadata.dataCompleteness.warnings.forEach(warning => {
            console.log(`   - ${warning}`);
          });
        }
        
        console.log('\n✅ Test completed successfully!');
        console.log('📦 Full result stored in: window.lastXmlDataframeResult');
        window.lastXmlDataframeResult = result;
        
        return result;
        
      } catch (error) {
        console.error('❌ XML to DataFrames test failed:', error);
        return null;
      }
    };

    return () => {
      removeMenuActionListener();
      // Clean up test functions
      delete window.testFlexImport;
      delete window.testFlexExportXML;
      delete window.testFlexExportPNG; 
      delete window.testNewFlex;
      delete window.testXmlToDataframes;
      delete window.lastXmlDataframeResult;
    };
  }, [openLoadProjectModal, loadDiagram, initializeEmptyDiagram, diagram, navigate]);

  return (
    <Layout style={{ height: "100vh" }}>
      <Sidebar />
      <Layout style={{ padding: "0" }}>
        <Content
          style={{
            padding: 24,
            margin: 0,
            minHeight: "calc(100vh - 48px)",
            background: "#fff",
          }}
        >
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/editor" element={<Editor />} />
            <Route path="/flex" element={<FlexDiagramApp />} />
            <Route path="/links" element={<LinksPage />} />
            <Route path="/analysis" element={<Analysis />} />
            <Route path="/compliance-ia" element={<ComplianceIA />} />
          </Routes>
        </Content>
      </Layout>
    </Layout>
  );
};

function App() {
  const { 
    loadDatasets, 
    isLoading, 
    error, 
    backendStatus, 
    clearError,
    getDatasetStats 
  } = useDatasetStore();

  // Load datasets when app starts
  useEffect(() => {
    const initializeApp = async () => {
      try {
        console.log('🚀 Initializing TNP SI app...');
        await loadDatasets();
        const stats = getDatasetStats();
        console.log('📊 Dataset loaded:', stats);
      } catch (error) {
        console.error('❌ Failed to initialize app:', error);
      }
    };

    initializeApp();
  }, [loadDatasets, getDatasetStats]);

  // Show loading spinner during initial load
  if (isLoading && backendStatus === 'unknown') {
    return (
      <div style={{
        height: '100vh',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        flexDirection: 'column',
        gap: '16px'
      }}>
        <Spin size="large" />
        <div style={{ color: '#666' }}>Chargement des données...</div>
      </div>
    );
  }

  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: '#89e89c',
          fontFamily: 'Space Grotesk, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        },
        components: {
          Button: {
            colorPrimary: '#89e89c',
            colorPrimaryHover: '#7dd48f',
            colorPrimaryActive: '#71c283',
          },
          Tag: {
            colorPrimary: '#89e89c',
          },
        },
      }}
    >
      <ModalProvider>
        <Router>
          {/* Show error banner if backend is offline */}
          {error && backendStatus === 'offline' && (
            <Alert
              message="Backend non disponible"
              description={`Impossible de se connecter au serveur: ${error}. L'application fonctionne en mode hors ligne.`}
              type="warning"
              closable
              onClose={clearError}
              style={{ margin: '8px' }}
            />
          )}
          <AppContent />
        </Router>
      </ModalProvider>
    </ConfigProvider>
  );
}

export default App;
