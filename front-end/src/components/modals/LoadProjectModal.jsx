import React, { useState } from "react";
import { Modal, Upload, Button, Alert, Typography, Spin, Divider, Space, message } from "antd";
import { InboxOutlined, FileTextOutlined, LoadingOutlined, FolderOpenOutlined } from "@ant-design/icons";
import { useProjectStore } from "../../store/projectStore";
import { useDiagramStore } from "../../store/diagramStore";
import { loadProjectFromElectron, isElectronEnvironment } from "../../services/electronService";

const { Dragger } = Upload;
const { Text, Paragraph } = Typography;

const LoadProjectModal = ({ visible, onClose, onProjectLoaded }) => {
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadError, setUploadError] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const { loadProjectFromXml, isLoading, loadError, clearLoadError } = useProjectStore();
  const { loadProject } = useDiagramStore();

  const handleFileSelect = (info) => {
    const { file } = info;
    
    // Clear previous errors
    setUploadError(null);
    clearLoadError();

    // Validate file type
    if (file.type && !file.type.includes('xml') && !file.name.toLowerCase().endsWith('.xml')) {
      setUploadError("Veuillez sélectionner un fichier XML.");
      setSelectedFile(null);
      return false;
    }

    // Validate file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      setUploadError("Le fichier ne doit pas dépasser 10MB.");
      setSelectedFile(null);
      return false;
    }

    setSelectedFile(file);
    return false; // Prevent automatic upload
  };

  const handleLoadProject = async () => {
    if (!selectedFile) {
      setUploadError("Veuillez sélectionner un fichier.");
      return;
    }

    setIsProcessing(true);
    
    try {
      await handleLoadProjectFile(selectedFile);
    } catch (error) {
      console.error("Erreur lors du chargement:", error);
      setUploadError(`Erreur lors du chargement: ${error.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleLoadFromElectron = async () => {
    if (!isElectronEnvironment()) {
      setUploadError("Cette fonctionnalité nécessite l'environnement Electron.");
      return;
    }

    setIsProcessing(true);
    setUploadError(null);
    clearLoadError();

    try {
      const file = await loadProjectFromElectron();
      await handleLoadProjectFile(file);
    } catch (error) {
      if (error.message === 'CANCELED') {
        // User canceled the dialog, do nothing
        setIsProcessing(false);
        return;
      }
      console.error("Erreur lors du chargement depuis Electron:", error);
      setUploadError(`Erreur lors du chargement: ${error.message}`);
      setIsProcessing(false);
    }
  };

  const handleLoadProjectFile = async (file) => {
    try {
      // Load project from file
      const loadedProject = await loadProjectFromXml(file);
      
      // Load the project data into the diagram store
      loadProject(loadedProject);
      
      // Close modal and reset state
      handleCancel();
      
      // Show success message
      message.success(`Projet "${loadedProject.name}" chargé avec succès!`);
      
      // Call the callback to handle navigation
      if (onProjectLoaded) {
        onProjectLoaded(loadedProject);
      }
      
      console.log("Projet chargé avec succès:", loadedProject.name);
      
    } catch (error) {
      throw error;
    }
  };

  const handleCancel = () => {
    setSelectedFile(null);
    setUploadError(null);
    clearLoadError();
    onClose();
  };

  const uploadProps = {
    name: 'file',
    accept: '.xml',
    showUploadList: false,
    beforeUpload: handleFileSelect,
  };

  const hasError = uploadError || loadError;
  const currentError = uploadError || loadError;
  const isProcessingFile = isLoading || isProcessing;

  return (
    <Modal
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <FileTextOutlined />
          <span>Charger un projet POS</span>
        </div>
      }
      open={visible}
      onCancel={handleCancel}
      width={600}
      footer={[
        <Button key="cancel" onClick={handleCancel} disabled={isProcessingFile}>
          Annuler
        </Button>,
        <Button 
          key="load" 
          type="primary" 
          onClick={handleLoadProject}
          disabled={!selectedFile || isProcessingFile}
          loading={isProcessingFile}
        >
          {isProcessingFile ? 'Chargement...' : 'Charger le projet'}
        </Button>
      ]}
    >
      <div style={{ marginBottom: '16px' }}>
        <Paragraph>
          Sélectionnez un fichier XML de projet POS à charger. Le projet actuel sera remplacé 
          par les données du fichier sélectionné.
        </Paragraph>
      </div>

      {/* Electron file dialog button */}
      {isElectronEnvironment() && (
        <div style={{ marginBottom: '16px', textAlign: 'center' }}>
          <Button
            type="primary"
            icon={<FolderOpenOutlined />}
            onClick={handleLoadFromElectron}
            loading={isProcessingFile}
            size="large"
            style={{ width: '200px' }}
          >
            Parcourir les fichiers
          </Button>
          <div style={{ margin: '8px 0', color: '#666', fontSize: '12px' }}>
            ou glissez un fichier ci-dessous
          </div>
        </div>
      )}

      <Dragger {...uploadProps} style={{ marginBottom: '16px' }}>
        <p className="ant-upload-drag-icon">
          {isProcessingFile ? (
            <Spin indicator={<LoadingOutlined style={{ fontSize: 48, color: '#89e89c' }} spin />} />
          ) : (
            <InboxOutlined style={{ fontSize: 48, color: '#89e89c' }} />
          )}
        </p>
        <p className="ant-upload-text">
          {isProcessingFile 
            ? 'Traitement en cours...' 
            : 'Cliquez ou glissez un fichier XML dans cette zone'
          }
        </p>
        <p className="ant-upload-hint">
          Formats supportés: .xml (Taille maximale: 10MB)
        </p>
      </Dragger>

      {selectedFile && (
        <div style={{ 
          padding: '12px', 
          backgroundColor: '#f6ffed', 
          border: '1px solid #b7eb8f', 
          borderRadius: '6px',
          marginBottom: '16px'
        }}>
          <Text strong>Fichier sélectionné:</Text>
          <br />
          <Text>{selectedFile.name}</Text>
          <br />
          <Text type="secondary">
            Taille: {(selectedFile.size / 1024).toFixed(1)} KB
          </Text>
        </div>
      )}

      {hasError && (
        <Alert
          message="Erreur de chargement"
          description={currentError}
          type="error"
          showIcon
          style={{ marginBottom: '16px' }}
        />
      )}

      <Divider />
      
      <div style={{ fontSize: '12px', color: '#666' }}>
        <Text type="secondary">
          <strong>Format attendu:</strong> Fichier XML de projet POS contenant la structure des blocs, 
          sous-blocs, fonctions et applications.
        </Text>
      </div>
    </Modal>
  );
};

export default LoadProjectModal;