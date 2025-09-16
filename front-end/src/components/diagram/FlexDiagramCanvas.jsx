import React, { useState } from 'react';
import { Card, Typography, Button, Space, Empty } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import './FlexDiagramCanvas.css';
import DiagramBlock from './DiagramBlock';
import { BLOCK_TYPES } from '../../types/diagramTypes';
import { useFlexModals } from '../../contexts/FlexModalContext';
import { useFlexDiagramStore } from '../../store/flexDiagramStore';

const { Title } = Typography;

/**
 * Modern CSS Grid + Flexbox Diagram Canvas
 * Clean, predictable layout using CSS instead of complex positioning
 */
function FlexDiagramCanvas({ diagram, onUpdateDiagram }) {
  const [selectedSubBlock, setSelectedSubBlock] = useState(null);
  
  const {
    openApplicationModal,
    openSubBlockModal,
    openFunctionModal,
    openGenericItemModal
  } = useFlexModals();

  const { addApplication } = useFlexDiagramStore();

  if (!diagram || !diagram.structure) {
    return (
      <div className="flex-diagram-empty">
        <Empty
          description="Aucun diagramme chargé"
          image={Empty.PRESENTED_IMAGE_SIMPLE}
        >
          <Button type="primary" onClick={() => window.location.reload()}>
            Charger Template POS
          </Button>
        </Empty>
      </div>
    );
  }

  const { structure } = diagram;
  const { blocks } = structure;

  // Handle adding sub-block
  const handleAddSubBlock = (blockId) => {
    openSubBlockModal(blockId);
  };

  // Handle adding function  
  const handleAddFunction = (blockId, subBlockId, subBlockTitle) => {
    openFunctionModal(blockId, subBlockId, subBlockTitle);
  };

  // Handle adding application
  const handleAddApplication = () => {
    openApplicationModal();
  };

  // Handle adding generic item (for indicators, exchanges, data blocks)
  const handleAddGenericItem = (blockId) => {
    openGenericItemModal(blockId);
  };

  // Handle editing application
  const handleEditApplication = (application) => {
    openApplicationModal(application);
  };

  // Handle editing generic item
  const handleEditGenericItem = (blockId, item) => {
    openGenericItemModal(blockId, item);
  };

  // Handle editing function
  const handleEditFunction = (blockId, subBlockId, subBlockTitle, functionData) => {
    openFunctionModal(blockId, subBlockId, subBlockTitle, functionData);
  };

  // Handle adding application to sub-block (placeholder - implement as needed)
  const handleAddApplicationToSubBlock = (blockId, subBlockId) => {
    console.log('Add application to sub-block:', blockId, subBlockId);
    // This could open a different modal or reuse existing functionality
  };

  return (
    <div className="flex-diagram-container">

      {/* Main Grid Layout */}
      <div className="diagram-grid">
        {/* Render each block */}
        {Object.entries(blocks).map(([blockId, blockData]) => (
          <DiagramBlock
            key={blockId}
            blockId={blockId}
            blockData={blockData}
            selectedSubBlock={selectedSubBlock}
            onSelectSubBlock={setSelectedSubBlock}
            onAddSubBlock={handleAddSubBlock}
            onAddFunction={handleAddFunction}
            onAddApplication={handleAddApplication}
            onAddGenericItem={handleAddGenericItem}
            onEditApplication={handleEditApplication}
            onEditGenericItem={handleEditGenericItem}
            onEditFunction={handleEditFunction}
            onAddApplicationToSubBlock={handleAddApplicationToSubBlock}
          />
        ))}
      </div>

      {/* Status Bar */}
      <div className="diagram-status">
        <Space>
          <span>Blocs: {Object.keys(blocks).length}</span>
          <span>Applications: {blocks.applications?.items?.length || 0}</span>
          <span>Dernière modification: {new Date(diagram.updatedAt).toLocaleTimeString()}</span>
        </Space>
      </div>
    </div>
  );
}

export default FlexDiagramCanvas;