/**
 * Service d'import XML pour le nouveau format POS (contenu métier uniquement)
 */

/**
 * Parse un fichier XML et convertit vers la structure FlexDiagram
 */
export const parseXMLToFlexDiagram = async (xmlContent) => {
  try {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlContent, 'text/xml');
    
    // Vérifier les erreurs de parsing
    const parserError = xmlDoc.getElementsByTagName('parsererror')[0];
    if (parserError) {
      throw new Error('Erreur de parsing XML: ' + parserError.textContent);
    }

    // Extraire les métadonnées
    const metadata = extractMetadata(xmlDoc);
    
    // Extraire les applications
    const applications = extractApplications(xmlDoc);
    
    // Extraire les blocs avec les applications
    const blocks = extractBlocks(xmlDoc, applications);
    
    // Extraire les interconnexions
    const interconnections = extractInterconnections(xmlDoc);

    // Extraire les liens manuels
    const manualLinks = extractManualLinks(xmlDoc);

    // Créer la structure FlexDiagram compatible avec le store
    const diagram = {
      id: `diagram-${Date.now()}`,
      title: metadata.name || 'Diagramme POS Importé',
      createdAt: metadata.created || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      metadata: metadata,
      structure: {
        gridLayout: {
          columns: 6,
          rows: 4,
          areas: [
            ['indicators', 'core_functions', 'core_functions', 'core_functions', 'reference_data', 'reference_data'],
            ['indicators', 'core_functions', 'core_functions', 'core_functions', 'reference_data', 'reference_data'],
            ['indicators', 'support_functions', 'support_functions', 'support_functions', 'produced_data', 'produced_data'],
            ['applications', 'exchanges', 'exchanges', 'exchanges', 'produced_data', 'produced_data']
          ]
        },
        blocks: blocks
      },
      interconnections: interconnections,
      manualLinks: manualLinks
    };

    console.log('📥 XML Import successful:', {
      title: diagram.title,
      applications: applications.length,
      blocks: Object.keys(blocks).length,
      interconnections: interconnections.length,
      manualLinks: manualLinks.length,
      metadata: metadata
    });

    return diagram;
  } catch (error) {
    console.error('❌ XML Import failed:', error);
    throw new Error(`Erreur d'import XML: ${error.message}`);
  }
};

/**
 * Extraire les métadonnées du XML
 */
const extractMetadata = (xmlDoc) => {
  const metadata = {};
  const metadataNode = xmlDoc.getElementsByTagName('metadata')[0];
  
  if (metadataNode) {
    const fields = ['name', 'description', 'version', 'created', 'lastModified', 'author', 'domain'];
    fields.forEach(field => {
      const node = metadataNode.getElementsByTagName(field)[0];
      if (node) {
        metadata[field] = node.textContent;
      }
    });
  }
  
  return metadata;
};

/**
 * Extraire les applications du XML
 */
const extractApplications = (xmlDoc) => {
  const applications = [];
  const appNodes = xmlDoc.getElementsByTagName('application');
  
  console.log(`📱 Found ${appNodes.length} application nodes in XML`);
  
  for (let i = 0; i < appNodes.length; i++) {
    const appNode = appNodes[i];
    const application = {
      id: appNode.getAttribute('id') || `app-${i + 1}`,
      name: appNode.getAttribute('name') || `Application ${i + 1}`,
      color: appNode.getAttribute('color') || '#1890ff',
      description: appNode.getAttribute('description') || '',
      columns: {}
    };
    
    // Extraire les colonnes métier
    const columnsNode = appNode.getElementsByTagName('columns')[0];
    if (columnsNode) {
      const columnNodes = columnsNode.getElementsByTagName('column');
      for (let j = 0; j < columnNodes.length; j++) {
        const columnNode = columnNodes[j];
        const columnName = columnNode.getAttribute('name');
        const columnValue = columnNode.getAttribute('value');
        if (columnName && columnValue) {
          application.columns[columnName] = columnValue;
        }
      }
    }
    
    applications.push(application);
  }
  
  console.log('📱 Extracted applications:', {
    count: applications.length,
    sample: applications.slice(0, 3).map(app => ({ id: app.id, name: app.name, columns: Object.keys(app.columns) }))
  });
  
  return applications;
};

/**
 * Extraire les blocs du XML
 */
const extractBlocks = (xmlDoc, applications) => {
  const blocks = {};
  
  // Créer la structure de base avec les 7 blocs POS
  const defaultBlocks = {
    indicators: {
      id: 'indicators',
      type: 'core_functions',
      title: 'Indicateurs de Pilotage',
      color: '#e6f7ff',
      gridArea: 'indicators',
      subBlocks: []
    },
    applications: {
      id: 'applications',
      type: 'applications',
      title: 'Applications',
      color: '#fff2e8',
      gridArea: 'applications',
      items: applications.map(app => ({
        id: app.id,
        name: app.name,
        color: app.color,
        description: app.description,
        ...app.columns // Ajouter les colonnes métier
      }))
    },
    core_functions: {
      id: 'core_functions',
      type: 'core_functions',
      title: 'Fonctions Clés',
      color: '#f6ffed',
      gridArea: 'core_functions',
      subBlocks: []
    },
    support_functions: {
      id: 'support_functions',
      type: 'support_functions',
      title: 'Fonctions Support',
      color: '#f9f0ff',
      gridArea: 'support_functions',
      subBlocks: []
    },
    exchanges: {
      id: 'exchanges',
      type: 'exchanges',
      title: 'Échanges',
      color: '#e6f7ff',
      gridArea: 'exchanges',
      subBlocks: []
    },
    reference_data: {
      id: 'reference_data',
      type: 'reference_data',
      title: 'Données de Référence',
      color: '#f6ffed',
      gridArea: 'reference_data',
      items: []
    },
    produced_data: {
      id: 'produced_data',
      type: 'produced_data',
      title: 'Données Produites',
      color: '#fff2e8',
      gridArea: 'produced_data',
      items: []
    }
  };
  
  // Copier les blocs par défaut
  Object.assign(blocks, defaultBlocks);
  
  // Extraire et remplacer avec les données du XML
  const blockNodes = xmlDoc.getElementsByTagName('block');
  
  for (let i = 0; i < blockNodes.length; i++) {
    const blockNode = blockNodes[i];
    const blockId = blockNode.getAttribute('id');
    const blockType = blockNode.getAttribute('type');
    
    if (blocks[blockId]) {
      // Mettre à jour le bloc existant
      blocks[blockId].title = blockNode.getAttribute('title') || blocks[blockId].title;
      blocks[blockId].color = blockNode.getAttribute('color') || blocks[blockId].color;
      
      // Traiter selon le type de bloc
      if (blockType === 'applications') {
        // Les applications sont déjà ajoutées ci-dessus
      } else if (blockType === 'core_functions' || blockType === 'support_functions' || blockType === 'exchanges') {
        // Pour les blocs fonctionnels, extraire les sous-blocs
        blocks[blockId].subBlocks = extractSubBlocks(blockNode);
      } else {
        // Pour les autres blocs, extraire les éléments génériques
        blocks[blockId].items = extractGenericItems(blockNode);
      }
    }
  }
  
  console.log('🏗️ Extracted blocks:', {
    blockCount: Object.keys(blocks).length,
    applicationCount: blocks.applications?.items?.length || 0,
    functionalBlocks: Object.values(blocks).filter(b => b.subBlocks).map(b => `${b.id}(${b.subBlocks?.length || 0})`)
  });
  
  return blocks;
};

/**
 * Extraire les sous-blocs d'un bloc fonctionnel
 */
const extractSubBlocks = (blockNode) => {
  const subBlocks = [];
  const subBlockNodes = blockNode.getElementsByTagName('subBlock');
  
  for (let i = 0; i < subBlockNodes.length; i++) {
    const subBlockNode = subBlockNodes[i];
    const subBlock = {
      id: subBlockNode.getAttribute('id'),
      title: subBlockNode.getAttribute('title'),
      functions: []
    };
    
    // Extraire les fonctions
    const functionNodes = subBlockNode.getElementsByTagName('function');
    for (let j = 0; j < functionNodes.length; j++) {
      const functionNode = functionNodes[j];
      const func = {
        id: functionNode.getAttribute('id'),
        title: functionNode.getAttribute('title'),
        associatedApps: []
      };
      
      // Extraire les applications associées - support des deux formats
      const appIdNodes = functionNode.getElementsByTagName('appId');
      for (let k = 0; k < appIdNodes.length; k++) {
        const appId = appIdNodes[k].textContent.trim();
        if (appId) {
          func.associatedApps.push(appId);
        }
      }
      
      // Support alternative pour le format avec associatedApps
      const associatedAppsNode = functionNode.getElementsByTagName('associatedApps')[0];
      if (associatedAppsNode) {
        const associatedAppIds = associatedAppsNode.getElementsByTagName('appId');
        for (let k = 0; k < associatedAppIds.length; k++) {
          const appId = associatedAppIds[k].textContent.trim();
          if (appId && !func.associatedApps.includes(appId)) {
            func.associatedApps.push(appId);
          }
        }
      }
      
      subBlock.functions.push(func);
    }
    
    subBlocks.push(subBlock);
  }
  
  console.log('🔧 Extracted sub-blocks:', subBlocks.length);
  return subBlocks;
};

/**
 * Extraire les éléments génériques d'un bloc (données de référence/produites)
 */
const extractGenericItems = (blockNode) => {
  const items = [];
  const itemNodes = blockNode.getElementsByTagName('item');
  
  for (let i = 0; i < itemNodes.length; i++) {
    const itemNode = itemNodes[i];
    const item = {
      id: itemNode.getAttribute('id'),
      title: itemNode.getAttribute('title'),
      description: itemNode.getAttribute('description') || ''
    };
    
    // Extraire les applications associées si présentes
    const associatedAppsNode = itemNode.getElementsByTagName('associatedApps')[0];
    if (associatedAppsNode) {
      item.associatedApps = [];
      const appIdNodes = associatedAppsNode.getElementsByTagName('appId');
      for (let j = 0; j < appIdNodes.length; j++) {
        const appId = appIdNodes[j].textContent.trim();
        if (appId) {
          item.associatedApps.push(appId);
        }
      }
    }
    
    items.push(item);
  }
  
  console.log('📦 Extracted generic items:', items.length);
  return items;
};

/**
 * Extraire les interconnexions du XML
 */
const extractInterconnections = (xmlDoc) => {
  const interconnections = [];
  const connectionNodes = xmlDoc.getElementsByTagName('connection');
  
  for (let i = 0; i < connectionNodes.length; i++) {
    const connectionNode = connectionNodes[i];
    const connection = {
      id: connectionNode.getAttribute('id'),
      from: connectionNode.getAttribute('from'),
      to: connectionNode.getAttribute('to'),
      type: connectionNode.getAttribute('type'),
      description: connectionNode.getAttribute('description') || ''
    };
    
    interconnections.push(connection);
  }
  
  console.log('🔗 Extracted interconnections:', interconnections.length);
  return interconnections;
};

/**
 * Extraire les liens manuels du XML
 */
const extractManualLinks = (xmlDoc) => {
  const manualLinks = [];
  const manualLinksNode = xmlDoc.getElementsByTagName('manualLinks')[0];
  
  if (manualLinksNode) {
    const linkNodes = manualLinksNode.getElementsByTagName('link');
    
    for (let i = 0; i < linkNodes.length; i++) {
      const linkNode = linkNodes[i];
      const link = {
        id: linkNode.getAttribute('id') || `manual-link-${i}`,
        source: linkNode.getAttribute('source'),
        target: linkNode.getAttribute('target'),
        weight: parseFloat(linkNode.getAttribute('weight')) || 0.5,
        description: linkNode.getAttribute('description') || '',
        manual: linkNode.getAttribute('manual') === 'true',
        createdAt: linkNode.getAttribute('createdAt') || new Date().toISOString()
      };
      
      if (link.source && link.target) {
        manualLinks.push(link);
      }
    }
  }
  
  console.log('🔗 Extracted manual links:', manualLinks.length);
  return manualLinks;
};

/**
 * Valider la structure XML
 */
export const validateXMLStructure = (xmlContent) => {
  try {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlContent, 'text/xml');
    
    // Vérifier les erreurs de parsing
    const parserError = xmlDoc.getElementsByTagName('parsererror')[0];
    if (parserError) {
      return { valid: false, error: 'Erreur de parsing XML: ' + parserError.textContent };
    }
    
    // Vérifier la présence de l'élément racine
    const rootNode = xmlDoc.getElementsByTagName('posProject')[0];
    if (!rootNode) {
      return { valid: false, error: 'Élément racine <posProject> manquant' };
    }
    
    // Vérifier la présence des sections principales
    const requiredSections = ['applications', 'blocks'];
    for (const section of requiredSections) {
      const sectionNode = xmlDoc.getElementsByTagName(section)[0];
      if (!sectionNode) {
        return { valid: false, error: `Section <${section}> manquante` };
      }
    }
    
    return { valid: true };
  } catch (error) {
    return { valid: false, error: error.message };
  }
};