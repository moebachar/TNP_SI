/**
 * Electron service for handling IPC communications
 * Provides file operations through Electron's dialog system
 */

const isElectron = typeof window !== 'undefined' && window.require;

let ipcRenderer;
if (isElectron) {
  try {
    const electron = window.require('electron');
    ipcRenderer = electron.ipcRenderer;
    console.log('🔗 Electron IPC loaded successfully');
  } catch (error) {
    console.warn('Failed to load Electron IPC:', error);
  }
} else {
  console.log('🌐 Running in web mode, no Electron IPC available');
}

/**
 * Open file dialog and read selected file
 * @returns {Promise<Object>} File data or error
 */
export const openFileDialog = async () => {
  if (!isElectron || !ipcRenderer) {
    throw new Error('Cette fonctionnalité nécessite l\'environnement Electron');
  }

  try {
    const result = await ipcRenderer.invoke('open-file-dialog');
    return result;
  } catch (error) {
    console.error('Error opening file dialog:', error);
    throw new Error(`Erreur lors de l'ouverture du fichier: ${error.message}`);
  }
};

/**
 * Save file dialog with content
 * @param {string} content - Content to save
 * @param {string} defaultName - Default filename
 * @returns {Promise<Object>} Save result
 */
export const saveFileDialog = async (content, defaultName = 'projet-pos.xml') => {
  if (!isElectron || !ipcRenderer) {
    throw new Error('Cette fonctionnalité nécessite l\'environnement Electron');
  }

  try {
    const result = await ipcRenderer.invoke('save-file-dialog', { content, defaultName });
    return result;
  } catch (error) {
    console.error('Error saving file:', error);
    throw new Error(`Erreur lors de la sauvegarde: ${error.message}`);
  }
};

/**
 * Save content directly to an existing file path (no dialog)
 * @param {string} content - Content to save
 * @param {string} filePath - Absolute file path to save to
 * @returns {Promise<Object>} Save result
 */
export const saveToFile = async (content, filePath) => {
  if (!isElectron || !ipcRenderer) {
    throw new Error('Cette fonctionnalité nécessite l\'environnement Electron');
  }

  try {
    const result = await ipcRenderer.invoke('save-to-file', { content, filePath });
    return result;
  } catch (error) {
    console.error('Error saving to file:', error);
    throw new Error(`Erreur lors de la sauvegarde: ${error.message}`);
  }
};

/**
 * Listen to menu actions from Electron
 * @param {Function} callback - Callback to handle menu actions
 */
export const listenToMenuActions = (callback) => {
  if (!isElectron || !ipcRenderer) {
    console.warn('Menu actions not available outside Electron');
    return;
  }

  console.log('👂 Setting up menu action listener...');
  ipcRenderer.on('menu-action', (event, data) => {
    console.log('📢 Menu action received via IPC:', data);
    callback(data);
  });
  console.log('✅ Menu action listener registered');
};

/**
 * Remove menu action listener
 */
export const removeMenuActionListener = () => {
  if (isElectron && ipcRenderer) {
    ipcRenderer.removeAllListeners('menu-action');
  }
};

/**
 * Check if running in Electron environment
 * @returns {boolean} True if in Electron
 */
export const isElectronEnvironment = () => {
  return isElectron && !!ipcRenderer;
};

/**
 * Load project from Electron file dialog
 * @returns {Promise<File>} File object suitable for FileReader
 */
export const loadProjectFromElectron = async () => {
  const result = await openFileDialog();
  
  if (!result.success) {
    if (result.canceled) {
      throw new Error('CANCELED');
    }
    throw new Error(result.error || 'Erreur lors de l\'ouverture du fichier');
  }

  // Create a File-like object from the file content
  const blob = new Blob([result.content], { type: 'text/xml' });
  const file = new File([blob], result.fileName, { 
    type: 'text/xml',
    lastModified: Date.now()
  });

  return file;
};

/**
 * Export project via Electron file dialog
 * @param {string} xmlContent - XML content to save
 * @param {string} projectName - Project name for default filename
 * @returns {Promise<Object>} Save result
 */
export const exportProjectToElectron = async (xmlContent, projectName = 'projet-pos') => {
  const defaultName = `${projectName.replace(/[^a-zA-Z0-9\-_]/g, '_')}.xml`;
  return await saveFileDialog(xmlContent, defaultName);
};