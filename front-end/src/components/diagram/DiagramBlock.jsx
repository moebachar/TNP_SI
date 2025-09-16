import React, { useState } from 'react';
import { Card, Button, Empty, Typography, Space, Tooltip } from 'antd';
import { 
  PlusOutlined, 
  AppstoreAddOutlined, 
  FunctionOutlined,
  EditOutlined,
  DatabaseOutlined
} from '@ant-design/icons';
import { BLOCK_TYPES } from '../../types/diagramTypes';
import SubBlock from './SubBlock';
import ApplicationItem from './ApplicationItem';

const { Text } = Typography;

/**
 * Individual Block Component
 * Renders different content based on block type
 */
function DiagramBlock({ 
  blockId, 
  blockData, 
  selectedSubBlock,
  onSelectSubBlock,
  onAddSubBlock,
  onAddFunction,
  onAddApplication,
  onAddGenericItem,
  onEditApplication,
  onEditGenericItem,
  onEditFunction,
  onAddApplicationToSubBlock
}) {
  const [isHovered, setIsHovered] = useState(false);

  if (!blockData) {
    return null;
  }

  const { type, title, color, subBlocks = [], items = [] } = blockData;

  // Handle adding sub-block
  const handleAddSubBlock = () => {
    const subBlockData = {
      title: `Nouveau sous-bloc ${(subBlocks.length + 1)}`
    };
    onAddSubBlock(blockId, subBlockData);
  };

  // Handle adding application
  const handleAddApplication = () => {
    onAddApplication();
  };

  // Render content based on block type
  const renderContent = () => {
    if (type === BLOCK_TYPES.APPLICATIONS) {
      return renderApplicationsContent();
    } else if (type === BLOCK_TYPES.CORE_FUNCTIONS || type === BLOCK_TYPES.SUPPORT_FUNCTIONS || type === BLOCK_TYPES.EXCHANGES) {
      return renderFunctionalContent();
    } else {
      return renderGenericContent();
    }
  };

  // Applications block content
  const renderApplicationsContent = () => {
    if (items.length === 0) {
      return (
        <div className="block-empty">
          <AppstoreAddOutlined className="empty-icon" />
          <div className="empty-text">Aucune application</div>
          <Button 
            type="dashed" 
            size="small" 
            icon={<PlusOutlined />}
            onClick={handleAddApplication}
            className="add-button"
          >
            Ajouter une application
          </Button>
        </div>
      );
    }

    return (
      <>
        <div className="applications-list">
          {items.map((app, index) => (
            <ApplicationItem
              key={app.id}
              application={app}
              index={index}
              onClick={() => onEditApplication && onEditApplication(app)}
            />
          ))}
        </div>
        
        <Button
          type="dashed"
          size="small"
          icon={<PlusOutlined />}
          onClick={handleAddApplication}
          className="add-button"
          style={{ marginTop: 'auto' }}
        >
          Ajouter une application
        </Button>
      </>
    );
  };

  // Functional blocks content (core/support functions)
  const renderFunctionalContent = () => {
    if (subBlocks.length === 0) {
      return (
        <div className="block-empty">
          <FunctionOutlined className="empty-icon" />
          <div className="empty-text">Aucun sous-bloc</div>
          <Button
            type="dashed"
            size="small"
            icon={<PlusOutlined />}
            onClick={handleAddSubBlock}
            className="add-button"
          >
            Ajouter un sous-bloc
          </Button>
        </div>
      );
    }

    return (
      <>
        <div className="sub-blocks-container">
          {subBlocks.map((subBlock) => (
            <SubBlock
              key={subBlock.id}
              subBlock={subBlock}
              blockId={blockId}
              isSelected={selectedSubBlock === subBlock.id}
              onSelect={onSelectSubBlock}
              onAddFunction={onAddFunction}
              onEditFunction={onEditFunction}
              onAddApplication={onAddApplicationToSubBlock}
            />
          ))}
        </div>
        
        <Button
          type="dashed"
          size="small"
          icon={<PlusOutlined />}
          onClick={handleAddSubBlock}
          className="add-button"
          style={{ marginTop: 'auto', alignSelf: 'stretch' }}
        >
          Ajouter un sous-bloc
        </Button>
      </>
    );
  };

  // Generic content for other block types (indicators, exchanges, data blocks)
  const renderGenericContent = () => {
    const handleAddItem = () => {
      const itemData = {
        title: `Nouvel élément ${(items.length + 1)}`,
        type: type,
        description: `Description pour ${type}`
      };
      onAddGenericItem && onAddGenericItem(blockId, itemData);
    };

    if (items.length === 0) {
      return (
        <div className="block-empty">
          <DatabaseOutlined className="empty-icon" />
          <div className="empty-text">
            {type === BLOCK_TYPES.INDICATORS && "Aucun indicateur"}
            {type === BLOCK_TYPES.EXCHANGES && "Aucun échange"}
            {type === BLOCK_TYPES.REFERENCE_DATA && "Aucune donnée de référence"}
            {type === BLOCK_TYPES.PRODUCED_DATA && "Aucune donnée produite"}
          </div>
          <Button
            type="dashed"
            size="small"
            icon={<PlusOutlined />}
            onClick={handleAddItem}
            className="add-button"
          >
            Ajouter un élément
          </Button>
        </div>
      );
    }

    return (
      <>
        <div className="generic-items-container">
          {items.map((item) => (
            <div key={item.id} className="generic-item" onClick={() => onEditGenericItem && onEditGenericItem(blockId, item)}>
              <div className="item-content">
                <div className="item-title">{item.title || item.name}</div>
                {item.description && (
                  <div className="item-description">{item.description}</div>
                )}
              </div>
            </div>
          ))}
        </div>
        
        <Button
          type="dashed"
          size="small"
          icon={<PlusOutlined />}
          onClick={handleAddItem}
          className="add-button"
          style={{ marginTop: 'auto' }}
        >
          Ajouter un élément
        </Button>
      </>
    );
  };

  return (
    <div 
      className={`diagram-block block-${blockId}`}
      style={{ backgroundColor: color }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Block Header */}
      <div className="block-header">
        <div className="block-title">
          {title}
        </div>
        
        {isHovered && (
          <Space size="small" style={{ position: 'absolute', top: 8, right: 8 }}>
            <Tooltip title="Options du bloc">
              <Button 
                type="text" 
                size="small"
                icon={<EditOutlined />}
                style={{ color: '#666' }}
              />
            </Tooltip>
          </Space>
        )}
      </div>

      {/* Block Content */}
      <div className="block-content">
        {renderContent()}
      </div>
    </div>
  );
}

export default DiagramBlock;