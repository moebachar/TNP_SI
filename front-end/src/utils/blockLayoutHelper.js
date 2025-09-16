/**
 * Block Layout Helper
 * Calculates optimal positioning and sizing for sub-blocks within parent blocks
 */

export class BlockLayoutHelper {
  constructor(parentWidth, parentHeight, padding = 16) {
    this.parentWidth = parentWidth;
    this.parentHeight = parentHeight;
    this.padding = padding;
    this.headerHeight = 40; // Height reserved for block header
    this.buttonHeight = 40; // Height reserved for "Add" button
  }

  /**
   * Calculate optimal sub-block arrangement with wrapping behavior
   * @param {Array} subBlocks - Array of sub-block objects
   * @param {number} minSubBlockWidth - Minimum width for sub-blocks
   * @returns {Object} Layout result with positions and required height
   */
  calculateSubBlockLayout(subBlocks, minSubBlockWidth = 180) {
    if (!subBlocks || subBlocks.length === 0) {
      return {
        subBlocks: [],
        requiredHeight: this.parentHeight,
        hasOverflow: false
      };
    }

    const availableWidth = this.parentWidth - (this.padding * 2);
    
    // Calculate how many sub-blocks can fit per row
    const subBlocksPerRow = Math.max(1, Math.floor(availableWidth / (minSubBlockWidth + this.padding)));
    const actualSubBlockWidth = Math.floor((availableWidth - (subBlocksPerRow - 1) * this.padding) / subBlocksPerRow);
    
    // First pass: calculate heights for all sub-blocks
    const subBlocksWithHeights = subBlocks.map(subBlock => {
      const functionsCount = subBlock.functions ? subBlock.functions.length : 0;
      const dynamicHeight = this.calculateSubBlockHeight(functionsCount);
      return {
        ...subBlock,
        width: actualSubBlockWidth,
        height: dynamicHeight
      };
    });
    
    // Second pass: position sub-blocks row by row
    let currentRow = 0;
    let currentCol = 0;
    let currentRowY = this.padding;
    let rowHeights = [];
    
    const layoutedSubBlocks = [];
    
    for (let i = 0; i < subBlocksWithHeights.length; i++) {
      const subBlock = subBlocksWithHeights[i];
      
      // If starting new row, calculate max height of previous row
      if (currentCol === 0 && currentRow > 0) {
        const prevRowSubBlocks = layoutedSubBlocks.slice((currentRow - 1) * subBlocksPerRow, currentRow * subBlocksPerRow);
        const maxPrevRowHeight = Math.max(...prevRowSubBlocks.map(sb => sb.height));
        rowHeights[currentRow - 1] = maxPrevRowHeight;
        currentRowY += maxPrevRowHeight + this.padding;
      }
      
      // Position calculation
      const x = this.padding + currentCol * (actualSubBlockWidth + this.padding);
      const y = currentRowY;
      
      layoutedSubBlocks.push({
        ...subBlock,
        position: { x, y },
        row: currentRow,
        col: currentCol
      });
      
      // Move to next position
      currentCol++;
      if (currentCol >= subBlocksPerRow) {
        currentCol = 0;
        currentRow++;
      }
    }
    
    // Calculate height of last row
    const lastRowStart = currentRow * subBlocksPerRow;
    const lastRowSubBlocks = layoutedSubBlocks.slice(lastRowStart);
    if (lastRowSubBlocks.length > 0) {
      const lastRowHeight = Math.max(...lastRowSubBlocks.map(sb => sb.height));
      rowHeights[currentRow] = lastRowHeight;
    }
    
    // Calculate total required height
    const totalRowsHeight = rowHeights.reduce((sum, height) => sum + height, 0);
    const totalPaddingHeight = (rowHeights.length - 1) * this.padding; // Between rows
    const requiredContentHeight = this.headerHeight + this.buttonHeight + (this.padding * 2) + totalRowsHeight + totalPaddingHeight;
    
    const hasOverflow = requiredContentHeight > this.parentHeight;
    
    return {
      subBlocks: layoutedSubBlocks,
      requiredHeight: Math.max(this.parentHeight, requiredContentHeight),
      hasOverflow,
      rows: rowHeights.length,
      subBlocksPerRow,
      actualSubBlockWidth
    };
  }

  /**
   * Calculate height for a sub-block based on its content
   * @param {number} functionsCount - Number of functions in the sub-block
   * @returns {number} Calculated height
   */
  calculateSubBlockHeight(functionsCount = 0) {
    const headerHeight = 45;
    const functionHeight = 35;
    const functionPadding = 8;
    const minContentHeight = 60;
    const totalPadding = 16;
    
    let contentHeight;
    if (functionsCount === 0) {
      contentHeight = minContentHeight;
    } else {
      contentHeight = functionsCount * functionHeight + functionPadding;
    }
    
    return headerHeight + contentHeight + totalPadding;
  }
}

/**
 * Proportional Diagram Scaler
 * Maintains ratios when blocks resize
 */
export class DiagramScaler {
  constructor(originalGridWidth, originalGridHeight) {
    this.originalGridWidth = originalGridWidth;
    this.originalGridHeight = originalGridHeight;
    // Store original block sizes for reference
    this.originalBlocks = null;
  }
  
  /**
   * Initialize with original blocks for reference
   * @param {Array} blocks - Original blocks array
   */
  setOriginalBlocks(blocks) {
    if (!this.originalBlocks) {
      this.originalBlocks = blocks.map(block => ({
        id: block.id,
        position: { ...block.position },
        size: { ...block.size }
      }));
    }
  }

  /**
   * Push entire rows of blocks down when a block expands
   * Maintains proper grid layout where blocks in same row move together
   * @param {Array} blocks - Array of all blocks
   * @param {string} changedBlockId - ID of the block that changed
   * @param {number} newHeight - New height of the changed block
   * @returns {Array} Updated blocks array
   */
  scaleBlocksProportionally(blocks, changedBlockId, newHeight) {
    const changedBlock = blocks.find(b => b.id === changedBlockId);
    if (!changedBlock) return blocks;
    
    const heightDifference = newHeight - changedBlock.size.height;
    if (heightDifference === 0) return blocks;
    
    // Find the bottom Y position of the changed block's row
    const changedBlockRowY = changedBlock.position.y;
    const changedBlockNewBottom = changedBlockRowY + newHeight;
    
    // Group blocks by their Y position to identify rows
    const blocksByRow = new Map();
    blocks.forEach(block => {
      const rowKey = block.position.y;
      if (!blocksByRow.has(rowKey)) {
        blocksByRow.set(rowKey, []);
      }
      blocksByRow.get(rowKey).push(block);
    });
    
    // Sort rows by Y position
    const sortedRows = Array.from(blocksByRow.keys()).sort((a, b) => a - b);
    
    return blocks.map(block => {
      if (block.id === changedBlockId) {
        // Update the changed block height only
        return {
          ...block,
          size: {
            ...block.size,
            height: newHeight
          }
        };
      }
      
      // Find blocks that are in rows below the changed block's row
      const blockRowY = block.position.y;
      
      // If this block is in the same row as the changed block, don't move it
      if (blockRowY === changedBlockRowY) {
        return block;
      }
      
      // If this block is in a row below the changed block, move it down
      if (blockRowY > changedBlockRowY) {
        return {
          ...block,
          position: {
            ...block.position,
            y: block.position.y + heightDifference
          }
        };
      }
      
      // Blocks in rows above stay unchanged
      return block;
    });
  }

  /**
   * Calculate total diagram height after scaling
   * @param {Array} blocks - Array of blocks
   * @returns {number} New total height
   */
  calculateTotalHeight(blocks) {
    return blocks.reduce((maxHeight, block) => {
      const blockBottom = block.position.y + block.size.height;
      return Math.max(maxHeight, blockBottom);
    }, 0);
  }
}

/**
 * Hook for easy access to layout helpers
 */
export function useBlockLayout(parentWidth, parentHeight) {
  const layoutHelper = new BlockLayoutHelper(parentWidth, parentHeight);
  
  return {
    calculateLayout: (subBlocks) => layoutHelper.calculateSubBlockLayout(subBlocks),
    calculateSubBlockHeight: (functionsCount) => layoutHelper.calculateSubBlockHeight(functionsCount),
  };
}