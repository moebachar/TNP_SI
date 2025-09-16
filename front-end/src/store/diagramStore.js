import { create } from "zustand";
import { BlockLayoutHelper } from "../utils/blockLayoutHelper";

export const useDiagramStore = create((set, get) => ({
  // État
  blocks: [],
  applications: [], // Commencer avec un tableau vide
  isProjectLoaded: false, // Indicate if a project has been loaded

  // Actions pour les blocs
  setBlocks: (blocks) => set({ blocks, isProjectLoaded: true }),

  addSubBlock: (parentBlockId, subBlockData) =>
    set((state) => {
      const newSubBlock = {
        id: `sub-${Date.now()}`,
        title: subBlockData.title,
        width: subBlockData.width || 200,
        height: subBlockData.height || 100,
        functions: [],
        applications: [],
        position: { x: 10, y: 10 } // Temporary position, will be recalculated
      };
      
      const updatedBlocks = state.blocks.map((block) => {
        if (block.id === parentBlockId) {
          const updatedSubBlocks = [...(block.subBlocks || []), newSubBlock];
          
          // Recalculate layout with new sub-block
          const layoutHelper = new BlockLayoutHelper(block.size.width, block.size.height);
          const layout = layoutHelper.calculateSubBlockLayout(updatedSubBlocks);
          
          return {
            ...block,
            isEmpty: false,
            subBlocks: layout.subBlocks,
            size: {
              ...block.size,
              height: layout.requiredHeight
            }
          };
        }
        return block;
      });
      
      // Simple push-down: if parent block height changed, push blocks below it
      const changedBlock = updatedBlocks.find(b => b.id === parentBlockId);
      const originalBlock = state.blocks.find(b => b.id === parentBlockId);
      
      if (changedBlock && originalBlock && changedBlock.size.height !== originalBlock.size.height) {
        const heightDifference = changedBlock.size.height - originalBlock.size.height;
        const changedBlockBottom = originalBlock.position.y + originalBlock.size.height;
        
        console.log(`🔧 Block ${parentBlockId}: ${originalBlock.size.height} → ${changedBlock.size.height} (+${heightDifference}px)`);
        
        // Push down all blocks that start at or below the changed block's original bottom
        const finalBlocks = updatedBlocks.map(block => {
          if (block.id === parentBlockId) {
            return block; // Already updated with new height and sub-blocks
          }
          
          if (block.position.y >= changedBlockBottom) {
            console.log(`📜 Pushing ${block.id} from y=${block.position.y} to y=${block.position.y + heightDifference}`);
            return {
              ...block,
              position: {
                ...block.position,
                y: block.position.y + heightDifference
              }
            };
          }
          
          return block;
        });
        
        return { blocks: finalBlocks };
      }
      
      return { blocks: updatedBlocks };
    }),

  updateSubBlockPosition: (parentBlockId, subBlockId, position) =>
    set((state) => ({
      blocks: state.blocks.map((block) =>
        block.id === parentBlockId
          ? {
              ...block,
              subBlocks: block.subBlocks?.map((subBlock) =>
                subBlock.id === subBlockId
                  ? { ...subBlock, position }
                  : subBlock
              ),
            }
          : block
      ),
    })),

  updateSubBlockSize: (parentBlockId, subBlockId, size) =>
    set((state) => {
      const updatedBlocks = state.blocks.map((block) => {
        if (block.id === parentBlockId) {
          const updatedSubBlocks = block.subBlocks?.map((subBlock) =>
            subBlock.id === subBlockId
              ? { ...subBlock, width: size.width, height: size.height }
              : subBlock
          );
          
          // Recalculate layout after size change
          const layoutHelper = new BlockLayoutHelper(block.size.width, block.size.height);
          const layout = layoutHelper.calculateSubBlockLayout(updatedSubBlocks);
          
          return {
            ...block,
            subBlocks: layout.subBlocks,
            size: {
              ...block.size,
              height: layout.requiredHeight
            }
          };
        }
        return block;
      });
      
      // Simple push-down: if parent block height changed, push blocks below it
      const changedBlock = updatedBlocks.find(b => b.id === parentBlockId);
      const originalBlock = state.blocks.find(b => b.id === parentBlockId);
      
      if (changedBlock && originalBlock && changedBlock.size.height !== originalBlock.size.height) {
        const heightDifference = changedBlock.size.height - originalBlock.size.height;
        const changedBlockBottom = originalBlock.position.y + originalBlock.size.height;
        
        console.log(`🔧 Block ${parentBlockId}: ${originalBlock.size.height} → ${changedBlock.size.height} (+${heightDifference}px)`);
        
        // Push down all blocks that start at or below the changed block's original bottom
        const finalBlocks = updatedBlocks.map(block => {
          if (block.id === parentBlockId) {
            return block; // Already updated with new height and sub-blocks
          }
          
          if (block.position.y >= changedBlockBottom) {
            console.log(`📜 Pushing ${block.id} from y=${block.position.y} to y=${block.position.y + heightDifference}`);
            return {
              ...block,
              position: {
                ...block.position,
                y: block.position.y + heightDifference
              }
            };
          }
          
          return block;
        });
        
        return { blocks: finalBlocks };
      }
      
      return { blocks: updatedBlocks };
    }),

  updateSubBlock: (parentBlockId, subBlockId, updates) =>
    set((state) => ({
      blocks: state.blocks.map((block) =>
        block.id === parentBlockId
          ? {
              ...block,
              subBlocks: block.subBlocks?.map((subBlock) =>
                subBlock.id === subBlockId
                  ? { ...subBlock, ...updates }
                  : subBlock
              ),
            }
          : block
      ),
    })),

  addFunctionToSubBlock: (parentBlockId, subBlockId, functionData) =>
    set((state) => {
      const updatedBlocks = state.blocks.map((block) => {
        if (block.id === parentBlockId) {
          const updatedSubBlocks = block.subBlocks?.map((subBlock) =>
            subBlock.id === subBlockId
              ? {
                  ...subBlock,
                  functions: [
                    ...subBlock.functions,
                    {
                      id: `func-${Date.now()}`,
                      title: functionData.title,
                      associatedApps: functionData.associatedApps || [],
                    },
                  ],
                }
              : subBlock
          );
          
          // Recalculate layout after adding function
          const layoutHelper = new BlockLayoutHelper(block.size.width, block.size.height);
          const layout = layoutHelper.calculateSubBlockLayout(updatedSubBlocks);
          
          return {
            ...block,
            subBlocks: layout.subBlocks,
            size: {
              ...block.size,
              height: layout.requiredHeight
            }
          };
        }
        return block;
      });
      
      // Simple push-down: if parent block height changed, push blocks below it
      const changedBlock = updatedBlocks.find(b => b.id === parentBlockId);
      const originalBlock = state.blocks.find(b => b.id === parentBlockId);
      
      if (changedBlock && originalBlock && changedBlock.size.height !== originalBlock.size.height) {
        const heightDifference = changedBlock.size.height - originalBlock.size.height;
        const changedBlockBottom = originalBlock.position.y + originalBlock.size.height;
        
        console.log(`🔧 Block ${parentBlockId}: ${originalBlock.size.height} → ${changedBlock.size.height} (+${heightDifference}px)`);
        
        // Push down all blocks that start at or below the changed block's original bottom
        const finalBlocks = updatedBlocks.map(block => {
          if (block.id === parentBlockId) {
            return block; // Already updated with new height and sub-blocks
          }
          
          if (block.position.y >= changedBlockBottom) {
            console.log(`📜 Pushing ${block.id} from y=${block.position.y} to y=${block.position.y + heightDifference}`);
            return {
              ...block,
              position: {
                ...block.position,
                y: block.position.y + heightDifference
              }
            };
          }
          
          return block;
        });
        
        return { blocks: finalBlocks };
      }
      
      return { blocks: updatedBlocks };
    }),

  updateFunction: (parentBlockId, subBlockId, functionId, updates) =>
    set((state) => ({
      blocks: state.blocks.map((block) =>
        block.id === parentBlockId
          ? {
              ...block,
              subBlocks: block.subBlocks?.map((subBlock) =>
                subBlock.id === subBlockId
                  ? {
                      ...subBlock,
                      functions: subBlock.functions.map((func) =>
                        func.id === functionId ? { ...func, ...updates } : func
                      ),
                    }
                  : subBlock
              ),
            }
          : block
      ),
    })),

  addAppToSubBlock: (parentBlockId, subBlockId, appId) =>
    set((state) => ({
      blocks: state.blocks.map((block) =>
        block.id === parentBlockId
          ? {
              ...block,
              subBlocks: block.subBlocks?.map((subBlock) =>
                subBlock.id === subBlockId
                  ? {
                      ...subBlock,
                      applications: [...(subBlock.applications || []), appId],
                    }
                  : subBlock
              ),
            }
          : block
      ),
    })),

  // Actions pour les applications (dissociated from sous_domaine and fonction)
  addApplication: (appData) =>
    set((state) => {
      const newApp = {
        id: appData.id || `app-${Date.now()}`,
        name: appData.name,
        color: appData.color,
        description: appData.description,
        isCustom: appData.isCustom || false,
        // Include full data for custom applications
        ...(appData.fullData && { fullData: appData.fullData }),
        // Include original data for database applications
        ...(appData.originalData && { originalData: appData.originalData }),
      };

      return {
        applications: [...state.applications, newApp],
        blocks: state.blocks.map((block) =>
          block.id === "applications"
            ? {
                ...block,
                isEmpty: false,
                applications: [...(block.applications || []), newApp],
              }
            : block
        ),
      };
    }),

  updateApplication: (appId, updates) =>
    set((state) => ({
      applications: state.applications.map((app) =>
        app.id === appId ? { ...app, ...updates } : app
      ),
    })),

  deleteApplication: (appId) =>
    set((state) => ({
      applications: state.applications.filter((app) => app.id !== appId),
    })),

  // Load project data into diagram store
  loadProject: (projectData) => {
    set({
      blocks: projectData.blocks || [],
      applications: projectData.applications || [],
      isProjectLoaded: true
    });
  },

  // Clear current project data
  clearProject: () => {
    set({
      blocks: [],
      applications: [],
      isProjectLoaded: false
    });
  },

  // Getters
  getApplicationById: (appId) => {
    return get().applications.find((app) => app.id === appId);
  },

  getBlockById: (blockId) => {
    return get().blocks.find((block) => block.id === blockId);
  },

  // Récupérer les applications disponibles pour un sous-bloc
  getAvailableAppsForSubBlock: (parentBlockId, subBlockId) => {
    const state = get();
    return state.applications; // Retourner toutes les applications ajoutées
  },
}));
