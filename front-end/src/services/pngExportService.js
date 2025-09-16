/**
 * Service for exporting diagrams as PNG images
 */

import html2canvas from 'html2canvas';

/**
 * Export the current diagram as PNG optimized for slides
 * @param {string} filename - Filename for the exported PNG
 * @returns {Promise<boolean>} Success status
 */
export const exportDiagramToPNG = async (filename = 'diagram-pos.png') => {
  try {
    console.log('📸 Starting PNG export for slides...');
    
    // Find the diagram container
    const diagramContainer = document.querySelector('.flex-diagram-container');
    if (!diagramContainer) {
      throw new Error('Diagramme non trouvé. Assurez-vous d\'être sur la page du diagramme.');
    }

    // Hide all "Ajouter" buttons during export
    const addButtons = document.querySelectorAll('.add-button');
    const originalDisplay = [];
    
    addButtons.forEach((button, index) => {
      originalDisplay[index] = button.style.display;
      button.style.display = 'none';
    });

    console.log(`📸 Hidden ${addButtons.length} add buttons for clean export`);

    // Temporarily modify the diagram layout for wider presentation
    const diagramGrid = document.querySelector('.diagram-grid');
    const originalGridColumns = diagramGrid ? diagramGrid.style.gridTemplateColumns : '';
    const originalContainerWidth = diagramContainer.style.width;
    
    // Make the diagram much wider for better slide presentation
    if (diagramGrid) {
      // Use wider grid columns: make middle column even wider, expand side columns
      diagramGrid.style.gridTemplateColumns = '2fr 5fr 3fr'; // Much wider than default 1fr 3fr 2fr
    }
    
    // Force container to be wider to accommodate the new layout
    diagramContainer.style.width = '2400px'; // Force wide layout
    diagramContainer.style.minWidth = '2400px';

    // Override sub-block layout for wider presentation
    const subBlocks = document.querySelectorAll('.sub-block');
    const originalSubBlockStyles = [];
    
    subBlocks.forEach((subBlock, index) => {
      // Store original styles
      originalSubBlockStyles[index] = {
        flex: subBlock.style.flex,
        minWidth: subBlock.style.minWidth,
        maxWidth: subBlock.style.maxWidth
      };
      
      // Apply wider layout - allow more sub-blocks per row
      subBlock.style.flex = '1 1 calc(33.33% - 8px)'; // 3 columns instead of 2
      subBlock.style.minWidth = '180px'; // Slightly smaller min-width
      subBlock.style.maxWidth = 'none'; // Remove max-width constraint
    });

    console.log(`📸 Temporarily widened diagram layout and ${subBlocks.length} sub-blocks for presentation export`);

    // Wait a moment for layout to settle
    await new Promise(resolve => setTimeout(resolve, 300));

    // Calculate dimensions after layout change
    const originalWidth = diagramContainer.scrollWidth;
    const originalHeight = diagramContainer.scrollHeight;
    
    // Use the new wider dimensions
    const targetWidth = Math.max(originalWidth, 2400);
    const targetHeight = originalHeight;

    // Configure html2canvas options for slide presentation
    const options = {
      backgroundColor: '#f0f2f5', // Match the diagram background
      scale: 2, // High resolution for crisp slides
      useCORS: true,
      allowTaint: false,
      logging: false,
      width: targetWidth,
      height: targetHeight,
      scrollX: 0,
      scrollY: 0,
      foreignObjectRendering: false, // Better compatibility
      imageTimeout: 30000 // Longer timeout for complex diagrams
    };

    console.log(`📸 Capturing diagram at ${targetWidth}x${targetHeight} for slide presentation...`);
    
    try {
      const canvas = await html2canvas(diagramContainer, options);
      
      console.log('📸 Converting to high-quality blob...');
      
      // Convert canvas to blob
      return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (!blob) {
            reject(new Error('Échec de la génération de l\'image'));
            return;
          }

          // Create download link
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = filename;
          
          // Trigger download
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          
          // Cleanup
          URL.revokeObjectURL(url);
          
          console.log('✅ Slide-optimized PNG export completed:', filename);
          resolve(true);
        }, 'image/png', 0.98); // High quality for slides
      });

    } finally {
      // Always restore original layout and buttons
      addButtons.forEach((button, index) => {
        button.style.display = originalDisplay[index] || '';
      });
      
      // Restore original diagram layout
      if (diagramGrid) {
        diagramGrid.style.gridTemplateColumns = originalGridColumns;
      }
      diagramContainer.style.width = originalContainerWidth;
      diagramContainer.style.minWidth = '';
      
      // Restore original sub-block styles
      subBlocks.forEach((subBlock, index) => {
        if (originalSubBlockStyles[index]) {
          subBlock.style.flex = originalSubBlockStyles[index].flex || '';
          subBlock.style.minWidth = originalSubBlockStyles[index].minWidth || '';
          subBlock.style.maxWidth = originalSubBlockStyles[index].maxWidth || '';
        }
      });
      
      console.log('📸 Restored original layout, sub-blocks, and add buttons visibility');
    }

  } catch (error) {
    console.error('❌ PNG export failed:', error);
    throw error;
  }
};

/**
 * Export diagram as ultra high-quality PNG for print/professional use
 * @param {string} filename - Filename for export
 * @param {Object} customOptions - Additional options
 * @returns {Promise<boolean>} Success status
 */
export const exportDiagramToPNGHQ = async (filename = 'diagram-pos-hq.png', customOptions = {}) => {
  try {
    console.log('📸 Starting ultra high-quality PNG export...');
    
    const diagramContainer = document.querySelector('.flex-diagram-container');
    if (!diagramContainer) {
      throw new Error('Diagramme non trouvé');
    }

    // Hide all "Ajouter" buttons during export
    const addButtons = document.querySelectorAll('.add-button');
    const originalDisplay = [];
    
    addButtons.forEach((button, index) => {
      originalDisplay[index] = button.style.display;
      button.style.display = 'none';
    });

    console.log(`📸 Hidden ${addButtons.length} add buttons for professional export`);

    // Temporarily modify the diagram layout for ultra-wide presentation
    const diagramGrid = document.querySelector('.diagram-grid');
    const originalGridColumns = diagramGrid ? diagramGrid.style.gridTemplateColumns : '';
    const originalContainerWidth = diagramContainer.style.width;
    
    // Make the diagram ultra-wide for professional presentation
    if (diagramGrid) {
      // Use ultra-wide grid columns for maximum horizontal spread
      diagramGrid.style.gridTemplateColumns = '3fr 6fr 4fr'; // Even wider than standard export
    }
    
    // Force container to be ultra-wide
    diagramContainer.style.width = '3200px'; // Ultra-wide layout
    diagramContainer.style.minWidth = '3200px';

    // Override sub-block layout for ultra-wide presentation
    const subBlocks = document.querySelectorAll('.sub-block');
    const originalSubBlockStyles = [];
    
    subBlocks.forEach((subBlock, index) => {
      // Store original styles
      originalSubBlockStyles[index] = {
        flex: subBlock.style.flex,
        minWidth: subBlock.style.minWidth,
        maxWidth: subBlock.style.maxWidth
      };
      
      // Apply ultra-wide layout - allow even more sub-blocks per row
      subBlock.style.flex = '1 1 calc(25% - 9px)'; // 4 columns for ultra-wide
      subBlock.style.minWidth = '160px'; // Smaller min-width for more columns
      subBlock.style.maxWidth = 'none'; // Remove max-width constraint
    });

    console.log(`📸 Temporarily set ultra-wide diagram layout and ${subBlocks.length} sub-blocks for professional export`);

    // Wait for layout to settle
    await new Promise(resolve => setTimeout(resolve, 300));

    // Calculate dimensions after layout change
    const originalWidth = diagramContainer.scrollWidth;
    const originalHeight = diagramContainer.scrollHeight;
    
    const ultraWideWidth = Math.max(originalWidth, 3200); // Ultra-wide width
    const targetHeight = originalHeight;

    const defaultOptions = {
      backgroundColor: '#f0f2f5',
      scale: 3, // Ultra-high resolution for print quality
      useCORS: true,
      allowTaint: false,
      logging: false,
      width: ultraWideWidth,
      height: targetHeight,
      scrollX: 0,
      scrollY: 0,
      foreignObjectRendering: false,
      imageTimeout: 45000, // Longer timeout for high-res capture
      ...customOptions
    };

    console.log(`📸 Capturing ultra HQ diagram at ${ultraWideWidth}x${targetHeight}...`);

    try {
      const canvas = await html2canvas(diagramContainer, defaultOptions);
      
      return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (!blob) {
            reject(new Error('Échec de la génération de l\'image haute qualité'));
            return;
          }

          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = filename;
          
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
          
          console.log('✅ Ultra high-quality PNG export completed:', filename);
          resolve(true);
        }, 'image/png', 1.0); // Maximum quality
      });

    } finally {
      // Always restore original layout and buttons
      addButtons.forEach((button, index) => {
        button.style.display = originalDisplay[index] || '';
      });
      
      // Restore original diagram layout
      if (diagramGrid) {
        diagramGrid.style.gridTemplateColumns = originalGridColumns;
      }
      diagramContainer.style.width = originalContainerWidth;
      diagramContainer.style.minWidth = '';
      
      // Restore original sub-block styles
      subBlocks.forEach((subBlock, index) => {
        if (originalSubBlockStyles[index]) {
          subBlock.style.flex = originalSubBlockStyles[index].flex || '';
          subBlock.style.minWidth = originalSubBlockStyles[index].minWidth || '';
          subBlock.style.maxWidth = originalSubBlockStyles[index].maxWidth || '';
        }
      });
      
      console.log('📸 Restored original ultra-wide layout, sub-blocks, and add buttons visibility');
    }

  } catch (error) {
    console.error('❌ Ultra high-quality PNG export failed:', error);
    throw error;
  }
};