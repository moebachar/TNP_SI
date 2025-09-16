/**
 * Clean diagram data structure
 * Separates content from presentation logic
 */

export const BLOCK_TYPES = {
  INDICATORS: 'indicators',
  APPLICATIONS: 'applications', 
  CORE_FUNCTIONS: 'core_functions',
  SUPPORT_FUNCTIONS: 'support_functions',
  EXCHANGES: 'exchanges',
  REFERENCE_DATA: 'reference_data',
  PRODUCED_DATA: 'produced_data'
};

export const DIAGRAM_STRUCTURE = {
  /**
   * Grid layout definition - 6 columns, 4 rows
   * Each cell can contain a block
   */
  gridLayout: {
    columns: 6,
    rows: 4,
    areas: [
      // Row 1 (spans 3 rows)
      ['indicators', 'core_functions', 'core_functions', 'core_functions', 'reference_data', 'reference_data'],
      ['indicators', 'core_functions', 'core_functions', 'core_functions', 'reference_data', 'reference_data'],
      ['indicators', 'support_functions', 'support_functions', 'support_functions', 'produced_data', 'produced_data'],
      // Row 4
      ['applications', 'exchanges', 'exchanges', 'exchanges', 'produced_data', 'produced_data']
    ]
  },

  /**
   * Block definitions with content
   */
  blocks: {
    indicators: {
      id: 'indicators',
      type: BLOCK_TYPES.INDICATORS,
      title: 'Indicateurs de pilotage',
      color: '#e6f7ff',
      gridArea: 'indicators',
      items: []
    },
    
    applications: {
      id: 'applications',
      type: BLOCK_TYPES.APPLICATIONS,
      title: 'Applications',
      color: '#fff2e8', 
      gridArea: 'applications',
      items: [] // Array of applications
    },
    
    core_functions: {
      id: 'core_functions',
      type: BLOCK_TYPES.CORE_FUNCTIONS,
      title: 'Fonctions clés / cœurs de métier',
      color: '#f6ffed',
      gridArea: 'core_functions',
      subBlocks: [] // Array of sub-blocks with functions
    },
    
    support_functions: {
      id: 'support_functions', 
      type: BLOCK_TYPES.SUPPORT_FUNCTIONS,
      title: 'Fonctions support',
      color: '#f9f0ff',
      gridArea: 'support_functions',
      subBlocks: []
    },
    
    exchanges: {
      id: 'exchanges',
      type: BLOCK_TYPES.EXCHANGES,
      title: 'Échanges',
      color: '#e6f7ff',
      gridArea: 'exchanges',
      subBlocks: [] // Changed from items to subBlocks like functional blocks
    },
    
    reference_data: {
      id: 'reference_data',
      type: BLOCK_TYPES.REFERENCE_DATA,
      title: 'Données de référence',
      color: '#f6ffed',
      gridArea: 'reference_data',
      items: []
    },
    
    produced_data: {
      id: 'produced_data',
      type: BLOCK_TYPES.PRODUCED_DATA,
      title: 'Données produites', 
      color: '#fff2e8',
      gridArea: 'produced_data',
      items: []
    }
  }
};

/**
 * Sample data structure for a complete diagram
 */
export const createEmptyDiagram = () => ({
  id: `diagram-${Date.now()}`,
  title: 'Nouveau Diagramme POS',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  structure: JSON.parse(JSON.stringify(DIAGRAM_STRUCTURE)) // Deep copy
});

/**
 * Helper functions for data manipulation
 */
export const DiagramHelpers = {
  /**
   * Add sub-block to a functional block
   */
  addSubBlock(diagram, blockId, subBlock) {
    const block = diagram.structure.blocks[blockId];
    if (block && block.subBlocks) {
      block.subBlocks.push({
        id: `sub-${Date.now()}`,
        title: subBlock.title,
        functions: [],
        ...subBlock
      });
    }
    return diagram;
  },

  /**
   * Add function to a sub-block
   */
  addFunction(diagram, blockId, subBlockId, functionData) {
    const block = diagram.structure.blocks[blockId];
    if (block && block.subBlocks) {
      const subBlock = block.subBlocks.find(sb => sb.id === subBlockId);
      if (subBlock) {
        subBlock.functions.push({
          id: `func-${Date.now()}`,
          title: functionData.title,
          associatedApps: functionData.associatedApps || [],
          ...functionData
        });
      }
    }
    return diagram;
  },

  /**
   * Add application
   */
  addApplication(diagram, application) {
    const block = diagram.structure.blocks.applications;
    block.items.push({
      id: `app-${Date.now()}`,
      ...application
    });
    return diagram;
  },

  /**
   * Get block by ID
   */
  getBlock(diagram, blockId) {
    return diagram.structure.blocks[blockId];
  },

  /**
   * Update block
   */
  updateBlock(diagram, blockId, updates) {
    const block = diagram.structure.blocks[blockId];
    if (block) {
      Object.assign(block, updates);
    }
    return diagram;
  }
};