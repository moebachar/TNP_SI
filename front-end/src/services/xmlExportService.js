/**
 * Service d'export XML pour le nouveau format POS (contenu métier uniquement)
 */

/**
 * Exporter un diagramme FlexDiagram vers XML avec les liens manuels
 */
export const exportDiagramToXML = (diagram, manualLinks = []) => {
  try {
    const xmlContent = generateXMLContent(diagram, manualLinks);
    return xmlContent;
  } catch (error) {
    console.error('❌ XML Export failed:', error);
    throw error;
  }
};

/**
 * Générer le contenu XML
 */
const generateXMLContent = (diagram, manualLinks = []) => {
  const { title, metadata, structure, interconnections = [] } = diagram;
  
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
  xml += '<posProject>\n';
  
  // Métadonnées
  xml += '  <metadata>\n';
  xml += `    <name>${escapeXML(title || 'Diagramme POS')}</name>\n`;
  xml += `    <description>${escapeXML(metadata?.description || 'Architecture POS - Données métier uniquement')}</description>\n`;
  xml += `    <version>3.0</version>\n`;
  xml += `    <created>${diagram.createdAt || new Date().toISOString()}</created>\n`;
  xml += `    <lastModified>${diagram.updatedAt || new Date().toISOString()}</lastModified>\n`;
  xml += `    <author>${escapeXML(metadata?.author || 'Utilisateur Claude Code')}</author>\n`;
  xml += `    <domain>${escapeXML(metadata?.domain || 'general')}</domain>\n`;
  xml += '  </metadata>\n\n';
  
  // Applications
  xml += '  <!-- Applications avec leurs colonnes métier -->\n';
  xml += '  <applications>\n';
  const applications = structure.blocks.applications?.items || [];
  applications.forEach(app => {
    xml += `    <application id="${app.id}" name="${escapeXML(app.name)}" color="${app.color}" description="${escapeXML(app.description || '')}">\n`;
    
    // Extraire les données complètes selon le type d'application
    let fullAppData = extractFullApplicationData(app, structure);
    
    // Colonnes métier
    xml += '      <columns>\n';
    Object.entries(fullAppData).forEach(([columnName, columnValue]) => {
      xml += `        <column name="${columnName}" value="${escapeXML(columnValue)}"/>\n`;
    });
    xml += '      </columns>\n';
    
    xml += '    </application>\n';
  });
  xml += '  </applications>\n\n';
  
  // Blocs
  xml += '  <!-- Structure des blocs avec contenu métier -->\n';
  xml += '  <blocks>\n';
  
  Object.entries(structure.blocks).forEach(([blockId, block]) => {
    xml += `    <block id="${blockId}" title="${escapeXML(block.title)}" type="${block.type}" color="${block.color}">\n`;
    
    if (block.type === 'applications') {
      xml += '      <items>\n';
      xml += '        <!-- Applications seront automatiquement peuplées depuis la section applications -->\n';
      xml += '      </items>\n';
    } else if (['core_functions', 'support_functions', 'exchanges'].includes(block.type)) {
      // Blocs fonctionnels
      xml += '      <subBlocks>\n';
      (block.subBlocks || []).forEach(subBlock => {
        xml += `        <subBlock id="${subBlock.id}" title="${escapeXML(subBlock.title)}">\n`;
        xml += '          <functions>\n';
        
        (subBlock.functions || []).forEach(func => {
          xml += `            <function id="${func.id}" title="${escapeXML(func.title)}">\n`;
          
          if (func.associatedApps && func.associatedApps.length > 0) {
            xml += '              <associatedApps>\n';
            func.associatedApps.forEach(appId => {
              xml += `                <appId>${appId}</appId>\n`;
            });
            xml += '              </associatedApps>\n';
          }
          
          xml += '            </function>\n';
        });
        
        xml += '          </functions>\n';
        xml += '        </subBlock>\n';
      });
      xml += '      </subBlocks>\n';
    } else {
      // Blocs génériques (indicateurs, données)
      xml += '      <items>\n';
      (block.items || []).forEach(item => {
        xml += `        <item id="${item.id}" title="${escapeXML(item.title)}" description="${escapeXML(item.description || '')}"/>\n`;
      });
      xml += '      </items>\n';
    }
    
    xml += '    </block>\n\n';
  });
  
  xml += '  </blocks>\n\n';
  
  // Interconnexions
  if (interconnections && interconnections.length > 0) {
    xml += '  <!-- Interconnexions entre applications -->\n';
    xml += '  <interconnections>\n';
    
    interconnections.forEach(connection => {
      xml += `    <connection id="${connection.id}" from="${connection.from}" to="${connection.to}" type="${connection.type}" description="${escapeXML(connection.description || '')}"/>\n`;
    });
    
    xml += '  </interconnections>\n';
  }
  
  // Liens manuels
  if (manualLinks && manualLinks.length > 0) {
    xml += '\n  <!-- Liens d\'intégration manuels créés par l\'utilisateur -->\n';
    xml += '  <manualLinks>\n';
    
    manualLinks.forEach(link => {
      xml += `    <link id="${link.id}" source="${escapeXML(link.source)}" target="${escapeXML(link.target)}" weight="${link.weight}" description="${escapeXML(link.description || '')}" manual="${link.manual || false}" createdAt="${link.createdAt || new Date().toISOString()}"/>\n`;
    });
    
    xml += '  </manualLinks>\n';
  }
  
  xml += '</posProject>';
  
  return xml;
};

/**
 * Extraire les données complètes d'une application selon son type
 */
const extractFullApplicationData = (app, structure) => {
  // Cas 1: Application personnalisée avec fullData
  if (app.isCustom && app.fullData) {
    return {
      ...createDefaultColumns(),
      ...app.fullData
    };
  }
  
  // Cas 2: Application de base de données avec originalData
  if (app.originalData) {
    return {
      ...createDefaultColumns(),
      type_application: app.originalData.type_application || 'Application',
      architecture: app.originalData.architecture || 'Web', 
      environnement: app.originalData.environnement || 'Production',
      technologie: app.originalData.technologie || 'Web',
      secteur_utilisation: app.originalData.secteur_utilisation || 'Général',
      base_donnees: app.originalData.base_donnees || 'Unknown',
      protocoles_supportes: app.originalData.protocoles_supportes || 'HTTP',
      formats_donnees_supportes: app.originalData.formats_donnees_supportes || 'JSON',
      fonction: inferFunctionFromPOS(app, structure) || app.originalData.fonction || 'General'
    };
  }
  
  // Cas 3: Application existante avec colonnes
  if (app.columns) {
    return {
      ...createDefaultColumns(),
      ...app.columns,
      fonction: inferFunctionFromPOS(app, structure) || app.columns.fonction || 'General'
    };
  }
  
  // Cas 4: Données par défaut avec inférence de fonction
  const defaults = createDefaultColumns();
  defaults.fonction = inferFunctionFromPOS(app, structure) || 'General';
  return defaults;
};

/**
 * Inférer la fonction d'une application depuis sa position dans les blocs POS
 */
const inferFunctionFromPOS = (app, structure) => {
  if (!structure || !structure.blocks) return null;
  
  const functionMappings = {
    'core_functions': 'Business Core',
    'support_functions': 'Business Support', 
    'exchanges': 'Integration',
    'applications': 'Application Platform'
  };
  
  // Parcourir tous les blocs fonctionnels pour trouver l'application
  for (const [blockId, block] of Object.entries(structure.blocks)) {
    if (!block.subBlocks) continue;
    
    for (const subBlock of block.subBlocks) {
      if (!subBlock.functions) continue;
      
      for (const func of subBlock.functions) {
        if (func.associatedApps && func.associatedApps.includes(app.id)) {
          // Priorité: core > support > exchanges
          if (blockId === 'core_functions') return 'Business Core';
          if (blockId === 'support_functions') return 'Business Support';
          if (blockId === 'exchanges') return 'Integration';
        }
      }
    }
  }
  
  return null;
};

/**
 * Créer des colonnes par défaut pour une application
 */
const createDefaultColumns = (app) => {
  return {
    type_application: 'Application',
    architecture: 'Web',
    environnement: 'Production',
    technologie: 'Web',
    secteur_utilisation: 'Général',
    base_donnees: 'Unknown',
    protocoles_supportes: 'HTTP',
    formats_donnees_supportes: 'JSON',
    fonction: 'General'
  };
};

/**
 * Vérifier si l'application a des colonnes métier
 */
const hasMetierColumns = (app) => {
  const metierFields = [
    'type_application', 'architecture', 'environnement', 'technologie', 
    'secteur_utilisation', 'base_donnees', 'protocoles_supportes', 
    'formats_donnees_supportes', 'fonction'
  ];
  return metierFields.some(field => app.hasOwnProperty(field));
};

/**
 * Échapper les caractères XML
 */
const escapeXML = (str) => {
  if (!str) return '';
  return str.toString()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

/**
 * Télécharger le fichier XML
 */
export const downloadXMLFile = (xmlContent, filename) => {
  try {
    const blob = new Blob([xmlContent], { type: 'application/xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    console.log('📤 XML file downloaded:', filename);
  } catch (error) {
    console.error('❌ XML download failed:', error);
    throw error;
  }
};