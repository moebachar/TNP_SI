import React from 'react';
import { Button, Space, Tooltip } from 'antd';
import { PlusOutlined, EditOutlined, AppstoreAddOutlined } from '@ant-design/icons';
import { useFlexDiagramStore } from '../../store/flexDiagramStore';
import { getColorById } from '../../utils/colorPalette';

/**
 * Sub-block component for functional blocks
 * Contains functions and associated applications
 */
function SubBlock({ 
  subBlock, 
  blockId, 
  isSelected, 
  onSelect, 
  onAddFunction,
  onEditFunction,
  onAddApplication 
}) {
  const { id, title, functions = [] } = subBlock;
  const { diagram } = useFlexDiagramStore();
  
  // Get applications from diagram to access their colors
  const applications = diagram?.structure?.blocks?.applications?.items || [];
  
  // Helper function to get app color by ID using the color palette
  const getAppColor = (appId) => {
    const appIndex = applications.findIndex(app => app.id === appId);
    if (appIndex !== -1) {
      // Extract numeric ID from string ID, same logic as ApplicationItem
      let numericId;
      if (typeof appId === 'string' && appId.includes('-')) {
        const parts = appId.split('-');
        numericId = parseInt(parts[parts.length - 1]) || (appIndex + 1);
      } else if (typeof appId === 'number') {
        numericId = appId;
      } else {
        numericId = appIndex + 1;
      }
      return getColorById(numericId);
    }
    return getColorById(1); // Default to first color if app not found
  };

  // Handle adding function
  const handleAddFunction = (e) => {
    e.stopPropagation();
    onAddFunction && onAddFunction(blockId, id, title);
  };

  // Handle edit function
  const handleEditFunction = (e, func) => {
    e.stopPropagation();
    onEditFunction && onEditFunction(blockId, id, title, func);
  };

  // Handle adding application
  const handleAddApplication = (e) => {
    e.stopPropagation();
    onAddApplication && onAddApplication(blockId, id);
  };

  return (
    <div 
      className={`sub-block ${isSelected ? 'selected' : ''}`}
      onClick={() => onSelect(isSelected ? null : id)}
    >
      {/* Sub-block Header */}
      <div className="sub-block-header">
        <div className="sub-block-title">
          {title}
        </div>
        <Space className="sub-block-actions" size="small">
          <Tooltip title="Ajouter une fonction">
            <Button
              type="text"
              size="small"
              icon={<PlusOutlined />}
              onClick={handleAddFunction}
              style={{ padding: '2px 4px' }}
            />
          </Tooltip>
          <Tooltip title="Ajouter une application">
            <Button
              type="text"
              size="small"
              icon={<AppstoreAddOutlined />}
              onClick={handleAddApplication}
              style={{ padding: '2px 4px' }}
            />
          </Tooltip>
        </Space>
      </div>

      {/* Functions List */}
      <div className="functions-list">
        {functions.length === 0 ? (
          <div style={{ 
            textAlign: 'center', 
            padding: '12px', 
            color: '#999', 
            fontSize: '11px' 
          }}>
            Aucune fonction
            <br />
            Cliquez "+" pour ajouter
          </div>
        ) : (
          functions.map((func) => (
            <div
              key={func.id}
              className="function-item"
              onClick={(e) => handleEditFunction(e, func)}
            >
              <span>{func.title}</span>
              <div className="function-apps">
                {func.associatedApps?.map((appId) => {
                  const app = applications.find(app => app.id === appId);
                  const appName = app ? app.name : appId;
                  return (
                    <div
                      key={appId}
                      className="app-dot"
                      style={{ backgroundColor: getAppColor(appId) }}
                      title={`${appName}`}
                    />
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default SubBlock;