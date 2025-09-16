import React, { useRef, useEffect, useState } from 'react';
import { Card, Switch, Space, Typography, Tooltip, Slider, Button } from 'antd';
import { 
  NodeIndexOutlined, 
  LinkOutlined, 
  EyeOutlined, 
  SettingOutlined,
  PartitionOutlined
} from '@ant-design/icons';

const { Text } = Typography;

const NetworkVisualization = ({ 
  applications = [], 
  existingLinks = [], 
  predictedLinks = [] 
}) => {
  const svgRef = useRef(null);
  const [showPredicted, setShowPredicted] = useState(true);
  const [showExisting, setShowExisting] = useState(true);
  const [minSimilarity, setMinSimilarity] = useState(0.3);
  const [layoutMode, setLayoutMode] = useState('circle'); // 'circle' or 'grid'

  // Filter predicted links based on similarity threshold
  const filteredPredictedLinks = predictedLinks.filter(
    link => (link.similarity_score || 0) >= minSimilarity
  );

  useEffect(() => {
    if (!svgRef.current || applications.length === 0) return;

    // Clear previous content
    const svg = svgRef.current;
    svg.innerHTML = '';

    // Set up dimensions - adaptive height based on number of nodes
    const width = 800;
    const baseHeight = 400;
    const adaptiveHeight = Math.max(baseHeight, applications.length * 60 + 200);
    const height = Math.min(adaptiveHeight, 600); // Cap at 600px
    const centerX = width / 2;
    const centerY = height / 2;

    // Create SVG viewBox
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('width', '100%');
    svg.setAttribute('height', `${height}px`);

    // Position nodes based on selected layout mode
    const nodePositions = applications.map((app, index) => {
      const nodeRadius = applications.length > 8 ? 20 : applications.length > 5 ? 25 : 30;
      
      if (layoutMode === 'grid' && applications.length > 6) {
        // Grid layout for dense networks
        const cols = Math.ceil(Math.sqrt(applications.length));
        const rows = Math.ceil(applications.length / cols);
        const cellWidth = (width - 200) / cols;  // Leave margins
        const cellHeight = (height - 150) / rows;
        
        const row = Math.floor(index / cols);
        const col = index % cols;
        
        return {
          id: app.nom_application,
          x: 100 + col * cellWidth + cellWidth / 2,
          y: 75 + row * cellHeight + cellHeight / 2,
          app: app
        };
      } else {
        // Circular layout (improved)
        const angle = (2 * Math.PI * index) / applications.length;
        const labelHeight = 35; // Space for labels
        const minSpacing = nodeRadius * 2.5 + labelHeight; // More generous spacing
        
        // Calculate minimum radius needed to prevent overlap
        const circumference = applications.length * minSpacing;
        const minRadiusFromCircumference = circumference / (2 * Math.PI);
        
        // Use the larger of: minimum from circumference or 35% of available space
        const availableRadius = Math.min(width, height) / 2 - 120; // More generous margins
        const actualRadius = Math.max(minRadiusFromCircumference, availableRadius * 0.35);
        
        return {
          id: app.nom_application,
          x: centerX + actualRadius * Math.cos(angle),
          y: centerY + actualRadius * Math.sin(angle),
          app: app
        };
      }
    });

    // Helper to find node position by name
    const findNodePosition = (nodeName) => {
      return nodePositions.find(pos => pos.id === nodeName);
    };

    // Create gradient definitions for links
    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    
    // Gradient for existing links
    const existingGradient = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
    existingGradient.id = 'existingLinkGradient';
    existingGradient.innerHTML = `
      <stop offset="0%" style="stop-color:#89e89c;stop-opacity:0.8" />
      <stop offset="100%" style="stop-color:#89e89c;stop-opacity:0.3" />
    `;
    defs.appendChild(existingGradient);

    // Gradient for predicted links
    const predictedGradient = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
    predictedGradient.id = 'predictedLinkGradient';
    predictedGradient.innerHTML = `
      <stop offset="0%" style="stop-color:#52c41a;stop-opacity:0.9" />
      <stop offset="100%" style="stop-color:#52c41a;stop-opacity:0.4" />
    `;
    defs.appendChild(predictedGradient);

    svg.appendChild(defs);

    // Draw existing links
    if (showExisting) {
      existingLinks.forEach((link, index) => {
        const sourcePos = findNodePosition(link.source);
        const targetPos = findNodePosition(link.target);
        
        if (sourcePos && targetPos) {
          const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
          line.setAttribute('x1', sourcePos.x);
          line.setAttribute('y1', sourcePos.y);
          line.setAttribute('x2', targetPos.x);
          line.setAttribute('y2', targetPos.y);
          line.setAttribute('stroke', 'url(#existingLinkGradient)');
          line.setAttribute('stroke-width', Math.max(2, (link.weight || 0.5) * 4));
          line.setAttribute('stroke-dasharray', '5,5');
          
          // Add tooltip
          const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
          title.textContent = `Lien existant: ${link.source} → ${link.target} (${((link.weight || 0.5) * 100).toFixed(0)}%)`;
          line.appendChild(title);
          
          svg.appendChild(line);
        }
      });
    }

    // Draw predicted links
    if (showPredicted) {
      filteredPredictedLinks.forEach((link, index) => {
        const sourcePos = findNodePosition(link.source);
        const targetPos = findNodePosition(link.target);
        
        if (sourcePos && targetPos) {
          const similarity = link.similarity_score || 0;
          const priority = link.priority_score || 0;
          
          const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
          line.setAttribute('x1', sourcePos.x);
          line.setAttribute('y1', sourcePos.y);
          line.setAttribute('x2', targetPos.x);
          line.setAttribute('y2', targetPos.y);
          line.setAttribute('stroke', 'url(#predictedLinkGradient)');
          line.setAttribute('stroke-width', Math.max(1, similarity * 6));
          line.setAttribute('opacity', 0.7 + (priority * 0.3));
          
          // Add animation for high priority links
          if (priority > 0.6) {
            const animate = document.createElementNS('http://www.w3.org/2000/svg', 'animate');
            animate.setAttribute('attributeName', 'opacity');
            animate.setAttribute('values', '0.7;1.0;0.7');
            animate.setAttribute('dur', '2s');
            animate.setAttribute('repeatCount', 'indefinite');
            line.appendChild(animate);
          }
          
          // Add tooltip
          const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
          title.textContent = `Lien recommandé: ${link.source} → ${link.target}\nSimilarité: ${(similarity * 100).toFixed(1)}%\nPriorité: ${(priority * 100).toFixed(1)}%`;
          line.appendChild(title);
          
          svg.appendChild(line);
        }
      });
    }

    // Draw nodes
    nodePositions.forEach((pos, index) => {
      // Calculate adaptive node size based on number of nodes
      const nodeRadius = applications.length > 8 ? 20 : applications.length > 5 ? 25 : 30;
      const hoverRadius = nodeRadius + 5;
      
      // Node circle
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', pos.x);
      circle.setAttribute('cy', pos.y);
      circle.setAttribute('r', nodeRadius);
      circle.setAttribute('fill', '#89e89c');
      circle.setAttribute('stroke', '#ffffff');
      circle.setAttribute('stroke-width', 3);
      circle.setAttribute('filter', 'drop-shadow(0 2px 4px rgba(0,0,0,0.2))');
      
      // Add hover effect
      circle.addEventListener('mouseenter', () => {
        circle.setAttribute('r', hoverRadius);
        circle.setAttribute('fill', '#40a9ff');
      });
      circle.addEventListener('mouseleave', () => {
        circle.setAttribute('r', nodeRadius);
        circle.setAttribute('fill', '#89e89c');
      });
      
      // Add tooltip
      const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
      title.textContent = `${pos.app.nom_application}\nType: ${pos.app.type_application || 'N/A'}\nTechnologie: ${pos.app.technologie || 'N/A'}`;
      circle.appendChild(title);
      
      svg.appendChild(circle);
      
      // Node label with better positioning and wrapping
      const name = pos.app.nom_application || 'App';
      const labelY = pos.y + nodeRadius + 18;
      
      // Handle long names with better wrapping
      if (name.length > 15) {
        // Split long names into two lines
        const words = name.split(' ');
        if (words.length > 1) {
          // Multi-word: split by words
          const midPoint = Math.ceil(words.length / 2);
          const line1 = words.slice(0, midPoint).join(' ');
          const line2 = words.slice(midPoint).join(' ');
          
          // First line
          const text1 = document.createElementNS('http://www.w3.org/2000/svg', 'text');
          text1.setAttribute('x', pos.x);
          text1.setAttribute('y', labelY);
          text1.setAttribute('text-anchor', 'middle');
          text1.setAttribute('font-family', 'Arial, sans-serif');
          text1.setAttribute('font-size', '11px');
          text1.setAttribute('font-weight', 'bold');
          text1.setAttribute('fill', '#333');
          text1.textContent = line1;
          svg.appendChild(text1);
          
          // Second line
          const text2 = document.createElementNS('http://www.w3.org/2000/svg', 'text');
          text2.setAttribute('x', pos.x);
          text2.setAttribute('y', labelY + 14);
          text2.setAttribute('text-anchor', 'middle');
          text2.setAttribute('font-family', 'Arial, sans-serif');
          text2.setAttribute('font-size', '11px');
          text2.setAttribute('font-weight', 'bold');
          text2.setAttribute('fill', '#333');
          text2.textContent = line2;
          svg.appendChild(text2);
        } else {
          // Single long word: truncate with ellipsis
          const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
          text.setAttribute('x', pos.x);
          text.setAttribute('y', labelY);
          text.setAttribute('text-anchor', 'middle');
          text.setAttribute('font-family', 'Arial, sans-serif');
          text.setAttribute('font-size', '11px');
          text.setAttribute('font-weight', 'bold');
          text.setAttribute('fill', '#333');
          text.textContent = name.substring(0, 12) + '...';
          svg.appendChild(text);
        }
      } else {
        // Short name: single line
        const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        text.setAttribute('x', pos.x);
        text.setAttribute('y', labelY);
        text.setAttribute('text-anchor', 'middle');
        text.setAttribute('font-family', 'Arial, sans-serif');
        text.setAttribute('font-size', '12px');
        text.setAttribute('font-weight', 'bold');
        text.setAttribute('fill', '#333');
        text.textContent = name;
        svg.appendChild(text);
      }
    });

    // Add legend
    const legend = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    legend.setAttribute('transform', 'translate(20, 20)');
    
    // Existing links legend
    if (showExisting && existingLinks.length > 0) {
      const existingLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      existingLine.setAttribute('x1', 0);
      existingLine.setAttribute('y1', 0);
      existingLine.setAttribute('x2', 20);
      existingLine.setAttribute('y2', 0);
      existingLine.setAttribute('stroke', '#89e89c');
      existingLine.setAttribute('stroke-width', 3);
      existingLine.setAttribute('stroke-dasharray', '5,5');
      legend.appendChild(existingLine);
      
      const existingText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      existingText.setAttribute('x', 25);
      existingText.setAttribute('y', 5);
      existingText.setAttribute('font-family', 'Arial, sans-serif');
      existingText.setAttribute('font-size', '12px');
      existingText.setAttribute('fill', '#666');
      existingText.textContent = `Liens existants (${existingLinks.length})`;
      legend.appendChild(existingText);
    }
    
    // Predicted links legend
    if (showPredicted && filteredPredictedLinks.length > 0) {
      const yOffset = showExisting && existingLinks.length > 0 ? 20 : 0;
      
      const predictedLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      predictedLine.setAttribute('x1', 0);
      predictedLine.setAttribute('y1', yOffset);
      predictedLine.setAttribute('x2', 20);
      predictedLine.setAttribute('y2', yOffset);
      predictedLine.setAttribute('stroke', '#52c41a');
      predictedLine.setAttribute('stroke-width', 3);
      legend.appendChild(predictedLine);
      
      const predictedText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      predictedText.setAttribute('x', 25);
      predictedText.setAttribute('y', yOffset + 5);
      predictedText.setAttribute('font-family', 'Arial, sans-serif');
      predictedText.setAttribute('font-size', '12px');
      predictedText.setAttribute('fill', '#666');
      predictedText.textContent = `Liens recommandés (${filteredPredictedLinks.length})`;
      legend.appendChild(predictedText);
    }
    
    svg.appendChild(legend);

  }, [applications, existingLinks, filteredPredictedLinks, showExisting, showPredicted, layoutMode]);

  if (applications.length === 0) {
    return (
      <Card>
        <div style={{ textAlign: 'center', padding: '40px 0', color: '#999' }}>
          <NodeIndexOutlined style={{ fontSize: '48px', marginBottom: '16px' }} />
          <div>Aucune application à visualiser</div>
        </div>
      </Card>
    );
  }

  return (
    <Card 
      title={
        <Space>
          <NodeIndexOutlined />
          <span>Visualisation du Réseau</span>
        </Space>
      }
      extra={
        <Space>
          <Tooltip title="Mode de disposition">
            <Button 
              size="small" 
              onClick={() => setLayoutMode(layoutMode === 'circle' ? 'grid' : 'circle')}
              icon={layoutMode === 'circle' ? <PartitionOutlined /> : <NodeIndexOutlined />}
            >
              {layoutMode === 'circle' ? 'Grille' : 'Cercle'}
            </Button>
          </Tooltip>
          <Tooltip title="Afficher les liens existants">
            <Switch
              checked={showExisting}
              onChange={setShowExisting}
              checkedChildren={<LinkOutlined />}
              unCheckedChildren={<LinkOutlined />}
              disabled={existingLinks.length === 0}
            />
          </Tooltip>
          <Tooltip title="Afficher les liens prédits">
            <Switch
              checked={showPredicted}
              onChange={setShowPredicted}
              checkedChildren={<EyeOutlined />}
              unCheckedChildren={<EyeOutlined />}
              disabled={predictedLinks.length === 0}
            />
          </Tooltip>
        </Space>
      }
      size="small"
    >
      {/* Controls */}
      <div style={{ marginBottom: '16px', padding: '8px 0', borderBottom: '1px solid #f0f0f0' }}>
        <Space align="center">
          <SettingOutlined />
          <Text>Seuil de similarité pour les liens prédits:</Text>
          <div style={{ width: '200px' }}>
            <Slider
              min={0.1}
              max={0.9}
              step={0.1}
              value={minSimilarity}
              onChange={setMinSimilarity}
              tooltip={{ formatter: (value) => `${(value * 100).toFixed(0)}%` }}
              disabled={predictedLinks.length === 0}
            />
          </div>
          <Text type="secondary">
            Liens affichés: {filteredPredictedLinks.length}/{predictedLinks.length}
          </Text>
        </Space>
      </div>

      {/* SVG Network Visualization */}
      <div style={{ 
        border: '1px solid #f0f0f0', 
        borderRadius: '6px', 
        backgroundColor: '#fafafa',
        overflow: 'hidden'
      }}>
        <svg 
          ref={svgRef}
          style={{ 
            display: 'block',
            background: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)'
          }}
        />
      </div>

      {/* Statistics */}
      <div style={{ 
        marginTop: '16px', 
        padding: '12px', 
        backgroundColor: '#f9f9f9', 
        borderRadius: '4px',
        display: 'flex',
        justifyContent: 'space-around',
        flexWrap: 'wrap',
        gap: '16px'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#89e89c' }}>
            {applications.length}
          </div>
          <div style={{ fontSize: '12px', color: '#666' }}>Applications</div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#89e89c' }}>
            {existingLinks.length}
          </div>
          <div style={{ fontSize: '12px', color: '#666' }}>Liens Existants</div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#52c41a' }}>
            {filteredPredictedLinks.length}
          </div>
          <div style={{ fontSize: '12px', color: '#666' }}>Liens Recommandés</div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#722ed1' }}>
            {applications.length > 1 ? 
              `${(((existingLinks.length + filteredPredictedLinks.length) / (applications.length * (applications.length - 1))) * 100).toFixed(1)}%` : 
              '0%'
            }
          </div>
          <div style={{ fontSize: '12px', color: '#666' }}>Densité Potentielle</div>
        </div>
      </div>
    </Card>
  );
};

export default NetworkVisualization;