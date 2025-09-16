/**
 * Links Page - Dedicated page for viewing and managing application links
 */

import React, { useMemo, useEffect, useState, useCallback } from 'react';
import { Card, Table, Tag, Typography, Space, Statistic, Row, Col, Empty, Tooltip, Button, Spin, Modal, Form, Select, Input, message } from 'antd';
import { LinkOutlined, NodeIndexOutlined, ArrowRightOutlined, InfoCircleOutlined, HomeOutlined, ReloadOutlined, PlusOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useFlexDiagramStore } from '../store/flexDiagramStore';
import { useDatasetStore } from '../store/datasetStore';
import apiService from '../services/apiService';
import ReactFlow, { 
  Controls, 
  Background, 
  useNodesState, 
  useEdgesState,
  ConnectionMode,
  Position
} from 'reactflow';
import 'reactflow/dist/style.css';

const { Title, Text } = Typography;

// Helper function to analyze application data and determine what meaningful info can be shown
const analyzeApplicationConnection = (sourceApp, targetApp, applications) => {
  // Find full application data from backend
  const findApp = (name) => applications?.find(app => 
    (app.nom_application || '').toLowerCase() === name.toLowerCase()
  );

  const sourceAppData = findApp(sourceApp);
  const targetAppData = findApp(targetApp);

  if (!sourceAppData || !targetAppData) {
    return { hasData: false, insights: [] };
  }

  const insights = [];

  // Helper to safely split pipe-separated values
  const splitValues = (value) => {
    if (!value || typeof value !== 'string') return [];
    return value.split('|').map(v => v.trim()).filter(v => v);
  };

  // Analyze protocols
  const sourceProtocols = splitValues(sourceAppData.protocoles_supportes);
  const targetProtocols = splitValues(targetAppData.protocoles_supportes);
  const commonProtocols = sourceProtocols.filter(p => targetProtocols.includes(p));
  
  if (commonProtocols.length > 0) {
    insights.push({
      type: 'Protocoles Communs',
      value: commonProtocols.join(', '),
      color: 'blue',
      priority: 1
    });
  }

  // Analyze data formats
  const sourceFormats = splitValues(sourceAppData.formats_donnees_supportes);
  const targetFormats = splitValues(targetAppData.formats_donnees_supportes);
  const commonFormats = sourceFormats.filter(f => targetFormats.includes(f));
  
  if (commonFormats.length > 0) {
    insights.push({
      type: 'Formats de Données',
      value: commonFormats.join(', '),
      color: 'green',
      priority: 2
    });
  }

  // Analyze integration capabilities
  const sourceCapabilities = splitValues(sourceAppData.integration_capabilities);
  const targetCapabilities = splitValues(targetAppData.integration_capabilities);
  const commonCapabilities = sourceCapabilities.filter(c => targetCapabilities.includes(c));
  
  if (commonCapabilities.length > 0) {
    insights.push({
      type: 'Intégration',
      value: commonCapabilities.join(', '),
      color: 'purple',
      priority: 3
    });
  }

  // Analyze technology compatibility
  const sourceTech = sourceAppData.technologie || '';
  const targetTech = targetAppData.technologie || '';
  if (sourceTech && targetTech && sourceTech.toLowerCase() === targetTech.toLowerCase()) {
    insights.push({
      type: 'Même Technologie',
      value: sourceTech,
      color: 'orange',
      priority: 4
    });
  }

  // Analyze environment/deployment
  const sourceEnv = splitValues(sourceAppData.environnement_deploiement);
  const targetEnv = splitValues(targetAppData.environnement_deploiement);
  const commonEnv = sourceEnv.filter(e => targetEnv.includes(e));
  
  if (commonEnv.length > 0) {
    insights.push({
      type: 'Environnement',
      value: commonEnv.join(', '),
      color: 'cyan',
      priority: 5
    });
  }

  // Analyze sector compatibility
  const sourceSector = sourceAppData.secteur_utilisation || '';
  const targetSector = targetAppData.secteur_utilisation || '';
  if (sourceSector && targetSector && sourceSector.toLowerCase() === targetSector.toLowerCase()) {
    insights.push({
      type: 'Même Secteur',
      value: sourceSector,
      color: 'gold',
      priority: 6
    });
  }

  // Sort insights by priority to show most relevant first
  insights.sort((a, b) => a.priority - b.priority);

  return { 
    hasData: insights.length > 0, 
    insights: insights.slice(0, 3) // Show max 3 most relevant insights
  };
};


const getWeightColor = (weight) => {
  if (weight >= 0.8) return '#52c41a'; // Green
  if (weight >= 0.5) return '#89e89c'; // Blue
  return '#faad14'; // Orange
};

const LinksPage = () => {
  const navigate = useNavigate();
  const { 
    diagram, 
    links: manualLinks, 
    addLink, 
    removeLink, 
    updateLink 
  } = useFlexDiagramStore();
  const { datasets, applications, links: allLinks, loadDatasets, isLoading: datasetsLoading, error: datasetsError } = useDatasetStore();
  const [filteredLinks, setFilteredLinks] = useState([]);
  const [interoperabilityScore, setInteroperabilityScore] = useState(null);
  const [scoreLoading, setScoreLoading] = useState(false);
  
  // Modal state for adding new links
  const [isAddLinkModalOpen, setIsAddLinkModalOpen] = useState(false);
  const [addLinkForm] = Form.useForm();
  
  // Confirmation modal state for low compatibility links
  const [isLowCompatibilityModalOpen, setIsLowCompatibilityModalOpen] = useState(false);
  const [pendingLink, setPendingLink] = useState(null);

  // Extract all applications from the diagram
  const allApps = useMemo(() => {
    if (!diagram?.structure?.blocks) return [];
    
    const apps = [];
    const blocks = diagram.structure.blocks;
    
    // The XML import puts applications in blocks.applications.items with 'name' field
    if (blocks.applications?.items) {
      blocks.applications.items.forEach(app => {
        if (app && app.name) {
          apps.push({
            nom_application: app.name, // Normalize to nom_application for consistency
            ...app
          });
        }
      });
    }
    
    // Also check functional blocks for applications
    Object.values(blocks).forEach(block => {
      if (block.subBlocks) {
        block.subBlocks.forEach(subBlock => {
          if (subBlock.functions) {
            subBlock.functions.forEach(func => {
              if (func.applications) {
                func.applications.forEach(app => {
                  const appName = app.nom_application || app.name;
                  if (appName && !apps.find(existingApp => existingApp.nom_application === appName)) {
                    apps.push({
                      nom_application: appName,
                      ...app
                    });
                  }
                });
              }
            });
          }
        });
      }
    });
    
    return apps;
  }, [diagram]);

  // Calculate compatibility weight between two applications (JavaScript version of Python logic)
  const calculateLinkWeight = (sourceAppName, targetAppName) => {
    // Find the applications in the backend data
    const sourceApp = applications?.find(app => 
      (app.nom_application || '').toLowerCase() === sourceAppName.toLowerCase()
    );
    const targetApp = applications?.find(app => 
      (app.nom_application || '').toLowerCase() === targetAppName.toLowerCase()
    );

    if (!sourceApp || !targetApp) {
      console.warn('Apps not found in backend data, using default weight');
      return 0.5;
    }

    // Features to consider for compatibility (same as Python)
    const compatibilityFeatures = [
      'type_application',
      'architecture', 
      'environnement',
      'technologie',
      'base_donnees',
      'protocoles_supportes',
      'formats_donnees_supportes',
      'secteur_utilisation',
      'fonction'
    ];

    let compatibilityScore = 0;
    let totalFeatures = 0;

    compatibilityFeatures.forEach(feature => {
      const val1 = String(sourceApp[feature] || '').toLowerCase().trim();
      const val2 = String(targetApp[feature] || '').toLowerCase().trim();

      if (val1 && val2 && val1 !== 'nan' && val2 !== 'nan') {
        totalFeatures += 1;

        // Check for exact match
        if (val1 === val2) {
          compatibilityScore += 1.0;
        }
        // Check for partial match (for multi-value fields)
        else if (val1.includes('|') || val2.includes('|')) {
          const items1 = new Set(val1.split('|').map(item => item.trim()).filter(item => item));
          const items2 = new Set(val2.split('|').map(item => item.trim()).filter(item => item));
          
          const intersection = new Set([...items1].filter(x => items2.has(x)));
          if (intersection.size > 0) {
            // Require significant overlap, not just one shared item
            const overlapRatio = intersection.size / Math.min(items1.size, items2.size);
            if (overlapRatio >= 0.5) { // At least 50% overlap
              compatibilityScore += 0.5;
            }
          }
        }
      }
    });

    // Calculate final weight
    if (totalFeatures > 0) {
      const weight = compatibilityScore / totalFeatures;
      return Math.round(weight * 1000) / 1000; // Round to 3 decimal places
    }

    return 0.5; // Default weight if no features to compare
  };

  // Handle adding a new link
  const handleAddLink = async (values) => {
    try {
      const { source, target, description } = values;
      
      // Check if link already exists
      const existingLink = filteredLinks.find(link => 
        (link.source === source && link.target === target) ||
        (link.source === target && link.target === source)
      );
      
      if (existingLink) {
        message.error('Un lien existe déjà entre ces applications');
        return;
      }

      // Calculate weight based on compatibility
      const calculatedWeight = calculateLinkWeight(source, target);
      
      if (calculatedWeight <= 0.5) {
        // Show low compatibility confirmation modal
        setPendingLink({ source, target, weight: calculatedWeight, description });
        setIsLowCompatibilityModalOpen(true);
      } else {
        createNewLink(source, target, calculatedWeight, description);
      }
    } catch (error) {
      console.error('Error adding link:', error);
      message.error('Erreur lors de l\'ajout du lien');
    }
  };

  // Create the new link and update state
  const createNewLink = (source, target, weight, description = '') => {
    const newLinkData = {
      source,
      target,
      weight,
      description,
      manual: true, // Mark as manually created
      status: 'active'
    };

    // Add to diagram store (will be saved with XML)
    const newLink = addLink(newLinkData);
    
    // Close modal and reset form
    setIsAddLinkModalOpen(false);
    addLinkForm.resetFields();
    
    message.success(`Lien créé avec succès! Compatibilité: ${(weight * 100).toFixed(1)}%`);
  };

  // Get available applications for the dropdowns
  const availableApps = allApps.map(app => ({
    value: app.nom_application || app.name,
    label: app.nom_application || app.name
  }));

  // Handle low compatibility confirmation
  const handleConfirmLowCompatibility = () => {
    if (pendingLink) {
      createNewLink(pendingLink.source, pendingLink.target, pendingLink.weight, pendingLink.description);
    }
    setIsLowCompatibilityModalOpen(false);
    setPendingLink(null);
  };

  const handleCancelLowCompatibility = () => {
    setIsLowCompatibilityModalOpen(false);
    setPendingLink(null);
  };

  // Calculate interoperability score for current SI
  const calculateScore = async () => {
    if (!allApps || allApps.length < 2) {
      setInteroperabilityScore(null);
      return;
    }

    setScoreLoading(true);
    try {
      // Prepare SI data for scoring - need to map diagram apps to backend format
      const siApplications = allApps.map(app => {
        // Find matching backend application data
        const backendApp = applications?.find(backendApp => 
          (backendApp.nom_application || '').toLowerCase() === (app.nom_application || '').toLowerCase()
        );

        // Merge diagram app data with backend data, preferring backend for technical details
        return {
          nom_application: app.nom_application || app.name,
          technologie: backendApp?.technologie || '',
          protocoles_supportes: backendApp?.protocoles_supportes || '',
          formats_donnees_supportes: backendApp?.formats_donnees_supportes || '',
          integration_capabilities: backendApp?.integration_capabilities || '',
          architecture: backendApp?.architecture || '',
          base_donnees: backendApp?.base_donnees || '',
          environnement_deploiement: backendApp?.environnement_deploiement || '',
          secteur_utilisation: backendApp?.secteur_utilisation || '',
          type_application: backendApp?.type_application || '',
          description_complete: backendApp?.description_complete || app.description || '',
          fonction: backendApp?.fonction || '',
          ...backendApp // Include all other backend fields
        };
      });

      const siLinks = filteredLinks.map(link => ({
        source: link.source,
        target: link.target,
        weight: link.weight
      }));

      const response = await apiService.calculateInteroperabilityScore({
        applications: siApplications,
        links: siLinks
      });

      if (response.status === 'success') {
        setInteroperabilityScore(response.data);
        console.log('📊 Interoperability score calculated:', response.data.score_global);
      } else {
        console.error('Failed to calculate interoperability score:', response.message);
        setInteroperabilityScore(null);
      }
    } catch (error) {
      console.error('Error calculating interoperability score:', error);
      setInteroperabilityScore(null);
    } finally {
      setScoreLoading(false);
    }
  };

  // Load datasets on component mount
  useEffect(() => {
    if (!allLinks || allLinks.length === 0) {
      loadDatasets();
    }
  }, [allLinks, loadDatasets]);

  // Combine backend links with manual links for display
  useEffect(() => {
    if (allApps.length < 2) {
      setFilteredLinks([]);
      return;
    }

    const siAppNames = allApps.map(app => (app.nom_application || app.name).toLowerCase());
    const combinedLinks = [];

    // 1. Add relevant backend links
    if (allLinks && Array.isArray(allLinks)) {
      const relevantBackendLinks = allLinks.filter(link => {
        const sourceLower = (link.source || '').toLowerCase();
        const targetLower = (link.target || '').toLowerCase();
        
        return siAppNames.includes(sourceLower) && siAppNames.includes(targetLower);
      });

      // Transform backend links
      relevantBackendLinks.forEach((link, index) => {
        const weight = parseFloat(link.weight || 0.5);
        
        const analysisResult = analyzeApplicationConnection(
          link.source, 
          link.target, 
          applications
        );
        
        combinedLinks.push({
          id: `backend-${index}`,
          source: link.source,
          target: link.target,
          weight: weight,
          status: 'active',
          manual: false,
          analysis: analysisResult
        });
      });
    }

    // 2. Add manual links from diagram store
    if (manualLinks && Array.isArray(manualLinks)) {
      const relevantManualLinks = manualLinks.filter(link => {
        const sourceLower = (link.source || '').toLowerCase();
        const targetLower = (link.target || '').toLowerCase();
        
        return siAppNames.includes(sourceLower) && siAppNames.includes(targetLower);
      });

      relevantManualLinks.forEach(link => {
        const analysisResult = analyzeApplicationConnection(
          link.source, 
          link.target, 
          applications
        );
        
        combinedLinks.push({
          id: link.id,
          source: link.source,
          target: link.target,
          weight: link.weight,
          status: link.status || 'active',
          manual: true,
          description: link.description,
          createdAt: link.createdAt,
          analysis: analysisResult
        });
      });
    }

    setFilteredLinks(combinedLinks);
    console.log(`🔗 Combined links: ${combinedLinks.length} (${combinedLinks.filter(l => l.manual).length} manual)`);
  }, [allLinks, allApps, manualLinks, applications]);

  // Calculate interoperability score when SI data is available
  useEffect(() => {
    if (applications && allApps.length >= 2 && filteredLinks.length >= 0) {
      calculateScore();
    }
  }, [applications, allApps, filteredLinks]);

  const links = filteredLinks;

  // Create React Flow nodes and edges from the current data
  const { flowNodes, flowEdges } = useMemo(() => {
    if (!allApps.length || !links.length) {
      return { flowNodes: [], flowEdges: [] };
    }

    // Create intelligent layout based on connection patterns and centrality
    const createOptimalLayout = (apps, links) => {
      const positions = {};
      const canvasWidth = 800;
      const canvasHeight = 360;
      const centerX = canvasWidth / 2;
      const centerY = canvasHeight / 2;
      
      // Calculate connection metrics for each app
      const appMetrics = {};
      apps.forEach(app => {
        const appName = app.nom_application || app.name;
        const connections = links.filter(link => 
          link.source === appName || link.target === appName
        );
        
        appMetrics[appName] = {
          connectionCount: connections.length,
          totalWeight: connections.reduce((sum, link) => sum + (link.weight || 0.5), 0),
          connectedApps: new Set([
            ...connections.map(link => link.source),
            ...connections.map(link => link.target)
          ].filter(name => name !== appName))
        };
      });
      
      // Sort apps by importance (connection count + weight)
      const sortedApps = [...apps].sort((a, b) => {
        const aName = a.nom_application || a.name;
        const bName = b.nom_application || b.name;
        const aScore = appMetrics[aName].connectionCount * 2 + appMetrics[aName].totalWeight;
        const bScore = appMetrics[bName].connectionCount * 2 + appMetrics[bName].totalWeight;
        return bScore - aScore; // Descending order
      });
      
      if (apps.length === 1) {
        positions[sortedApps[0].nom_application || sortedApps[0].name] = { x: centerX, y: centerY };
      } else if (apps.length === 2) {
        // Place horizontally with good separation
        positions[sortedApps[0].nom_application || sortedApps[0].name] = { x: centerX - 200, y: centerY };
        positions[sortedApps[1].nom_application || sortedApps[1].name] = { x: centerX + 200, y: centerY };
      } else {
        // Multi-layer radial layout based on connection importance
        const layers = [];
        const used = new Set();
        
        // Layer 0: Most connected app(s) in center
        const mostConnected = sortedApps[0];
        const mostConnectedName = mostConnected.nom_application || mostConnected.name;
        layers.push([mostConnected]);
        used.add(mostConnectedName);
        
        // Layer 1: Apps directly connected to center with high weights
        const layer1Apps = sortedApps.filter(app => {
          const appName = app.nom_application || app.name;
          if (used.has(appName)) return false;
          
          const connectionToCenter = links.find(link => 
            (link.source === appName && link.target === mostConnectedName) ||
            (link.target === appName && link.source === mostConnectedName)
          );
          
          return connectionToCenter && connectionToCenter.weight > 0.6;
        }).slice(0, 4); // Max 4 in first ring
        
        if (layer1Apps.length > 0) {
          layers.push(layer1Apps);
          layer1Apps.forEach(app => used.add(app.nom_application || app.name));
        }
        
        // Layer 2: Remaining high-importance apps
        const layer2Apps = sortedApps.filter(app => {
          const appName = app.nom_application || app.name;
          return !used.has(appName) && appMetrics[appName].connectionCount >= 2;
        });
        
        if (layer2Apps.length > 0) {
          layers.push(layer2Apps);
          layer2Apps.forEach(app => used.add(app.nom_application || app.name));
        }
        
        // Layer 3: Remaining apps
        const remainingApps = sortedApps.filter(app => {
          const appName = app.nom_application || app.name;
          return !used.has(appName);
        });
        
        if (remainingApps.length > 0) {
          layers.push(remainingApps);
        }
        
        // Position apps in concentric circles
        layers.forEach((layer, layerIndex) => {
          if (layerIndex === 0) {
            // Center layer
            layer.forEach((app, index) => {
              positions[app.nom_application || app.name] = {
                x: centerX + (index - (layer.length - 1) / 2) * 40, // Small horizontal offset if multiple center apps
                y: centerY
              };
            });
          } else {
            // Outer layers with increasing radius
            const radius = 120 + (layerIndex - 1) * 100; // Increasing radius for each layer
            const angleStep = (2 * Math.PI) / layer.length;
            const startAngle = -Math.PI / 2; // Start from top
            
            layer.forEach((app, index) => {
              const angle = startAngle + index * angleStep;
              
              // Add slight angle offset based on connections to reduce crossings
              const appName = app.nom_application || app.name;
              const angleOffset = appMetrics[appName].connectionCount * 0.1;
              
              positions[appName] = {
                x: centerX + Math.cos(angle + angleOffset) * radius,
                y: centerY + Math.sin(angle + angleOffset) * radius
              };
            });
          }
        });
      }
      
      return positions;
    };

    const positions = createOptimalLayout(allApps, links);

    // Create nodes from applications
    const nodes = allApps.map((app) => {
      const appColor = app.color || '#89e89c';
      const appName = app.nom_application || app.name;
      
      return {
        id: appName,
        type: 'default',
        position: positions[appName],
        data: {
          label: (
            <div style={{ 
              padding: '10px 16px',
              borderRadius: '8px',
              backgroundColor: appColor + '15',
              border: `2px solid ${appColor}`,
              minWidth: '100px',
              textAlign: 'center',
              boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
            }}>
              <div style={{ 
                fontWeight: 'bold', 
                fontSize: '13px',
                color: '#333',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                maxWidth: '140px'
              }}>
                {appName}
              </div>
            </div>
          )
        },
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        style: {
          background: 'transparent',
          border: 'none',
          width: 'auto',
          height: 'auto'
        }
      };
    });

    // Create edges from links
    const edges = links.map((link, index) => {
      const strength = link.weight || 0.5;
      const strokeWidth = Math.max(1, strength * 4); // Thickness based on strength
      const opacity = Math.max(0.3, strength); // Opacity based on strength
      
      // Determine edge color based on analysis insights
      let edgeColor = '#8c8c8c';
      if (link.analysis?.hasData && link.analysis.insights.length > 0) {
        const mainInsight = link.analysis.insights[0];
        switch (mainInsight.color) {
          case 'blue': edgeColor = '#89e89c'; break;
          case 'green': edgeColor = '#52c41a'; break;
          case 'purple': edgeColor = '#722ed1'; break;
          case 'orange': edgeColor = '#fa8c16'; break;
          case 'cyan': edgeColor = '#13c2c2'; break;
          case 'gold': edgeColor = '#faad14'; break;
          default: edgeColor = '#8c8c8c';
        }
      }

      return {
        id: `${link.source}-${link.target}`,
        source: link.source,
        target: link.target,
        type: 'smoothstep',
        animated: strength > 0.7, // Animate strong connections
        style: {
          stroke: edgeColor,
          strokeWidth,
          opacity
        },
        label: link.analysis?.hasData && link.analysis.insights.length > 0 
          ? link.analysis.insights[0].type 
          : `${Math.round(strength * 100)}%`,
        labelStyle: {
          fontSize: '10px',
          fill: edgeColor,
          fontWeight: 'bold'
        },
        labelBgStyle: {
          fill: '#ffffff',
          fillOpacity: 0.8
        }
      };
    });

    return { flowNodes: nodes, flowEdges: edges };
  }, [allApps, links]);

  // React Flow state
  const [nodes, setNodes, onNodesChange] = useNodesState(flowNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(flowEdges);

  // Update nodes and edges when data changes
  useEffect(() => {
    setNodes(flowNodes);
    setEdges(flowEdges);
  }, [flowNodes, flowEdges, setNodes, setEdges]);


  const columns = [
    {
      title: 'Application Source',
      dataIndex: 'source',
      key: 'source',
      render: (source, record) => (
        <Space>
          <div 
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              backgroundColor: allApps.find(app => app.nom_application === source)?.color || '#89e89c'
            }}
          />
          <Text strong>{source}</Text>
          {record.manual && (
            <Tooltip title="Lien créé manuellement - sera sauvegardé avec le fichier XML">
              <Tag color="orange" size="small" style={{ fontSize: '10px' }}>
                Manuel
              </Tag>
            </Tooltip>
          )}
        </Space>
      ),
    },
    {
      title: '',
      key: 'arrow',
      width: 50,
      render: () => <ArrowRightOutlined style={{ color: '#8c8c8c' }} />,
    },
    {
      title: 'Application Cible',
      dataIndex: 'target',
      key: 'target',
      render: (target) => (
        <Space>
          <div 
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              backgroundColor: allApps.find(app => app.nom_application === target)?.color || '#89e89c'
            }}
          />
          <Text strong>{target}</Text>
        </Space>
      ),
    },
    {
      title: 'Analyses d\'Intégration',
      key: 'insights',
      render: (_, record) => {
        const { analysis } = record;
        
        if (!analysis.hasData || analysis.insights.length === 0) {
          return <Text type="secondary" italic>Aucune donnée commune trouvée</Text>;
        }
        
        return (
          <Space wrap>
            {analysis.insights.map((insight, index) => (
              <Tooltip key={index} title={`${insight.type}: ${insight.value}`}>
                <Tag color={insight.color} style={{ margin: 2 }}>
                  {insight.type}: {insight.value}
                </Tag>
              </Tooltip>
            ))}
          </Space>
        );
      },
    },
    {
      title: 'Force',
      dataIndex: 'weight',
      key: 'weight',
      render: (weight) => (
        <Tooltip title={`Force de connexion: ${(weight * 100).toFixed(0)}%`}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div
              style={{
                width: 60,
                height: 6,
                backgroundColor: '#f0f0f0',
                borderRadius: 3,
                overflow: 'hidden'
              }}
            >
              <div
                style={{
                  width: `${weight * 100}%`,
                  height: '100%',
                  backgroundColor: getWeightColor(weight),
                  transition: 'width 0.3s ease'
                }}
              />
            </div>
            <Text style={{ fontSize: 12, color: '#8c8c8c' }}>
              {(weight * 100).toFixed(0)}%
            </Text>
          </div>
        </Tooltip>
      ),
      sorter: (a, b) => a.weight - b.weight,
    },
  ];

  const stats = useMemo(() => {
    const totalConnections = links.length;
    const strongConnections = links.filter(link => link.weight >= 0.7).length;
    const linksWithInsights = links.filter(link => link.analysis?.hasData).length;
    const interopScore = interoperabilityScore?.score_global || 0;
    
    return { totalConnections, strongConnections, linksWithInsights, interopScore };
  }, [links, interoperabilityScore]);

  // Handle loading and error states for datasets
  if (datasetsLoading) {
    return (
      <div style={{ padding: '24px', minHeight: '100vh', backgroundColor: '#f0f2f5' }}>
        <Card style={{ maxWidth: 600, margin: '0 auto', marginTop: 100 }}>
          <div style={{ textAlign: 'center', padding: 40 }}>
            <Spin size="large" />
            <Title level={4} style={{ marginTop: 16, color: '#8c8c8c' }}>Chargement de la Base de Liens...</Title>
            <Text type="secondary">Récupération des données d'applications et de liens depuis le serveur</Text>
          </div>
        </Card>
      </div>
    );
  }

  if (datasetsError) {
    return (
      <div style={{ padding: '24px', minHeight: '100vh', backgroundColor: '#f0f2f5' }}>
        <Card style={{ maxWidth: 600, margin: '0 auto', marginTop: 100 }}>
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              <div>
                <Title level={4} style={{ color: '#ff4d4f' }}>Erreur de Connexion Serveur</Title>
                <Text type="secondary">Impossible de charger la base de liens: {datasetsError}</Text>
              </div>
            }
          >
            <Space>
              <Button 
                type="primary" 
                icon={<ReloadOutlined />}
                onClick={() => loadDatasets()}
              >
                Réessayer la Connexion
              </Button>
              <Button 
                icon={<HomeOutlined />}
                onClick={() => navigate('/flex')}
              >
                Aller au Diagramme POS
              </Button>
            </Space>
          </Empty>
        </Card>
      </div>
    );
  }

  // If no diagram loaded, show message to go to POS page
  if (!diagram) {
    return (
      <div style={{ padding: '24px', minHeight: '100vh', backgroundColor: '#f0f2f5' }}>
        <Card style={{ maxWidth: 600, margin: '0 auto', marginTop: 100 }}>
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              <div>
                <Title level={4} style={{ color: '#8c8c8c' }}>Aucun Diagramme POS Chargé</Title>
                <Text type="secondary">
                  Vous devez charger ou créer un diagramme POS d'abord pour voir les liens d'intégration.
                </Text>
              </div>
            }
          >
            <Button 
              type="primary" 
              icon={<HomeOutlined />}
              onClick={() => navigate('/flex')}
            >
              Aller au Diagramme POS
            </Button>
          </Empty>
        </Card>
      </div>
    );
  }

  // If less than 2 apps, show message to add more apps
  if (allApps.length < 2) {
    return (
      <div style={{ padding: '24px', minHeight: '100vh', backgroundColor: '#f0f2f5' }}>
        <Card style={{ maxWidth: 600, margin: '0 auto', marginTop: 100 }}>
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              <div>
                <Title level={4} style={{ color: '#8c8c8c' }}>Pas Assez d'Applications</Title>
                <Text type="secondary">
                  Vous avez besoin d'au moins 2 applications dans votre diagramme POS pour voir les liens d'intégration.
                </Text>
                <br />
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Actuellement trouvé {allApps.length} application{allApps.length > 1 ? 's' : ''} dans votre SI.
                </Text>
              </div>
            }
          >
            <Button 
              type="primary" 
              icon={<HomeOutlined />}
              onClick={() => navigate('/flex')}
            >
              Ajouter des Applications au POS
            </Button>
          </Empty>
        </Card>
      </div>
    );
  }

  return (
    <div style={{ padding: '24px', minHeight: '100vh', backgroundColor: '#f0f2f5' }}>
      {/* Page Header */}
      <div style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0 }}>
          <LinkOutlined style={{ color: '#89e89c', marginRight: 12 }} />
          Liens d'Intégration Système
        </Title>
        <Text type="secondary">
          Visualiser et gérer les relations d'intégration entre les applications de votre SI
        </Text>
        <div style={{ marginTop: 8 }}>
          <Tag color="blue">{allApps.length} Applications SI</Tag>
          <Tag color="green">{stats.totalConnections} Liens Actifs</Tag>
          <Tag color="purple">{applications?.length || 0} Apps Total BD</Tag>
          <Tag color="orange">{allLinks?.length || 0} Liens Total BD</Tag>
        </div>
      </div>

      {/* Statistics Cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Connexions Totales"
              value={stats.totalConnections}
              prefix={<NodeIndexOutlined style={{ color: '#89e89c' }} />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Tooltip
              title={interoperabilityScore ? (
                <div>
                  <div><strong>Technique:</strong> {interoperabilityScore.dimensions?.technique || 0}/5.0</div>
                  <div><strong>Organisationnel:</strong> {interoperabilityScore.dimensions?.organisationnelle || 0}/5.0</div>
                  <div><strong>Sémantique:</strong> {interoperabilityScore.dimensions?.semantique || 0}/5.0</div>
                  <div><strong>Légal:</strong> {interoperabilityScore.dimensions?.legale || 0}/5.0</div>
                </div>
              ) : 'Calcul du score d\'interopérabilité basé sur les applications SI...'}
            >
              <Statistic
                title="Score d'Interopérabilité"
                value={scoreLoading ? 'Calcul en cours...' : stats.interopScore}
                precision={1}
                formatter={(value) => scoreLoading ? value : `${value}/5.0`}
                prefix={scoreLoading ? <Spin size="small" /> : <ArrowRightOutlined style={{ color: '#52c41a' }} />}
              />
            </Tooltip>
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Avec Analyses"
              value={stats.linksWithInsights}
              prefix={<InfoCircleOutlined style={{ color: '#faad14' }} />}
              suffix={`/ ${stats.totalConnections}`}
            />
          </Card>
        </Col>
      </Row>

      {/* Interactive Flow Diagram */}
      <Card 
        title="Diagramme des Connexions SI"
        extra={
          <Button size="small" icon={<ReloadOutlined />} onClick={() => loadDatasets()}>
            Actualiser BD
          </Button>
        }
        style={{ marginBottom: 24 }}
      >
        {allApps.length > 0 && links.length > 0 ? (
          <div style={{ height: '400px', border: '1px solid #d9d9d9', borderRadius: '6px' }}>
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              connectionMode={ConnectionMode.Loose}
              fitView
              fitViewOptions={{
                padding: 0.2,
                includeHiddenNodes: false
              }}
              attributionPosition="bottom-left"
            >
              <Controls />
              <Background color="#f5f5f5" gap={20} />
            </ReactFlow>
          </div>
        ) : (
          <div style={{ 
            height: '400px', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            border: '1px dashed #d9d9d9',
            borderRadius: '6px',
            backgroundColor: '#fafafa'
          }}>
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={
                <div>
                  <Text type="secondary">Aucune donnée de connexion à afficher</Text>
                  <br />
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    Importez un diagramme POS avec des applications pour voir les connexions
                  </Text>
                </div>
              }
            />
          </div>
        )}
        {allApps.length > 0 && links.length > 0 && (
          <div style={{ marginTop: 12, fontSize: 12, color: '#8c8c8c' }}>
            <Space split={<span style={{ margin: '0 8px' }}>•</span>}>
              <span>Épaisseur = Force de connexion</span>
              <span>Couleur = Type d'analyse</span>
              <span>Animation = Connexions fortes (>70%)</span>
            </Space>
          </div>
        )}
      </Card>

      {/* Links Table */}
      <Card 
        title="Liens d'Intégration"
        extra={
          <Space>
            <Button 
              type="primary" 
              icon={<PlusOutlined />}
              onClick={() => setIsAddLinkModalOpen(true)}
              disabled={allApps.length < 2}
            >
              Ajouter un Lien
            </Button>
            <Button 
              type="default" 
              icon={<HomeOutlined />}
              onClick={() => navigate('/flex')}
            >
              Retour au POS
            </Button>
          </Space>
        }
        style={{ backgroundColor: '#ffffff' }}
      >
        {links.length > 0 ? (
          <Table
            columns={columns}
            dataSource={links}
            rowKey="id"
            pagination={{
              pageSize: 10,
              showSizeChanger: true,
              showQuickJumper: true,
              showTotal: (total, range) => 
                `${range[0]}-${range[1]} sur ${total} liens`
            }}
            size="small"
            style={{ backgroundColor: '#ffffff' }}
          />
        ) : (
          <Empty
            description={
              <div>
                <Text type="secondary">Aucun lien d'intégration trouvé</Text>
                <br />
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Les liens apparaîtront ici au fur et à mesure que votre SI grandit
                </Text>
              </div>
            }
            image={Empty.PRESENTED_IMAGE_SIMPLE}
          />
        )}
      </Card>

      {/* Add Link Modal */}
      <Modal
        title="Ajouter un Nouveau Lien"
        open={isAddLinkModalOpen}
        onCancel={() => {
          setIsAddLinkModalOpen(false);
          addLinkForm.resetFields();
        }}
        footer={null}
        width={600}
      >
        <Form
          form={addLinkForm}
          layout="vertical"
          onFinish={handleAddLink}
          autoComplete="off"
        >
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                label="Application Source"
                name="source"
                rules={[
                  { required: true, message: 'Veuillez sélectionner l\'application source' }
                ]}
              >
                <Select
                  placeholder="Sélectionner l'application source"
                  options={availableApps}
                  showSearch
                  filterOption={(input, option) =>
                    (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
                  }
                  getPopupContainer={(triggerNode) => triggerNode.parentElement}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="Application Cible"
                name="target"
                rules={[
                  { required: true, message: 'Veuillez sélectionner l\'application cible' },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      if (!value || getFieldValue('source') !== value) {
                        return Promise.resolve();
                      }
                      return Promise.reject(new Error('L\'application cible doit être différente de l\'application source'));
                    },
                  }),
                ]}
              >
                <Select
                  placeholder="Sélectionner l'application cible"
                  options={availableApps}
                  showSearch
                  filterOption={(input, option) =>
                    (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
                  }
                  getPopupContainer={(triggerNode) => triggerNode.parentElement}
                />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            label="Description (Optionnel)"
            name="description"
          >
            <Input.TextArea
              placeholder="Décrire la nature de l'intégration..."
              rows={3}
            />
          </Form.Item>

          <div style={{ 
            padding: '12px 16px', 
            backgroundColor: '#f6ffed', 
            border: '1px solid #b7eb8f',
            borderRadius: '6px',
            marginBottom: '16px'
          }}>
            <Text style={{ fontSize: '12px', color: '#52c41a' }}>
              <InfoCircleOutlined style={{ marginRight: '8px' }} />
              <strong>Calcul Automatique:</strong> La compatibilité et le poids du lien seront calculés automatiquement
              en analysant les caractéristiques techniques des applications (technologie, architecture, 
              protocoles, formats de données, etc.)
            </Text>
          </div>

          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={() => {
                setIsAddLinkModalOpen(false);
                addLinkForm.resetFields();
              }}>
                Annuler
              </Button>
              <Button type="primary" htmlType="submit">
                Créer le Lien
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* Low Compatibility Confirmation Modal */}
      <Modal
        title="Faible Compatibilité Détectée"
        open={isLowCompatibilityModalOpen}
        onOk={handleConfirmLowCompatibility}
        onCancel={handleCancelLowCompatibility}
        okText="Créer quand même"
        cancelText="Annuler"
        okType="danger"
      >
        <div style={{ padding: '16px 0' }}>
          <p>
            La compatibilité calculée entre ces applications est faible 
            (<strong>{pendingLink ? (pendingLink.weight * 100).toFixed(1) : 0}%</strong>).
          </p>
          <p>
            Cela signifie que les applications ont peu de caractéristiques techniques communes 
            (technologie, architecture, protocoles, etc.).
          </p>
          <p style={{ marginBottom: 0 }}>
            Voulez-vous quand même créer ce lien d'intégration ?
          </p>
        </div>
      </Modal>
    </div>
  );
};

export default LinksPage;