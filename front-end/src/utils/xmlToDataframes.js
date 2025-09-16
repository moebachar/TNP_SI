/**
 * XML to DataFrames Converter
 * Converts XML project files into dataframes compatible with the backend API
 */

/**
 * Convert XML content to two DataFrames (apps and links) for API consumption
 * @param {string} xmlContent - Raw XML content
 * @returns {Object} Object containing apps and links arrays, plus metadata about missing columns
 */
export const convertXMLToDataFrames = (xmlContent) => {
  try {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlContent, 'text/xml');
    
    // Check for parsing errors
    const parserError = xmlDoc.getElementsByTagName('parsererror')[0];
    if (parserError) {
      throw new Error('XML parsing error: ' + parserError.textContent);
    }

    // Extract applications dataframe
    const appsArray = extractApplicationsDataFrame(xmlDoc);
    
    // Extract links dataframe (including manual links)
    const linksArray = extractLinksDataFrame(xmlDoc);
    
    // Analyze data completeness
    const dataCompleteness = analyzeDataCompleteness(appsArray);
    
    console.log('🔄 XML to DataFrames conversion:', {
      applications: appsArray.length,
      links: linksArray.length,
      missingColumns: dataCompleteness.missingColumns,
      completeness: dataCompleteness.completenessPercentage + '%'
    });

    return {
      apps: appsArray,
      links: linksArray,
      metadata: {
        source: 'XML Import',
        timestamp: new Date().toISOString(),
        dataCompleteness: dataCompleteness
      }
    };

  } catch (error) {
    console.error('❌ XML to DataFrames conversion failed:', error);
    throw new Error(`Conversion failed: ${error.message}`);
  }
};

/**
 * Extract applications and convert to dataframe format
 * @param {Document} xmlDoc - Parsed XML document
 * @returns {Array} Array of application objects in dataframe format
 */
const extractApplicationsDataFrame = (xmlDoc) => {
  const applications = [];
  const appNodes = xmlDoc.getElementsByTagName('application');
  
  for (let i = 0; i < appNodes.length; i++) {
    const appNode = appNodes[i];
    
    // Base application data
    const application = {
      nom_application: appNode.getAttribute('name') || `App_${i + 1}`,
      id: appNode.getAttribute('id') || `app-${i + 1}`,
      color: appNode.getAttribute('color') || '#1890ff',
      description: appNode.getAttribute('description') || ''
    };
    
    // Extract column data from XML
    const columnsNode = appNode.getElementsByTagName('columns')[0];
    if (columnsNode) {
      const columnNodes = columnsNode.getElementsByTagName('column');
      for (let j = 0; j < columnNodes.length; j++) {
        const columnNode = columnNodes[j];
        const columnName = columnNode.getAttribute('name');
        const columnValue = columnNode.getAttribute('value');
        if (columnName && columnValue) {
          application[columnName] = columnValue;
        }
      }
    }
    
    // Fill missing required columns with defaults
    fillMissingApplicationColumns(application, xmlDoc);
    
    applications.push(application);
  }
  
  return applications;
};

/**
 * Extract links (both interconnections and manual links) and convert to dataframe format
 * @param {Document} xmlDoc - Parsed XML document
 * @returns {Array} Array of link objects in dataframe format
 */
const extractLinksDataFrame = (xmlDoc) => {
  const links = [];
  
  // Extract interconnections (if any)
  const connectionNodes = xmlDoc.getElementsByTagName('connection');
  for (let i = 0; i < connectionNodes.length; i++) {
    const connectionNode = connectionNodes[i];
    const link = {
      source: connectionNode.getAttribute('from'),
      target: connectionNode.getAttribute('to'),
      weight: parseFloat(connectionNode.getAttribute('weight')) || 0.5,
      type: 'interconnection',
      description: connectionNode.getAttribute('description') || ''
    };
    
    if (link.source && link.target) {
      links.push(link);
    }
  }
  
  // Extract manual links
  const manualLinksNode = xmlDoc.getElementsByTagName('manualLinks')[0];
  if (manualLinksNode) {
    const linkNodes = manualLinksNode.getElementsByTagName('link');
    for (let i = 0; i < linkNodes.length; i++) {
      const linkNode = linkNodes[i];
      const link = {
        source: linkNode.getAttribute('source'),
        target: linkNode.getAttribute('target'),
        weight: parseFloat(linkNode.getAttribute('weight')) || 0.5,
        type: 'manual',
        description: linkNode.getAttribute('description') || '',
        manual: linkNode.getAttribute('manual') === 'true',
        createdAt: linkNode.getAttribute('createdAt')
      };
      
      if (link.source && link.target) {
        links.push(link);
      }
    }
  }
  
  return links;
};

/**
 * Fill missing application columns with reasonable defaults
 * @param {Object} application - Application object to fill
 * @param {Document} xmlDoc - XML document for function inference
 */
const fillMissingApplicationColumns = (application, xmlDoc = null) => {
  // Try to infer function from POS structure if not provided
  if ((!application.fonction || application.fonction === '') && xmlDoc) {
    application.fonction = inferFunctionFromXMLStructure(application, xmlDoc) || 'General';
  }

  const requiredColumns = {
    // Required for compatibility calculation (9 features)
    type_application: application.type_application || 'Application',
    architecture: application.architecture || 'Web',
    environnement: application.environnement || 'Production',
    technologie: application.technologie || 'Web',
    base_donnees: application.base_donnees || 'Unknown',
    protocoles_supportes: application.protocoles_supportes || 'HTTP',
    formats_donnees_supportes: application.formats_donnees_supportes || 'JSON',
    secteur_utilisation: application.secteur_utilisation || 'Général',
    fonction: application.fonction || 'General',
    
    // Additional common fields for API compatibility
    description_complete: application.description_complete || application.description || '',
    fonctionnalites_principales: application.fonctionnalites_principales || 'Standard functionality',
    target_users: application.target_users || 'Users',
    license_type: application.license_type || 'Unknown',
    integration_capabilities: application.integration_capabilities || 'Standard',
    sous_domaine: application.sous_domaine || 'General',
    mood: application.mood || 'business_enterprise'
  };
  
  // Apply defaults only for missing fields
  Object.keys(requiredColumns).forEach(key => {
    if (!application[key] || application[key] === '') {
      application[key] = requiredColumns[key];
    }
  });
};

/**
 * Infer application function from XML POS structure
 * @param {Object} application - Application object
 * @param {Document} xmlDoc - XML document
 * @returns {string|null} Inferred function or null
 */
const inferFunctionFromXMLStructure = (application, xmlDoc) => {
  const functionMappings = {
    'core_functions': 'Business Core',
    'support_functions': 'Business Support',
    'exchanges': 'Integration',
    'indicators': 'Performance Management'
  };

  // Search through all functional blocks
  const blockNodes = xmlDoc.getElementsByTagName('block');
  
  for (let i = 0; i < blockNodes.length; i++) {
    const blockNode = blockNodes[i];
    const blockType = blockNode.getAttribute('type');
    
    if (!functionMappings[blockType]) continue;
    
    // Search subBlocks and functions
    const subBlocks = blockNode.getElementsByTagName('subBlock');
    for (let j = 0; j < subBlocks.length; j++) {
      const subBlock = subBlocks[j];
      const functions = subBlock.getElementsByTagName('function');
      
      for (let k = 0; k < functions.length; k++) {
        const func = functions[k];
        const appIdNodes = func.getElementsByTagName('appId');
        
        for (let l = 0; l < appIdNodes.length; l++) {
          const appId = appIdNodes[l].textContent.trim();
          if (appId === application.id) {
            // Found the application, return the function mapping
            return functionMappings[blockType];
          }
        }
      }
    }
  }
  
  return null;
};

/**
 * Analyze data completeness for applications
 * @param {Array} applications - Array of application objects
 * @returns {Object} Completeness analysis
 */
const analyzeDataCompleteness = (applications) => {
  if (applications.length === 0) {
    return {
      completenessPercentage: 0,
      missingColumns: [],
      warnings: ['No applications found in XML']
    };
  }
  
  const requiredColumns = [
    'nom_application', 'type_application', 'architecture', 'environnement',
    'technologie', 'base_donnees', 'protocoles_supportes',
    'formats_donnees_supportes', 'secteur_utilisation', 'fonction'
  ];
  
  const missingColumns = [];
  const warnings = [];
  let totalFields = 0;
  let providedFields = 0;
  
  // Check first application as sample
  const sampleApp = applications[0];
  
  requiredColumns.forEach(column => {
    totalFields++;
    
    if (sampleApp[column] && sampleApp[column] !== 'Unknown' && 
        sampleApp[column] !== 'HTTP' && sampleApp[column] !== 'JSON' &&
        sampleApp[column] !== 'Général' && sampleApp[column] !== 'General') {
      providedFields++;
    } else {
      missingColumns.push(column);
    }
  });
  
  // Check for specific missing critical columns
  const criticalMissing = ['base_donnees', 'protocoles_supportes', 'formats_donnees_supportes', 'fonction']
    .filter(col => missingColumns.includes(col));
  
  if (criticalMissing.length > 0) {
    warnings.push(
      `Critical columns missing for compatibility calculation: ${criticalMissing.join(', ')}. ` +
      `Using defaults may reduce API prediction accuracy.`
    );
  }
  
  const completenessPercentage = Math.round((providedFields / totalFields) * 100);
  
  return {
    completenessPercentage,
    missingColumns,
    criticalMissingColumns: criticalMissing,
    warnings,
    providedColumns: requiredColumns.filter(col => !missingColumns.includes(col))
  };
};

/**
 * Read XML file from file path and convert to DataFrames
 * @param {string} xmlFilePath - Path to XML file (for file system reading)
 * @returns {Promise<Object>} Promise resolving to dataframes
 */
export const convertXMLFileToDataFrames = async (xmlFilePath) => {
  try {
    // Note: This would need to be implemented with a file reading mechanism
    // depending on the environment (Node.js vs browser)
    throw new Error('File reading not implemented in browser environment. Use convertXMLToDataFrames with XML content string instead.');
  } catch (error) {
    throw new Error(`File reading failed: ${error.message}`);
  }
};

/**
 * Get sample structure for expected dataframes
 * @returns {Object} Sample structure showing expected format
 */
export const getSampleDataFrameStructure = () => {
  return {
    apps: {
      description: "Applications dataframe with required columns for API compatibility",
      required_columns: [
        'nom_application',      // Application name (key)
        'type_application',     // Application type
        'architecture',         // Architecture type
        'environnement',        // Environment
        'technologie',          // Technology stack
        'base_donnees',         // Database type
        'protocoles_supportes', // Supported protocols
        'formats_donnees_supportes', // Supported data formats
        'secteur_utilisation',  // Usage sector
        'fonction'              // Function/role
      ],
      optional_columns: [
        'description_complete',
        'fonctionnalites_principales',
        'target_users',
        'license_type',
        'integration_capabilities',
        'sous_domaine',
        'mood'
      ],
      sample: {
        nom_application: "MOODLE",
        type_application: "LMS",
        architecture: "Web",
        environnement: "Production",
        technologie: "PHP|MySQL",
        base_donnees: "MySQL",
        protocoles_supportes: "HTTP|HTTPS|LDAP",
        formats_donnees_supportes: "HTML|JSON|XML|SCORM",
        secteur_utilisation: "Education",
        fonction: "Education"
      }
    },
    links: {
      description: "Links dataframe with source, target, and weight",
      required_columns: [
        'source',    // Source application name
        'target',    // Target application name
        'weight'     // Link weight (0.0 to 1.0)
      ],
      optional_columns: [
        'type',
        'description',
        'manual',
        'createdAt'
      ],
      sample: {
        source: "MOODLE",
        target: "LDAP",
        weight: 0.8,
        type: "manual",
        description: "Authentication integration"
      }
    }
  };
};