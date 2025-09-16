/**
 * Simple color palette for application labels
 * 100 distinct colors for applications
 */

export const COLOR_PALETTE = [
  // Blues
  "#2196F3", "#1976D2", "#0D47A1", "#03A9F4", "#0288D1",
  "#01579B", "#00BCD4", "#0097A7", "#006064", "#4FC3F7",
  
  // Greens
  "#4CAF50", "#388E3C", "#1B5E20", "#8BC34A", "#689F38",
  "#33691E", "#00E676", "#00C853", "#00695C", "#81C784",
  
  // Oranges
  "#FF9800", "#F57C00", "#E65100", "#FF5722", "#D84315",
  "#BF360C", "#FF6F00", "#FF8F00", "#FFA000", "#FFB74D",
  
  // Purples
  "#9C27B0", "#7B1FA2", "#4A148C", "#673AB7", "#512DA8",
  "#311B92", "#E1BEE7", "#CE93D8", "#BA68C8", "#AB47BC",
  
  // Reds
  "#F44336", "#D32F2F", "#B71C1C", "#E91E63", "#C2185B",
  "#880E4F", "#FF1744", "#F50057", "#C51162", "#EF5350",
  
  // Teals
  "#009688", "#00796B", "#004D40", "#26A69A", "#4DB6AC",
  "#80CBC4", "#B2DFDB", "#E0F2F1", "#00E5FF", "#00B8D4",
  
  // Yellows
  "#FFEB3B", "#FBC02D", "#F57F17", "#FF9800", "#FF8F00",
  "#FF6F00", "#FFC107", "#FFB300", "#FFA000", "#FFCC02",
  
  // Pinks
  "#E91E63", "#C2185B", "#AD1457", "#880E4F", "#F8BBD9",
  "#F48FB1", "#F06292", "#EC407A", "#E1BEE7", "#D1C4E9",
  
  // Deep Colors
  "#607D8B", "#455A64", "#263238", "#795548", "#5D4037",
  "#3E2723", "#424242", "#212121", "#37474F", "#546E7A",
  
  // Additional vibrant colors
  "#FF5252", "#FF4081", "#E040FB", "#7C4DFF", "#536DFE",
  "#448AFF", "#40C4FF", "#18FFFF", "#64FFDA", "#69F0AE",
  "#B2FF59", "#EEFF41", "#FFFF00", "#FFD740", "#FFAB40",
  "#FF6E40", "#FF3D00", "#DD2C00", "#D50000", "#C62828",
  "#8E24AA", "#5E35B1", "#3949AB", "#1E88E5", "#039BE5",
  "#00ACC1", "#00897B", "#43A047", "#689F38", "#827717",
  "#AFB42B", "#9E9D24", "#F9A825", "#FF8F00", "#FF6F00",
  "#E65100", "#BF360C", "#5D4037", "#424242", "#37474F"
];

/**
 * Get color by application ID
 * @param {number} id - Application ID (1, 2, 3, ...)
 * @returns {string} - Hex color code
 */
export function getColorById(id) {
  if (!id || id < 1) {
    return COLOR_PALETTE[0]; // Default to first color
  }
  
  // Use modulo to cycle through colors if we have more than 100 apps
  const colorIndex = (id - 1) % COLOR_PALETTE.length;
  return COLOR_PALETTE[colorIndex];
}

/**
 * Get color by zero-based index
 * @param {number} index - Zero-based index (0, 1, 2, ...)
 * @returns {string} - Hex color code
 */
export function getColorByIndex(index) {
  if (index < 0) {
    return COLOR_PALETTE[0];
  }
  
  const colorIndex = index % COLOR_PALETTE.length;
  return COLOR_PALETTE[colorIndex];
}