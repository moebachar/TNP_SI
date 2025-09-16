/**
 * XML Parser utilities for POS project files
 * Handles loading and parsing of XML project files into application state
 */

/**
 * Parse XML string into a POS project object
 * @param {string} xmlString - Raw XML content
 * @returns {Object} Parsed project data with metadata, blocks, and applications
 */
export const parseXmlProject = (xmlString) => {
  try {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlString, "text/xml");
    
    // Check for parsing errors
    const parserError = xmlDoc.querySelector("parsererror");
    if (parserError) {
      throw new Error(`XML parsing error: ${parserError.textContent}`);
    }

    const projectElement = xmlDoc.querySelector("posProject");
    if (!projectElement) {
      throw new Error("Invalid XML format: posProject root element not found");
    }

    // Parse metadata
    const metadata = parseMetadata(xmlDoc);
    
    // Parse blocks
    const blocks = parseBlocks(xmlDoc);
    
    // Parse applications
    const applications = parseApplications(xmlDoc);

    return {
      metadata,
      blocks,
      applications,
      loadedAt: new Date().toISOString()
    };

  } catch (error) {
    console.error("Error parsing XML project:", error);
    throw new Error(`Failed to parse XML project: ${error.message}`);
  }
};

/**
 * Parse metadata section from XML
 * @param {Document} xmlDoc - Parsed XML document
 * @returns {Object} Project metadata
 */
const parseMetadata = (xmlDoc) => {
  const metadataElement = xmlDoc.querySelector("metadata");
  if (!metadataElement) return {};

  return {
    name: getElementText(metadataElement, "name") || "Projet sans nom",
    description: getElementText(metadataElement, "description") || "",
    version: getElementText(metadataElement, "version") || "1.0",
    created: getElementText(metadataElement, "created") || new Date().toISOString(),
    lastModified: getElementText(metadataElement, "lastModified") || new Date().toISOString(),
    author: getElementText(metadataElement, "author") || "Inconnu",
    domain: getElementText(metadataElement, "domain") || "mixed"
  };
};

/**
 * Parse blocks section from XML
 * @param {Document} xmlDoc - Parsed XML document
 * @returns {Array} Array of block objects
 */
const parseBlocks = (xmlDoc) => {
  const blocksElement = xmlDoc.querySelector("blocks");
  if (!blocksElement) return [];

  const blockElements = blocksElement.querySelectorAll("block");
  return Array.from(blockElements).map(blockElement => {
    const block = {
      id: blockElement.getAttribute("id"),
      title: blockElement.getAttribute("title"),
      type: blockElement.getAttribute("id"), // Use id as type for consistency
      position: {
        x: parseFloat(blockElement.getAttribute("x")) || 0,
        y: parseFloat(blockElement.getAttribute("y")) || 0
      },
      size: {
        width: parseFloat(blockElement.getAttribute("width")) || 200,
        height: parseFloat(blockElement.getAttribute("height")) || 150
      },
      // Also include direct width/height for compatibility
      width: parseFloat(blockElement.getAttribute("width")) || 200,
      height: parseFloat(blockElement.getAttribute("height")) || 150,
      x: parseFloat(blockElement.getAttribute("x")) || 0,
      y: parseFloat(blockElement.getAttribute("y")) || 0,
      color: blockElement.getAttribute("color") || "#e0e0e0",
      isEmpty: blockElement.getAttribute("isEmpty") === "true",
      subBlocks: [],
      applications: [] // Add applications array for compatibility
    };

    // Parse sub-blocks
    const subBlocksElement = blockElement.querySelector("subBlocks");
    if (subBlocksElement) {
      const subBlockElements = subBlocksElement.querySelectorAll("subBlock");
      block.subBlocks = Array.from(subBlockElements).map(subBlockElement => {
        const subBlock = {
          id: subBlockElement.getAttribute("id"),
          title: subBlockElement.getAttribute("title"),
          width: parseFloat(subBlockElement.getAttribute("width")) || 200,
          height: parseFloat(subBlockElement.getAttribute("height")) || 100,
          position: {
            x: parseFloat(subBlockElement.getAttribute("x")) || 0,
            y: parseFloat(subBlockElement.getAttribute("y")) || 0
          },
          functions: [],
          applications: []
        };

        // Parse functions within sub-block
        const functionsElement = subBlockElement.querySelector("functions");
        if (functionsElement) {
          const functionElements = functionsElement.querySelectorAll("function");
          subBlock.functions = Array.from(functionElements).map(funcElement => {
            const func = {
              id: funcElement.getAttribute("id"),
              title: funcElement.getAttribute("title"),
              associatedApps: []
            };

            // Parse associated apps
            const associatedAppsElement = funcElement.querySelector("associatedApps");
            if (associatedAppsElement) {
              const appIdElements = associatedAppsElement.querySelectorAll("appId");
              func.associatedApps = Array.from(appIdElements).map(el => el.textContent);
            }

            return func;
          });
        }

        return subBlock;
      });
    }

    // Mark block as not empty if it has sub-blocks
    if (block.subBlocks.length > 0) {
      block.isEmpty = false;
    }

    return block;
  });
};

/**
 * Parse applications section from XML
 * @param {Document} xmlDoc - Parsed XML document
 * @returns {Array} Array of application objects
 */
const parseApplications = (xmlDoc) => {
  const applicationsElement = xmlDoc.querySelector("applications");
  if (!applicationsElement) return [];

  const appElements = applicationsElement.querySelectorAll("application");
  return Array.from(appElements).map(appElement => ({
    id: appElement.getAttribute("id"),
    name: appElement.getAttribute("name"),
    color: appElement.getAttribute("color") || "#2196f3",
    description: appElement.getAttribute("description") || ""
  }));
};

/**
 * Helper function to get text content from XML element
 * @param {Element} parentElement - Parent XML element
 * @param {string} tagName - Tag name to search for
 * @returns {string|null} Text content or null if not found
 */
const getElementText = (parentElement, tagName) => {
  const element = parentElement.querySelector(tagName);
  return element ? element.textContent.trim() : null;
};

/**
 * Validate XML project structure
 * @param {Object} projectData - Parsed project data
 * @returns {Object} Validation result with isValid flag and errors array
 */
export const validateProject = (projectData) => {
  const errors = [];

  // Check required metadata
  if (!projectData.metadata?.name) {
    errors.push("Project name is required");
  }

  // Check blocks structure
  if (!Array.isArray(projectData.blocks)) {
    errors.push("Blocks must be an array");
  } else {
    projectData.blocks.forEach((block, index) => {
      if (!block.id) errors.push(`Block at index ${index} missing id`);
      if (!block.title) errors.push(`Block at index ${index} missing title`);
    });
  }

  // Check applications structure
  if (!Array.isArray(projectData.applications)) {
    errors.push("Applications must be an array");
  } else {
    projectData.applications.forEach((app, index) => {
      if (!app.id) errors.push(`Application at index ${index} missing id`);
      if (!app.name) errors.push(`Application at index ${index} missing name`);
    });
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};

/**
 * Load project from file
 * @param {File} file - File object from input[type="file"]
 * @returns {Promise<Object>} Promise resolving to parsed project data
 */
export const loadProjectFromFile = (file) => {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error("No file provided"));
      return;
    }

    if (!file.name.toLowerCase().endsWith('.xml')) {
      reject(new Error("File must be an XML file"));
      return;
    }

    const reader = new FileReader();

    reader.onload = (event) => {
      try {
        const xmlString = event.target.result;
        const projectData = parseXmlProject(xmlString);
        
        // Validate the parsed data
        const validation = validateProject(projectData);
        if (!validation.isValid) {
          reject(new Error(`Project validation failed: ${validation.errors.join(', ')}`));
          return;
        }

        resolve(projectData);
      } catch (error) {
        reject(error);
      }
    };

    reader.onerror = () => {
      reject(new Error("Failed to read file"));
    };

    reader.readAsText(file, 'utf-8');
  });
};

/**
 * Export project to XML string
 * @param {Object} projectData - Project data to export
 * @returns {string} XML string
 */
export const exportProjectToXml = (projectData) => {
  const { metadata, blocks, applications } = projectData;

  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<posProject>\n';

  // Metadata section
  xml += '  <metadata>\n';
  xml += `    <name>${escapeXml(metadata.name || '')}</name>\n`;
  xml += `    <description>${escapeXml(metadata.description || '')}</description>\n`;
  xml += `    <version>${escapeXml(metadata.version || '1.0')}</version>\n`;
  xml += `    <created>${metadata.created || new Date().toISOString()}</created>\n`;
  xml += `    <lastModified>${new Date().toISOString()}</lastModified>\n`;
  xml += `    <author>${escapeXml(metadata.author || '')}</author>\n`;
  xml += `    <domain>${escapeXml(metadata.domain || 'mixed')}</domain>\n`;
  xml += '  </metadata>\n\n';

  // Blocks section
  xml += '  <blocks>\n';
  blocks.forEach(block => {
    xml += `    <block id="${escapeXml(block.id)}" title="${escapeXml(block.title)}" `;
    xml += `x="${block.position?.x || block.x || 0}" y="${block.position?.y || block.y || 0}" `;
    xml += `width="${block.size?.width || block.width || 200}" height="${block.size?.height || block.height || 150}" `;
    xml += `color="${block.color || '#e0e0e0'}" isEmpty="${block.isEmpty || false}">\n`;

    if (block.subBlocks && block.subBlocks.length > 0) {
      xml += '      <subBlocks>\n';
      block.subBlocks.forEach(subBlock => {
        xml += `        <subBlock id="${escapeXml(subBlock.id)}" title="${escapeXml(subBlock.title)}" `;
        xml += `width="${subBlock.width || 200}" height="${subBlock.height || 100}" `;
        xml += `x="${subBlock.position?.x || 0}" y="${subBlock.position?.y || 0}">\n`;

        if (subBlock.functions && subBlock.functions.length > 0) {
          xml += '          <functions>\n';
          subBlock.functions.forEach(func => {
            xml += `            <function id="${escapeXml(func.id)}" title="${escapeXml(func.title)}">\n`;
            if (func.associatedApps && func.associatedApps.length > 0) {
              xml += '              <associatedApps>\n';
              func.associatedApps.forEach(appId => {
                xml += `                <appId>${escapeXml(appId)}</appId>\n`;
              });
              xml += '              </associatedApps>\n';
            }
            xml += '            </function>\n';
          });
          xml += '          </functions>\n';
        }

        xml += '        </subBlock>\n';
      });
      xml += '      </subBlocks>\n';
    } else {
      xml += '      <subBlocks></subBlocks>\n';
    }

    xml += '    </block>\n\n';
  });
  xml += '  </blocks>\n\n';

  // Applications section
  xml += '  <applications>\n';
  applications.forEach(app => {
    xml += `    <application id="${escapeXml(app.id)}" name="${escapeXml(app.name)}" `;
    xml += `color="${app.color || '#2196f3'}" description="${escapeXml(app.description || '')}"/>\n`;
  });
  xml += '  </applications>\n';

  xml += '</posProject>';

  return xml;
};

/**
 * Escape XML special characters
 * @param {string} str - String to escape
 * @returns {string} Escaped string
 */
const escapeXml = (str) => {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};