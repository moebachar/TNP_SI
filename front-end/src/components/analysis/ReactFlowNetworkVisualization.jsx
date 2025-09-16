import React, { useMemo, useState } from 'react';
import { Card, Switch, Space, Typography, Tooltip, Tag } from 'antd';
import { 
  NodeIndexOutlined, 
  LinkOutlined, 
  EyeOutlined
} from '@ant-design/icons';
import {
  ReactFlow,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  MarkerType
} from 'reactflow';
import 'reactflow/dist/style.css';

const { Text } = Typography;

const ReactFlowNetworkVisualization = ({ 
  applications = [], 
  manualLinks = [],
  interconnections = [],
  predictedLinks = [] 
}) => {
  const [showPredicted, setShowPredicted] = useState(true);
  const [showExisting, setShowExisting] = useState(true);

  // Get only applications that have PREDICTED links (to keep visual clean)
  const connectedApplications = useMemo(() => {
    const appSet = new Set();
    
    // Add only apps from predicted links - this keeps the visual focused
    predictedLinks.forEach(link => {
      appSet.add(link.source);
      appSet.add(link.target);
    });
    
    // Return only applications that have predicted links
    return applications.filter(app => appSet.has(app.nom_application));
  }, [applications, predictedLinks]);

  // Create nodes from connected applications
  const nodes = useMemo(() => {
    const nodeCount = connectedApplications.length;
    
    return connectedApplications.map((app, index) => {
      // Position nodes in a circle or grid based on count
      let position;
      
      if (nodeCount <= 8) {
        // Circular layout for small networks
        const angle = (2 * Math.PI * index) / nodeCount;
        const radius = 200;
        position = {
          x: 400 + radius * Math.cos(angle),
          y: 300 + radius * Math.sin(angle)
        };
      } else {
        // Grid layout for larger networks
        const cols = Math.ceil(Math.sqrt(nodeCount));
        const row = Math.floor(index / cols);
        const col = index % cols;
        position = {
          x: 100 + col * 200,
          y: 100 + row * 150
        };
      }

      return {
        id: app.nom_application,
        type: 'default',
        position,
        data: {
          label: (
            <div style={{ 
              textAlign: 'center', 
              padding: '8px',
              minWidth: '100px',
              background: 'white',
              border: '2px solid #89e89c',
              borderRadius: '8px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
            }}>
              <div style={{ 
                fontWeight: 'bold', 
                fontSize: '12px',
                color: '#89e89c',
                marginBottom: '4px',
                wordBreak: 'break-word'
              }}>
                {app.nom_application}
              </div>
              <div style={{ 
                fontSize: '10px', 
                color: '#666',
                fontStyle: 'italic'
              }}>
                {app.type_application || 'Application'}
              </div>
            </div>
          )
        },
        style: {
          background: 'transparent',
          border: 'none'
        }
      };
    });
  }, [connectedApplications]);

  // Create edges from links
  const edges = useMemo(() => {
    const allEdges = [];
    
    // Combine all existing links (manual + interconnections) into one category
    if (showExisting) {
      // Add manual links
      manualLinks.forEach((link, index) => {
        // Only add if both nodes exist in our connected applications
        const sourceExists = connectedApplications.some(app => app.nom_application === link.source);
        const targetExists = connectedApplications.some(app => app.nom_application === link.target);
        
        if (sourceExists && targetExists) {
          allEdges.push({
            id: `existing-manual-${index}`,
            source: link.source,
            target: link.target,
            type: 'default',
            animated: false,
            style: {
              stroke: '#89e89c',
              strokeWidth: Math.max(2, (link.weight || 0.5) * 4)
            },
            markerEnd: {
              type: MarkerType.ArrowClosed,
              color: '#89e89c',
              width: 15,
              height: 15
            },
            label: `Existant (${((link.weight || 0.5) * 100).toFixed(0)}%)`,
            labelStyle: {
              fontSize: '10px',
              background: '#e6f7ff',
              color: '#89e89c',
              padding: '2px 4px',
              borderRadius: '4px'
            },
            labelBgPadding: [4, 2],
            labelBgBorderRadius: 4,
            labelBgStyle: { fill: '#e6f7ff', fillOpacity: 0.8 }
          });
        }
      });
      
      // Add interconnections - need to convert app IDs to names
      const appIdToName = {};
      if (applications?.length > 0) {
        applications.forEach(app => {
          if (app.id && app.nom_application) {
            appIdToName[app.id] = app.nom_application;
          }
        });
      }
      
      interconnections.forEach((conn, index) => {
        const sourceId = conn.from;
        const targetId = conn.to;
        const source = appIdToName[sourceId] || sourceId; // Fallback to ID if name not found
        const target = appIdToName[targetId] || targetId;
        
        // Only add if both nodes exist in our connected applications
        const sourceExists = connectedApplications.some(app => app.nom_application === source);
        const targetExists = connectedApplications.some(app => app.nom_application === target);
        
        if (sourceExists && targetExists) {
          allEdges.push({
            id: `existing-interconnection-${index}`,
            source: source,
            target: target,
            type: 'default',
            animated: false,
            style: {
              stroke: '#89e89c',
              strokeWidth: Math.max(3, (conn.weight || 0.6) * 4)
            },
            markerEnd: {
              type: MarkerType.ArrowClosed,
              color: '#89e89c',
              width: 15,
              height: 15
            },
            label: `Existant (${((conn.weight || 0.6) * 100).toFixed(0)}%)`,
            labelStyle: {
              fontSize: '10px',
              background: '#e6f7ff',
              color: '#89e89c',
              padding: '2px 4px',
              borderRadius: '4px'
            },
            labelBgPadding: [4, 2],
            labelBgBorderRadius: 4,
            labelBgStyle: { fill: '#e6f7ff', fillOpacity: 0.8 }
          });
        }
      });
    }
    
    // Add predicted links
    if (showPredicted) {
      predictedLinks.forEach((link, index) => {
        // Only add if both nodes exist in our connected applications
        const sourceExists = connectedApplications.some(app => app.nom_application === link.source);
        const targetExists = connectedApplications.some(app => app.nom_application === link.target);
        
        if (sourceExists && targetExists) {
          const similarity = link.similarity_score || 0;
          const priority = link.priority_score || 0;
          
          allEdges.push({
            id: `predicted-${index}`,
            source: link.source,
            target: link.target,
            type: 'default',
            animated: priority > 0.6, // Animate high priority links
            style: {
              stroke: '#52c41a',
              strokeWidth: Math.max(1, similarity * 4),
              strokeOpacity: 0.7 + (priority * 0.3)
            },
            markerEnd: {
              type: MarkerType.ArrowClosed,
              color: '#52c41a',
              width: 12,
              height: 12
            },
            label: `Prédit (${(similarity * 100).toFixed(0)}%)`,
            labelStyle: {
              fontSize: '10px',
              background: '#f6ffed',
              color: '#52c41a',
              padding: '2px 4px',
              borderRadius: '4px'
            },
            labelBgPadding: [4, 2],
            labelBgBorderRadius: 4,
            labelBgStyle: { fill: '#f6ffed', fillOpacity: 0.8 }
          });
        }
      });
    }
    
    return allEdges;
  }, [connectedApplications, manualLinks, interconnections, predictedLinks, showExisting, showPredicted]);

  const [nodesState, setNodes, onNodesChange] = useNodesState(nodes);
  const [edgesState, setEdges, onEdgesChange] = useEdgesState(edges);

  // Update nodes and edges when data changes
  React.useEffect(() => {
    setNodes(nodes);
  }, [nodes, setNodes]);

  React.useEffect(() => {
    setEdges(edges);
  }, [edges, setEdges]);

  if (connectedApplications.length === 0) {
    return (
      <Card>
        <div style={{ textAlign: 'center', padding: '40px 0', color: '#999' }}>
          <NodeIndexOutlined style={{ fontSize: '48px', marginBottom: '16px' }} />
          <div>Aucune application connectée à visualiser</div>
          <div style={{ fontSize: '12px', marginTop: '8px' }}>
            Les applications apparaissent seulement si elles ont des liens existants ou prédits
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card 
      title={
        <Space>
          <NodeIndexOutlined />
          <span>Réseau d'Applications Connectées ({connectedApplications.length} apps)</span>
        </Space>
      }
      extra={
        <Space wrap>
          <Tooltip title="Afficher les liens existants">
            <Switch
              checked={showExisting}
              onChange={setShowExisting}
              checkedChildren={<LinkOutlined />}
              unCheckedChildren={<LinkOutlined />}
              disabled={manualLinks.length === 0 && interconnections.length === 0}
              size="small"
            />
            <Text type="secondary" style={{ fontSize: '10px' }}>
              Existants
            </Text>
          </Tooltip>
          <Tooltip title="Afficher les liens prédits">
            <Switch
              checked={showPredicted}
              onChange={setShowPredicted}
              checkedChildren={<EyeOutlined />}
              unCheckedChildren={<EyeOutlined />}
              disabled={predictedLinks.length === 0}
              size="small"
            />
            <Text type="secondary" style={{ fontSize: '10px' }}>
              Prédits
            </Text>
          </Tooltip>
        </Space>
      }
      size="small"
    >
      {/* Legend */}
      <div style={{ 
        marginBottom: '12px', 
        padding: '8px 12px', 
        backgroundColor: '#fafafa',
        borderRadius: '6px',
        border: '1px solid #f0f0f0'
      }}>
        <Space size="large" wrap>
          <Space size="small">
            <div style={{
              width: '24px',
              height: '3px',
              background: '#89e89c',
              borderRadius: '2px'
            }} />
            <Text style={{ fontSize: '11px' }}>
              Liens Existants - Bleu ({
                manualLinks.filter(link => 
                  connectedApplications.some(app => app.nom_application === link.source) &&
                  connectedApplications.some(app => app.nom_application === link.target)
                ).length + interconnections.filter(conn => {
                  const source = conn.source || conn.from;
                  const target = conn.target || conn.to;
                  return connectedApplications.some(app => app.nom_application === source) &&
                         connectedApplications.some(app => app.nom_application === target);
                }).length
              })
            </Text>
          </Space>
          <Space size="small">
            <div style={{
              width: '24px',
              height: '3px',
              background: '#52c41a',
              borderRadius: '2px'
            }} />
            <Text style={{ fontSize: '11px' }}>
              Liens Prédits - Vert ({predictedLinks.filter(link => 
                connectedApplications.some(app => app.nom_application === link.source) &&
                connectedApplications.some(app => app.nom_application === link.target)
              ).length})
            </Text>
          </Space>
          <Space size="small">
            <div style={{
              width: '24px',
              height: '3px',
              background: '#52c41a',
              borderRadius: '2px',
              animation: 'pulse 2s infinite'
            }} />
            <Text style={{ fontSize: '10px', color: '#666' }}>
              Priorité Élevée (animé)
            </Text>
          </Space>
        </Space>
        
        <style>{`
          @keyframes pulse {
            0%, 100% { opacity: 0.7; }
            50% { opacity: 1; }
          }
        `}</style>
      </div>

      {/* React Flow Visualization */}
      <div style={{ 
        height: '500px',
        border: '1px solid #f0f0f0', 
        borderRadius: '6px',
        backgroundColor: '#fafafa'
      }}>
        <ReactFlow
          nodes={nodesState}
          edges={edgesState}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          fitView
          fitViewOptions={{ padding: 50 }}
        >
          <Controls />
          <Background color="#e6f7ff" gap={20} />
        </ReactFlow>
      </div>

      {/* Statistics */}
      <div style={{ 
        marginTop: '12px', 
        padding: '8px 12px', 
        backgroundColor: '#f9f9f9', 
        borderRadius: '4px',
        display: 'flex',
        justifyContent: 'space-around',
        flexWrap: 'wrap',
        gap: '12px'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '16px', fontWeight: 'bold', color: '#89e89c' }}>
            {connectedApplications.length}
          </div>
          <div style={{ fontSize: '11px', color: '#666' }}>Apps Connectées</div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '16px', fontWeight: 'bold', color: '#89e89c' }}>
            {
              manualLinks.filter(link => 
                connectedApplications.some(app => app.nom_application === link.source) &&
                connectedApplications.some(app => app.nom_application === link.target)
              ).length + interconnections.filter(conn => {
                const source = conn.source || conn.from;
                const target = conn.target || conn.to;
                return connectedApplications.some(app => app.nom_application === source) &&
                       connectedApplications.some(app => app.nom_application === target);
              }).length
            }
          </div>
          <div style={{ fontSize: '11px', color: '#666' }}>Liens Existants</div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '16px', fontWeight: 'bold', color: '#52c41a' }}>
            {predictedLinks.filter(link => 
              connectedApplications.some(app => app.nom_application === link.source) &&
              connectedApplications.some(app => app.nom_application === link.target)
            ).length}
          </div>
          <div style={{ fontSize: '11px', color: '#666' }}>Liens Prédits</div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '16px', fontWeight: 'bold', color: '#722ed1' }}>
            {Math.round((predictedLinks.reduce((sum, link) => sum + (link.similarity_score || 0), 0) / Math.max(predictedLinks.length, 1)) * 100)}%
          </div>
          <div style={{ fontSize: '11px', color: '#666' }}>Similarité Moy.</div>
        </div>
      </div>
    </Card>
  );
};

export default ReactFlowNetworkVisualization;