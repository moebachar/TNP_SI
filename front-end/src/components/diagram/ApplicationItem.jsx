import React from 'react';
import { Tooltip } from 'antd';
import { getColorById } from '../../utils/colorPalette';

/**
 * Application item component for the applications block
 */
function ApplicationItem({ application, onClick, index }) {
  const { id, name, description } = application;

  // Extract numeric ID from string ID (e.g., "app-1704123456789" -> 1704123456789)
  // Or use index if no numeric ID is found
  let numericId;
  if (typeof id === 'string' && id.includes('-')) {
    const parts = id.split('-');
    numericId = parseInt(parts[parts.length - 1]) || (index + 1);
  } else if (typeof id === 'number') {
    numericId = id;
  } else {
    numericId = index + 1;
  }

  // Get color by numeric ID
  const color = getColorById(numericId);

  return (
    <Tooltip title={description || name} placement="right">
      <div 
        className="application-item"
        onClick={() => onClick && onClick(application)}
      >
        <div 
          className="app-color-indicator"
          style={{ backgroundColor: color }}
        />
        <span>{name}</span>
      </div>
    </Tooltip>
  );
}

export default ApplicationItem;