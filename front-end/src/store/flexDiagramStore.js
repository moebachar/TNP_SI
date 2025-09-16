import { create } from "zustand";
import { createEmptyDiagram, DiagramHelpers } from "../types/diagramTypes";

/**
 * Clean Zustand store for the new Flex Diagram
 * Much simpler than the old React Flow store
 */
export const useFlexDiagramStore = create((set, get) => ({
  // State
  diagram: null,
  applications: [], // Global applications list
  links: [], // Global links list for manual integrations
  selectedSubBlock: null,
  isLoading: false,
  error: null,
  currentFilePath: null, // Track current file path for save functionality
  
  // Prediction states - persist between navigations
  applicationPredictions: null,
  linkPredictions: null,
  anomalyResults: null,
  predictionErrors: {
    applications: null,
    links: null,
    anomalies: null
  },
  predictionLoading: {
    applications: false,
    links: false,
    anomalies: false
  },

  // Actions
  setLoading: (loading) => set({ isLoading: loading }),
  setError: (error) => set({ error }),
  clearError: () => set({ error: null }),
  setCurrentFilePath: (filePath) => set({ currentFilePath: filePath }),
  clearCurrentFilePath: () => set({ currentFilePath: null }),

  // Prediction actions
  setApplicationPredictions: (predictions) => set({ applicationPredictions: predictions }),
  setLinkPredictions: (predictions) => set({ linkPredictions: predictions }),
  setAnomalyResults: (results) => set({ anomalyResults: results }),
  clearApplicationPredictions: () => set({ applicationPredictions: null }),
  clearLinkPredictions: () => set({ linkPredictions: null }),
  clearAnomalyResults: () => set({ anomalyResults: null }),
  
  setPredictionLoading: (type, loading) => set((state) => ({
    predictionLoading: { ...state.predictionLoading, [type]: loading }
  })),
  
  setPredictionError: (type, error) => set((state) => ({
    predictionErrors: { ...state.predictionErrors, [type]: error }
  })),
  
  clearPredictionError: (type) => set((state) => ({
    predictionErrors: { ...state.predictionErrors, [type]: null }
  })),

  // Initialize empty diagram
  initializeEmptyDiagram: () => {
    const emptyDiagram = createEmptyDiagram();
    set({ diagram: emptyDiagram });
    return emptyDiagram;
  },

  // Load diagram from data
  loadDiagram: (diagramData) => {
    const state = get();
    // Preserve existing manual links and merge with imported ones
    const existingLinks = state.links || [];
    const importedLinks = diagramData.manualLinks || [];
    
    // Merge links, avoiding duplicates based on source+target combination
    const allLinks = [...existingLinks];
    importedLinks.forEach(importedLink => {
      const isDuplicate = existingLinks.some(existing => 
        existing.source === importedLink.source && existing.target === importedLink.target
      );
      if (!isDuplicate) {
        allLinks.push(importedLink);
      }
    });
    
    // Remove manualLinks from diagram to avoid duplication - links live only in store.links
    const cleanDiagram = { ...diagramData };
    delete cleanDiagram.manualLinks;
    
    set({ 
      diagram: cleanDiagram,
      links: allLinks
    });
  },

  // Update entire diagram
  updateDiagram: (updatedDiagram) => {
    const updated = {
      ...updatedDiagram,
      updatedAt: new Date().toISOString()
    };
    set({ diagram: updated });
  },

  // Add sub-block to functional block
  addSubBlock: (blockId, subBlockData) => {
    const state = get();
    if (!state.diagram) return;

    const updatedDiagram = DiagramHelpers.addSubBlock(
      { ...state.diagram },
      blockId,
      subBlockData
    );
    
    state.updateDiagram(updatedDiagram);
  },

  // Add function to sub-block
  addFunction: (blockId, subBlockId, functionData) => {
    const state = get();
    if (!state.diagram) return;

    const updatedDiagram = DiagramHelpers.addFunction(
      { ...state.diagram },
      blockId,
      subBlockId,
      functionData
    );

    state.updateDiagram(updatedDiagram);
  },

  // Add application to applications block
  addApplication: (applicationData) => {
    const state = get();
    if (!state.diagram) return;

    const updatedDiagram = DiagramHelpers.addApplication(
      { ...state.diagram },
      applicationData
    );

    // Also add to global applications list
    set({ 
      applications: [...state.applications, { id: `app-${Date.now()}`, ...applicationData }]
    });

    state.updateDiagram(updatedDiagram);
  },

  // Add link to global links list
  addLink: (linkData) => {
    const state = get();
    const newLink = {
      id: linkData.id || `link-${Date.now()}`,
      source: linkData.source,
      target: linkData.target,
      weight: linkData.weight,
      description: linkData.description || '',
      manual: linkData.manual || false,
      createdAt: new Date().toISOString(),
      ...linkData
    };

    set({ 
      links: [...state.links, newLink]
    });

    return newLink;
  },

  // Remove link from global links list
  removeLink: (linkId) => {
    const state = get();
    set({ 
      links: state.links.filter(link => link.id !== linkId)
    });
  },

  // Update link
  updateLink: (linkId, updates) => {
    const state = get();
    const linkIndex = state.links.findIndex(link => link.id === linkId);
    if (linkIndex !== -1) {
      const updatedLinks = [...state.links];
      updatedLinks[linkIndex] = { ...updatedLinks[linkIndex], ...updates };
      set({ links: updatedLinks });
    }
  },

  // Get links for specific applications
  getLinksForApp: (appName) => {
    const state = get();
    return state.links.filter(link => 
      link.source === appName || link.target === appName
    );
  },

  // Update block
  updateBlock: (blockId, updates) => {
    const state = get();
    if (!state.diagram) return;

    const updatedDiagram = DiagramHelpers.updateBlock(
      { ...state.diagram },
      blockId,
      updates
    );

    state.updateDiagram(updatedDiagram);
  },

  // Update sub-block
  updateSubBlock: (blockId, subBlockId, updates) => {
    const state = get();
    if (!state.diagram) return;

    const block = state.diagram.structure.blocks[blockId];
    if (block && block.subBlocks) {
      const subBlockIndex = block.subBlocks.findIndex(sb => sb.id === subBlockId);
      if (subBlockIndex !== -1) {
        const updatedDiagram = { ...state.diagram };
        updatedDiagram.structure.blocks[blockId].subBlocks[subBlockIndex] = {
          ...block.subBlocks[subBlockIndex],
          ...updates
        };
        
        state.updateDiagram(updatedDiagram);
      }
    }
  },

  // Update function
  updateFunction: (blockId, subBlockId, functionId, updates) => {
    const state = get();
    if (!state.diagram) return;

    const block = state.diagram.structure.blocks[blockId];
    if (block && block.subBlocks) {
      const subBlock = block.subBlocks.find(sb => sb.id === subBlockId);
      if (subBlock && subBlock.functions) {
        const functionIndex = subBlock.functions.findIndex(f => f.id === functionId);
        if (functionIndex !== -1) {
          const updatedDiagram = { ...state.diagram };
          const targetSubBlock = updatedDiagram.structure.blocks[blockId].subBlocks
            .find(sb => sb.id === subBlockId);
          
          targetSubBlock.functions[functionIndex] = {
            ...targetSubBlock.functions[functionIndex],
            ...updates
          };
          
          state.updateDiagram(updatedDiagram);
        }
      }
    }
  },

  // Selection management
  selectSubBlock: (subBlockId) => {
    set({ selectedSubBlock: subBlockId });
  },

  clearSelection: () => {
    set({ selectedSubBlock: null });
  },

  // Export/Import
  exportDiagram: () => {
    const state = get();
    return {
      diagram: state.diagram,
      applications: state.applications,
      links: state.links,
      exportedAt: new Date().toISOString()
    };
  },

  // Simplified import - use loadDiagram instead
  // importDiagram removed to avoid conflicts - use loadDiagram for all imports

  // Helper getters
  getBlock: (blockId) => {
    const state = get();
    return state.diagram?.structure?.blocks[blockId];
  },

  getSubBlock: (blockId, subBlockId) => {
    const state = get();
    const block = state.getBlock(blockId);
    return block?.subBlocks?.find(sb => sb.id === subBlockId);
  },

  getFunction: (blockId, subBlockId, functionId) => {
    const state = get();
    const subBlock = state.getSubBlock(blockId, subBlockId);
    return subBlock?.functions?.find(f => f.id === functionId);
  },

  // Statistics
  getStats: () => {
    const state = get();
    if (!state.diagram) return null;

    const blocks = state.diagram.structure.blocks;
    const totalSubBlocks = Object.values(blocks)
      .reduce((sum, block) => sum + (block.subBlocks?.length || 0), 0);
    
    const totalFunctions = Object.values(blocks)
      .reduce((sum, block) => 
        sum + (block.subBlocks?.reduce((subSum, subBlock) => 
          subSum + (subBlock.functions?.length || 0), 0) || 0), 0);

    return {
      totalBlocks: Object.keys(blocks).length,
      totalSubBlocks,
      totalFunctions,
      totalApplications: blocks.applications?.items?.length || 0,
      totalLinks: state.links.length
    };
  }
}));