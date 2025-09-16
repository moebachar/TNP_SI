import React, { createContext, useContext, useState } from 'react';
import { useFlexDiagramStore } from '../store/flexDiagramStore';
import AddApplicationModal from '../components/modals/AddApplicationModal';
import AddSubBlockModal from '../components/modals/AddSubBlockModal';
import AddFunctionModal from '../components/modals/AddFunctionModal';

const FlexModalContext = createContext();

export const useFlexModals = () => {
  const context = useContext(FlexModalContext);
  if (!context) {
    throw new Error('useFlexModals must be used within a FlexModalProvider');
  }
  return context;
};

export const FlexModalProvider = ({ children }) => {
  const { diagram, updateDiagram, addApplication, addSubBlock, addFunction } = useFlexDiagramStore();

  // Modal states
  const [applicationModal, setApplicationModal] = useState({
    isOpen: false,
    editData: null
  });

  const [subBlockModal, setSubBlockModal] = useState({
    isOpen: false,
    blockId: null,
    blockType: null,
    blockTitle: null,
    editData: null
  });

  const [functionModal, setFunctionModal] = useState({
    isOpen: false,
    blockId: null,
    subBlockId: null,
    subBlockTitle: null,
    editData: null
  });

  // Application modal functions
  const openApplicationModal = (editData = null) => {
    setApplicationModal({ isOpen: true, editData });
  };

  const closeApplicationModal = () => {
    setApplicationModal({ isOpen: false, editData: null });
  };

  const handleApplicationSubmit = (applicationData) => {
    if (applicationModal.editData) {
      // Edit existing application
      const updatedDiagram = { ...diagram };
      const applicationsBlock = updatedDiagram.structure.blocks.applications;
      const appIndex = applicationsBlock.items.findIndex(app => app.id === applicationModal.editData.id);
      if (appIndex !== -1) {
        applicationsBlock.items[appIndex] = {
          ...applicationsBlock.items[appIndex],
          ...applicationData
        };
        updateDiagram(updatedDiagram);
      }
    } else {
      // Add new application
      addApplication(applicationData);
    }
    closeApplicationModal();
  };

  // Sub-block modal functions
  const openSubBlockModal = (blockId, blockType = null, blockTitle = null, editData = null) => {
    setSubBlockModal({ 
      isOpen: true, 
      blockId, 
      blockType: blockType || diagram?.structure?.blocks[blockId]?.type,
      blockTitle: blockTitle || diagram?.structure?.blocks[blockId]?.title,
      editData 
    });
  };

  const closeSubBlockModal = () => {
    setSubBlockModal({ 
      isOpen: false, 
      blockId: null, 
      blockType: null, 
      blockTitle: null, 
      editData: null 
    });
  };

  const handleSubBlockSubmit = (subBlockData) => {
    if (subBlockModal.editData) {
      // Edit existing sub-block
      const updatedDiagram = { ...diagram };
      const block = updatedDiagram.structure.blocks[subBlockModal.blockId];
      if (block && block.subBlocks) {
        const subBlockIndex = block.subBlocks.findIndex(sb => sb.id === subBlockModal.editData.id);
        if (subBlockIndex !== -1) {
          block.subBlocks[subBlockIndex] = {
            ...block.subBlocks[subBlockIndex],
            ...subBlockData
          };
          updateDiagram(updatedDiagram);
        }
      }
    } else {
      // Add new sub-block
      addSubBlock(subBlockModal.blockId, subBlockData);
    }
    closeSubBlockModal();
  };

  // Function modal functions
  const openFunctionModal = (blockId, subBlockId, subBlockTitle = null, editData = null) => {
    setFunctionModal({ 
      isOpen: true, 
      blockId, 
      subBlockId, 
      subBlockTitle: subBlockTitle || `Sous-bloc ${subBlockId}`,
      editData 
    });
  };

  const closeFunctionModal = () => {
    setFunctionModal({ 
      isOpen: false, 
      blockId: null, 
      subBlockId: null, 
      subBlockTitle: null, 
      editData: null 
    });
  };

  const handleFunctionSubmit = (functionData) => {
    if (functionModal.editData) {
      // Edit existing function
      const updatedDiagram = { ...diagram };
      const block = updatedDiagram.structure.blocks[functionModal.blockId];
      if (block && block.subBlocks) {
        const subBlock = block.subBlocks.find(sb => sb.id === functionModal.subBlockId);
        if (subBlock && subBlock.functions) {
          const functionIndex = subBlock.functions.findIndex(f => f.id === functionModal.editData.id);
          if (functionIndex !== -1) {
            subBlock.functions[functionIndex] = {
              ...subBlock.functions[functionIndex],
              ...functionData
            };
            updateDiagram(updatedDiagram);
          }
        }
      }
    } else {
      // Add new function
      addFunction(functionModal.blockId, functionModal.subBlockId, functionData);
    }
    closeFunctionModal();
  };

  // Generic item functions (for indicators, exchanges, data blocks)
  const openGenericItemModal = (blockId, editData = null) => {
    // For generic items, we'll use the sub-block modal with application mode
    const blockData = diagram?.structure?.blocks[blockId];
    setSubBlockModal({
      isOpen: true,
      blockId,
      blockType: 'generic_item', // Custom type for generic items
      blockTitle: blockData?.title || 'Élément',
      editData
    });
  };

  const handleGenericItemSubmit = (itemData) => {
    const updatedDiagram = { ...diagram };
    const block = updatedDiagram.structure.blocks[subBlockModal.blockId];
    
    if (block) {
      if (!block.items) {
        block.items = [];
      }
      
      if (subBlockModal.editData) {
        // Edit existing item
        const itemIndex = block.items.findIndex(item => item.id === subBlockModal.editData.id);
        if (itemIndex !== -1) {
          block.items[itemIndex] = {
            ...block.items[itemIndex],
            ...itemData
          };
        }
      } else {
        // Add new item
        block.items.push({
          id: `item-${Date.now()}`,
          ...itemData
        });
      }
      
      updateDiagram(updatedDiagram);
    }
    closeSubBlockModal();
  };

  const contextValue = {
    // Application functions
    openApplicationModal,
    closeApplicationModal,
    
    // Sub-block functions
    openSubBlockModal,
    closeSubBlockModal,
    
    // Function functions
    openFunctionModal,
    closeFunctionModal,
    
    // Generic item functions
    openGenericItemModal,
  };

  return (
    <FlexModalContext.Provider value={contextValue}>
      {children}
      
      {/* Application Modal */}
      <AddApplicationModal
        isOpen={applicationModal.isOpen}
        onClose={closeApplicationModal}
        onSubmit={handleApplicationSubmit}
        editData={applicationModal.editData}
      />
      
      {/* Sub-block Modal */}
      <AddSubBlockModal
        isOpen={subBlockModal.isOpen}
        onClose={closeSubBlockModal}
        onSubmit={subBlockModal.blockType === 'generic_item' ? handleGenericItemSubmit : handleSubBlockSubmit}
        blockType={subBlockModal.blockType}
        blockTitle={subBlockModal.blockTitle}
        editData={subBlockModal.editData}
      />
      
      {/* Function Modal */}
      <AddFunctionModal
        isOpen={functionModal.isOpen}
        onClose={closeFunctionModal}
        onSubmit={handleFunctionSubmit}
        blockId={functionModal.blockId}
        subBlockId={functionModal.subBlockId}
        subBlockTitle={functionModal.subBlockTitle}
        editData={functionModal.editData}
      />
    </FlexModalContext.Provider>
  );
};