import React from "react";
import { Card, Button, Space, Typography, message } from "antd";
import { PlusOutlined, FolderOpenOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import DatasetStatus from "../components/common/DatasetStatus";
import { openFileDialog, saveFileDialog } from "../services/electronService";
import { parseXMLToFlexDiagram, validateXMLStructure } from "../services/xmlImportService";
import { exportDiagramToXML } from "../services/xmlExportService";
import { useFlexDiagramStore } from "../store/flexDiagramStore";

const { Title, Paragraph } = Typography;

function Home() {
  const navigate = useNavigate();
  const { loadDiagram, initializeEmptyDiagram, setCurrentFilePath } = useFlexDiagramStore();

  // Handle XML file import (same as menu import)
  const handleFlexDiagramImport = async () => {
    console.log('📂 Starting FlexDiagram import from Home.jsx...');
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
        loadDiagram(diagram);
        
        // Set current file path for save functionality
        setCurrentFilePath(result.filePath);
        
        // Navigate to flex diagram
        console.log('🧭 Navigating to /flex...');
        navigate('/flex');
        
        message.success(`Diagramme "${diagram.title}" importé avec succès!`);
        console.log('✅ FlexDiagram import completed successfully from Home');
      } else if (result.error) {
        console.error('❌ File dialog error:', result.error);
        message.error(`Erreur lors de l'ouverture du fichier: ${result.error}`);
      } else {
        console.log('🚫 File dialog was canceled');
      }
    } catch (error) {
      console.error('❌ FlexDiagram import error from Home:', error);
      message.error(`Erreur lors de l'import: ${error.message}`);
    }
  };

  // Handle new project creation
  const handleNewProject = async () => {
    console.log('🆕 Creating new FlexDiagram from Home.jsx...');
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
        console.log('✅ New project created and saved:', saveResult.filePath);
      } else if (saveResult.error) {
        message.error(`Erreur lors de la sauvegarde: ${saveResult.error}`);
      } else {
        // User canceled save dialog, but diagram is still created in memory
        navigate('/flex');
        message.info('Nouveau diagramme créé (non sauvegardé)');
      }
    } catch (error) {
      console.error('❌ Error creating new project:', error);
      message.error(`Erreur lors de la création: ${error.message}`);
    }
  };

  return (
    <div style={{ padding: "20px" }}>
      {/* Dataset Status */}
      <div style={{ marginBottom: "40px" }}>
        <DatasetStatus />
      </div>

      {/* Main Content */}
      <div style={{ textAlign: "center", padding: "30px" }}>
        <Title level={2}>TNP Information Systems</Title>
        <Paragraph style={{ fontSize: "16px", marginBottom: "40px" }}>
          Créez et gérez vos plans d'occupation des sols pour l'urbanisation des
          systèmes d'information
        </Paragraph>

        <Space size="large">
          <Card style={{ width: 300 }}>
            <Title level={4}>Nouveau Projet</Title>
            <Paragraph>Commencer un nouveau diagramme POS</Paragraph>
            <Button 
              type="primary" 
              icon={<PlusOutlined />} 
              size="large"
              onClick={handleNewProject}
            >
              Créer
            </Button>
          </Card>

          <Card style={{ width: 300 }}>
            <Title level={4}>Ouvrir Projet</Title>
            <Paragraph>
              Charger un projet existant depuis un fichier XML
            </Paragraph>
            <Button 
              icon={<FolderOpenOutlined />} 
              size="large"
              onClick={handleFlexDiagramImport}
            >
              Ouvrir
            </Button>
          </Card>
        </Space>
      </div>
    </div>
  );
}

export default Home;
