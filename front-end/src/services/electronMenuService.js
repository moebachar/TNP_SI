/**
 * Service pour gérer les actions du menu Electron avec le nouveau système FlexDiagram
 */
import { message } from 'antd';
import { parseXMLToFlexDiagram, validateXMLStructure } from './xmlImportService';
import { exportDiagramToXML } from './xmlExportService';
import { 
  listenToMenuActions, 
  removeMenuActionListener, 
  openFileDialog, 
  saveFileDialog,
  isElectronEnvironment 
} from './electronService';

let diagramStore = null;
let navigate = null;

/**
 * Initialiser le service avec le store et la navigation
 */
export const initializeElectronMenuService = (flexDiagramStore, navigateFunction) => {
  diagramStore = flexDiagramStore;
  navigate = navigateFunction;
  
  console.log('🔧 Initializing Electron Menu Service...');
  console.log('📊 FlexDiagramStore:', !!flexDiagramStore);
  console.log('🧭 Navigate function:', !!navigateFunction);
  console.log('⚡ Electron environment:', isElectronEnvironment());
  
  // Écouter les messages d'Electron via le service existant
  if (isElectronEnvironment()) {
    removeMenuActionListener(); // Nettoyer les anciens listeners
    listenToMenuActions(handleMenuAction);
    console.log('✅ Menu action listener registered');
  } else {
    console.log('⚠️ Not in Electron environment - menu actions will not work');
  }
  
  console.log('🔧 Electron Menu Service initialized for FlexDiagram');
  
  // Test function to verify the service works
  window.testMenuService = () => {
    console.log('🧪 Testing menu service...');
    handleImportFile();
  };
};

/**
 * Gérer les actions du menu Electron
 */
const handleMenuAction = ({ action }) => {
  console.log('📋 Menu action received:', action);
  console.log('📊 DiagramStore available:', !!diagramStore);
  console.log('🧭 Navigate available:', !!navigate);
  
  switch (action) {
    case 'new-file':
      console.log('🆕 Handling new-file');
      handleNewFile();
      break;
    case 'import-file':
      console.log('📂 Handling import-file');
      handleImportFile();
      break;
    case 'export-xml':
      console.log('📤 Handling export-xml');
      handleExportXML();
      break;
    case 'save':
      console.log('💾 Handling save');
      handleSave();
      break;
    case 'save-as':
      console.log('💾 Handling save-as');
      handleSaveAs();
      break;
    default:
      console.log('🤷 Unknown menu action:', action);
      break;
  }
};

/**
 * Nouveau fichier - Créer un diagramme vide
 */
const handleNewFile = () => {
  if (!diagramStore) {
    message.error('Service non initialisé');
    return;
  }
  
  try {
    diagramStore.getState().initializeEmptyDiagram();
    
    // Naviguer vers le diagramme flex
    if (navigate && window.location.pathname !== '/flex') {
      navigate('/flex');
    }
    
    message.success('Nouveau diagramme créé');
  } catch (error) {
    console.error('New file error:', error);
    message.error('Erreur lors de la création du nouveau diagramme');
  }
};

/**
 * Importer un fichier XML
 */
const handleImportFile = async () => {
  console.log('📂 Starting import file process...');
  
  if (!diagramStore) {
    console.error('❌ DiagramStore not available');
    message.error('Service non initialisé');
    return;
  }
  
  try {
    // Utiliser le service Electron existant
    if (isElectronEnvironment()) {
      console.log('⚡ Using Electron environment for file dialog');
      const result = await openFileDialog();
      console.log('📁 File dialog result:', result);
      
      if (result.success && result.content) {
        console.log('📂 File selected:', result.fileName);
        console.log('📄 File content length:', result.content.length);
        
        // Valider la structure XML
        console.log('✅ Validating XML structure...');
        const validation = validateXMLStructure(result.content);
        if (!validation.valid) {
          console.error('❌ XML validation failed:', validation.error);
          message.error(`Fichier XML invalide: ${validation.error}`);
          return;
        }
        
        // Parser et charger le diagramme
        console.log('🔄 Parsing XML to FlexDiagram...');
        const diagram = await parseXMLToFlexDiagram(result.content);
        console.log('📊 Diagram parsed:', diagram);
        
        console.log('💾 Loading diagram to store...');
        diagramStore.getState().loadDiagram(diagram);
        
        // Naviguer vers le diagramme flex
        if (navigate && window.location.pathname !== '/flex') {
          console.log('🧭 Navigating to /flex...');
          navigate('/flex');
        } else {
          console.log('🧭 Already on /flex or navigate not available');
        }
        
        message.success(`Diagramme "${diagram.title}" importé avec succès!`);
        console.log('✅ Import completed successfully');
      } else if (result.error) {
        console.error('❌ File dialog error:', result.error);
        message.error(`Erreur lors de l'ouverture du fichier: ${result.error}`);
      } else {
        console.log('🚫 File dialog was canceled');
      }
      // Si canceled, ne rien faire
    } else {
      console.log('🌐 Using web fallback for file selection');
      // Fallback pour le développement web
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.xml';
      input.onchange = async (e) => {
        const file = e.target.files[0];
        if (file) {
          const xmlContent = await file.text();
          
          const validation = validateXMLStructure(xmlContent);
          if (!validation.valid) {
            message.error(`Fichier XML invalide: ${validation.error}`);
            return;
          }
          
          const diagram = await parseXMLToFlexDiagram(xmlContent);
          diagramStore.getState().loadDiagram(diagram);
          
          if (navigate && window.location.pathname !== '/flex') {
            navigate('/flex');
          }
          
          message.success(`Diagramme "${diagram.title}" importé avec succès!`);
        }
      };
      input.click();
    }
  } catch (error) {
    console.error('❌ Import error:', error);
    message.error(`Erreur lors de l'import: ${error.message}`);
  }
};

/**
 * Exporter en XML
 */
const handleExportXML = async () => {
  if (!diagramStore) {
    message.error('Service non initialisé');
    return;
  }
  
  try {
    const diagram = diagramStore.getState().diagram;
    if (!diagram) {
      message.warning('Aucun diagramme à exporter');
      return;
    }
    
    const xmlContent = exportDiagramToXML(diagram);
    const defaultName = `${diagram.title.replace(/[^a-zA-Z0-9]/g, '-')}-${new Date().toISOString().split('T')[0]}.xml`;
    
    // Utiliser le service Electron existant
    if (isElectronEnvironment()) {
      const result = await saveFileDialog(xmlContent, defaultName);
      
      if (result.success) {
        message.success(`Diagramme exporté: ${result.fileName}`);
      } else if (result.error) {
        message.error(`Erreur lors de l'export: ${result.error}`);
      }
      // Si canceled, ne rien faire
    } else {
      // Fallback pour le développement web
      const blob = new Blob([xmlContent], { type: 'application/xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      
      const link = document.createElement('a');
      link.href = url;
      link.download = defaultName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      message.success(`Diagramme exporté: ${defaultName}`);
    }
  } catch (error) {
    console.error('Export error:', error);
    message.error(`Erreur lors de l'export: ${error.message}`);
  }
};

/**
 * Sauvegarder (raccourci)
 */
const handleSave = () => {
  // Pour l'instant, utiliser export XML comme sauvegarde
  handleExportXML();
};

/**
 * Sauvegarder sous... (raccourci)
 */
const handleSaveAs = () => {
  // Pour l'instant, utiliser export XML comme sauvegarde
  handleExportXML();
};

/**
 * Nettoyer les listeners
 */
export const cleanupElectronMenuService = () => {
  if (isElectronEnvironment()) {
    removeMenuActionListener();
  }
  
  diagramStore = null;
  navigate = null;
  
  console.log('🧹 Electron Menu Service cleaned up');
};