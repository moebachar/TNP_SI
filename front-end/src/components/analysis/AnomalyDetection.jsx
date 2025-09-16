import React, { useMemo, useState } from 'react';
import { 
  Card, 
  Button, 
  Alert, 
  Progress, 
  Typography, 
  Space, 
  message, 
  Divider,
  Row,
  Col,
  Statistic,
  Tag,
  List,
  Empty,
  Spin
} from 'antd';
import { 
  ExclamationCircleOutlined,
  ThunderboltOutlined, 
  CheckCircleOutlined,
  InfoCircleOutlined,
  ReloadOutlined,
  EyeOutlined,
  WarningOutlined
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
import { useFlexDiagramStore } from '../../store/flexDiagramStore';
import { useDatasetStore } from '../../store/datasetStore';
import apiService from '../../services/apiService';

const { Title, Text, Paragraph } = Typography;

const AnomalyDetection = () => {
  const { 
    diagram, 
    links,
    anomalyResults,
    predictionLoading,
    predictionErrors,
    setAnomalyResults,
    setPredictionLoading,
    setPredictionError,
    clearPredictionError
  } = useFlexDiagramStore();
  
  // Use store values instead of local state
  const isLoading = predictionLoading.anomalies;
  const results = anomalyResults;
  const error = predictionErrors.anomalies;
  const { backendStatus } = useDatasetStore();

  // Extract applications from diagram (same logic as other prediction components)
  const extractApplicationsFromDiagram = () => {
    if (!diagram?.structure?.blocks?.applications?.items) {
      return [];
    }
    
    return diagram.structure.blocks.applications.items.map(app => ({
      nom_application: app.nom || app.name || 'Application Inconnue',
      technologie: app.technologie || '',
      type_application: app.typeApplication || '',
      architecture: app.architecture || 'Web',
      base_donnees: app.baseDonnees || app.base_donnees || 'MySQL',
      environnement: app.environnement || 'Production',
      description_complete: app.description || app.descriptionComplete || '',
      fonctionnalites_principales: app.fonctionnalites || app.features || '',
      secteur_utilisation: app.secteur || '',
      protocoles_supportes: app.protocoles || '',
      formats_donnees_supportes: app.formats || '',
      integration_capabilities: app.integrations || '',
      license_type: app.license || '',
      target_users: app.users || '',
      sous_domaine: app.domaine || '',
      fonction: app.fonction || '',
      mood: app.mood || 'business_enterprise'
    }));
  };

  // Create mapping from app ID to app name
  const createAppIdToNameMapping = () => {
    const mapping = {};
    
    if (diagram?.structure?.blocks?.applications?.items) {
      diagram.structure.blocks.applications.items.forEach(app => {
        const appId = app.id;
        const appName = app.nom || app.name || 'Application Inconnue';
        mapping[appId] = appName;
      });
    }
    
    console.log('🔗 App ID to Name mapping:', mapping);
    return mapping;
  };

  // Extract ALL links (manual + interconnections)
  const extractAllLinks = () => {
    const allLinks = [];
    
    console.log('🔗 Debug - Extracting all links...');
    console.log('Manual links from store:', links);
    console.log('Diagram interconnections:', diagram?.interconnections);
    
    // Create mapping from app IDs to names
    const appIdToName = createAppIdToNameMapping();
    
    // Add manual links from store (these already have app names)
    const manualLinks = links.map(link => ({
      source: link.source,
      target: link.target,
      weight: link.weight || 0.5
    }));
    allLinks.push(...manualLinks);
    console.log('Added manual links:', manualLinks.length);
    
    // Add interconnections from diagram (these have app IDs, need to convert to names)
    if (diagram?.interconnections && diagram.interconnections.length > 0) {
      const interconnectionLinks = diagram.interconnections
        .map(conn => {
          const sourceId = conn.from;
          const targetId = conn.to;
          const sourceName = appIdToName[sourceId];
          const targetName = appIdToName[targetId];
          
          console.log(`🔗 Converting interconnection: ${sourceId} (${sourceName}) -> ${targetId} (${targetName})`);
          
          if (sourceName && targetName) {
            return {
              source: sourceName,
              target: targetName, 
              weight: conn.weight || 0.6
            };
          }
          return null; // Skip if we can't resolve the app names
        })
        .filter(link => link !== null); // Remove null links
      
      allLinks.push(...interconnectionLinks);
      console.log('Added interconnections:', interconnectionLinks.length);
    }
    
    // Remove duplicates based on source+target combination
    const uniqueLinks = [];
    const seen = new Set();
    
    allLinks.forEach(link => {
      if (link.source && link.target) {
        const key = `${link.source}-${link.target}`;
        if (!seen.has(key)) {
          seen.add(key);
          uniqueLinks.push(link);
        }
      }
    });
    
    console.log('Total unique links extracted:', uniqueLinks.length);
    console.log('Unique links:', uniqueLinks);
    
    return uniqueLinks;
  };

  // Run anomaly detection
  const runAnomalyDetection = async () => {
    try {
      setPredictionLoading('anomalies', true);
      clearPredictionError('anomalies');
      setAnomalyResults(null);

      // Check if backend is available
      if (backendStatus !== 'online') {
        throw new Error('Backend non disponible. Veuillez vérifier la connexion.');
      }

      const apps = extractApplicationsFromDiagram();
      const linksData = extractAllLinks();

      if (apps.length === 0) {
        throw new Error('Aucune application trouvée dans le diagramme. Veuillez d\'abord ajouter des applications.');
      }

      console.log('🔍 Starting anomaly detection with:', {
        apps: apps.length,
        links: linksData.length
      });

      const response = await apiService.detectAnomalies({
        apps,
        links: linksData
      });

      if (response.status === 'success') {
        setAnomalyResults(response);
        const anomalyCount = response.anomaly_summary?.anomalous_apps_count || 0;
        message.success(`Analyse terminée ! ${anomalyCount} anomalie(s) détectée(s).`);
        console.log('✅ Anomaly detection completed:', response);
      } else {
        throw new Error(response.message || 'Erreur dans la réponse de détection d\'anomalies');
      }

    } catch (error) {
      console.error('❌ Anomaly detection error:', error);
      setPredictionError('anomalies', error.message);
      message.error(`Erreur de détection d'anomalies: ${error.message}`);
    } finally {
      setPredictionLoading('anomalies', false);
    }
  };

  // Create React Flow visualization nodes and edges
  const { nodes, edges } = useMemo(() => {
    if (!results || !results.si_info?.app_names) {
      return { nodes: [], edges: [] };
    }

    // Use ALL applications from diagram, not just analyzed ones
    const currentApps = extractApplicationsFromDiagram();
    const allAppNames = currentApps.map(app => app.nom_application);
    const anomalousApps = results.anomalous_applications || [];
    const nodeCount = allAppNames.length;

    // Create nodes - positioned in a grid layout
    const flowNodes = allAppNames.map((appName, index) => {
      // Find if this app is anomalous
      const anomalyInfo = anomalousApps.find(a => a.name === appName);
      const isAnomalous = !!anomalyInfo;
      const anomalyScore = anomalyInfo?.anomaly_score || 0;
      
      // Position nodes in a grid layout
      const cols = Math.ceil(Math.sqrt(nodeCount));
      const row = Math.floor(index / cols);
      const col = index % cols;
      const position = {
        x: 150 + col * 250,
        y: 100 + row * 180
      };

      // Color based on anomaly status
      let backgroundColor = '#f6ffed'; // Light green for normal
      let borderColor = '#52c41a'; // Green border for normal
      let textColor = '#52c41a';
      
      if (isAnomalous) {
        // More red for more anomalous (anomaly_score is negative)
        const anomalyIntensity = Math.min(1, Math.abs(anomalyScore)); // 0-1 scale
        if (anomalyIntensity > 0.5) {
          backgroundColor = '#fff2f0'; // Light red
          borderColor = '#ff4d4f'; // Red
          textColor = '#ff4d4f';
        } else {
          backgroundColor = '#fff7e6'; // Light orange
          borderColor = '#fa8c16'; // Orange  
          textColor = '#fa8c16';
        }
      }

      return {
        id: appName,
        type: 'default',
        position,
        data: {
          label: (
            <div style={{ 
              textAlign: 'center', 
              padding: '12px',
              minWidth: '120px',
              maxWidth: '160px',
              background: backgroundColor,
              border: `3px solid ${borderColor}`,
              borderRadius: '12px',
              boxShadow: isAnomalous 
                ? '0 4px 12px rgba(255, 77, 79, 0.15)' 
                : '0 2px 8px rgba(0,0,0,0.1)'
            }}>
              <div style={{ 
                fontWeight: 'bold', 
                fontSize: '13px',
                color: textColor,
                marginBottom: '6px',
                wordBreak: 'break-word'
              }}>
                {appName}
              </div>
              {isAnomalous && (
                <div style={{ 
                  fontSize: '10px', 
                  color: textColor,
                  fontStyle: 'italic'
                }}>
                  <ExclamationCircleOutlined /> Anomalie
                </div>
              )}
              {!isAnomalous && (
                <div style={{ 
                  fontSize: '10px', 
                  color: textColor,
                  fontStyle: 'italic'
                }}>
                  <CheckCircleOutlined /> Normal
                </div>
              )}
            </div>
          )
        },
        style: {
          background: 'transparent',
          border: 'none'
        }
      };
    });

    // Create edges from existing links - use ALL app names, not just analyzed ones
    const linksData = extractAllLinks();
    const flowEdges = linksData.map((link, index) => {
      // Only show if both nodes exist in ALL applications (not just analyzed ones)
      const sourceExists = allAppNames.includes(link.source);
      const targetExists = allAppNames.includes(link.target);
      
      if (!sourceExists || !targetExists) {
        return null;
      }

      return {
        id: `link-${index}`,
        source: link.source,
        target: link.target,
        type: 'default',
        animated: false,
        style: {
          stroke: '#89e89c',
          strokeWidth: Math.max(2, (link.weight || 0.5) * 3),
          strokeOpacity: 0.7
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: '#89e89c',
          width: 12,
          height: 12
        }
      };
    }).filter(edge => edge !== null);

    return { nodes: flowNodes, edges: flowEdges };
  }, [results, diagram, links]);

  const [nodesState, setNodes, onNodesChange] = useNodesState(nodes);
  const [edgesState, setEdges, onEdgesChange] = useEdgesState(edges);

  // Update nodes and edges when data changes
  React.useEffect(() => {
    setNodes(nodes);
  }, [nodes, setNodes]);

  React.useEffect(() => {
    setEdges(edges);
  }, [edges, setEdges]);

  // Check if we have applications in diagram
  const currentApps = extractApplicationsFromDiagram();
  const hasApplications = currentApps.length > 0;

  return (
    <div style={{ padding: '0 8px' }}>
      {/* Header */}
      <div style={{ marginBottom: '24px' }}>
        <Title level={3} style={{ margin: 0 }}>
          <ExclamationCircleOutlined style={{ color: '#fa8c16', marginRight: '8px' }} />
          Détection d'Anomalies IA
        </Title>
        <Paragraph type="secondary" style={{ margin: '8px 0 0 0' }}>
          Identifiez les applications qui ne s'intègrent pas bien dans votre système d'information.
        </Paragraph>
      </div>

      {/* System Status */}
      {backendStatus !== 'online' && (
        <Alert
          message="Backend non disponible"
          description="Le service de détection d'anomalies n'est pas accessible. Veuillez vérifier que le serveur backend est démarré."
          type="warning"
          closable
          style={{ marginBottom: '16px' }}
        />
      )}

      {/* Current System Overview */}
      <Card 
        title="État Actuel du Système" 
        style={{ marginBottom: '16px' }}
        size="small"
      >
        <Row gutter={16}>
          <Col span={8}>
            <Statistic
              title="Applications"
              value={currentApps.length}
              prefix={<InfoCircleOutlined />}
            />
          </Col>
          <Col span={8}>
            <Statistic
              title="Total Liens"
              value={extractAllLinks().length}
              prefix={<InfoCircleOutlined />}
            />
          </Col>
          <Col span={8}>
            <Statistic
              title="Status Backend"
              value={backendStatus === 'online' ? 'En Ligne' : 'Hors Ligne'}
              valueStyle={{ 
                color: backendStatus === 'online' ? '#3f8600' : '#cf1322' 
              }}
              prefix={backendStatus === 'online' ? <CheckCircleOutlined /> : <InfoCircleOutlined />}
            />
          </Col>
        </Row>
        
        {!hasApplications && (
          <Alert
            message="Aucune application détectée"
            description="Veuillez d'abord ajouter des applications dans votre diagramme avant de lancer la détection d'anomalies."
            type="info"
            style={{ marginTop: '12px' }}
          />
        )}
      </Card>

      {/* Detection Controls */}
      <Card 
        title="Contrôles de Détection" 
        style={{ marginBottom: '16px' }}
        size="small"
        extra={
          <Button
            type="primary"
            icon={<ThunderboltOutlined />}
            onClick={runAnomalyDetection}
            loading={isLoading}
            disabled={!hasApplications || backendStatus !== 'online'}
            size="large"
          >
            {isLoading ? 'Analyse en cours...' : 'Lancer la Détection d\'Anomalies'}
          </Button>
        }
      >
        <Text type="secondary">
          L'algorithme Isolation Forest analysera vos applications pour identifier celles qui présentent des caractéristiques atypiques par rapport à l'ensemble de votre système d'information.
        </Text>
      </Card>

      {/* Loading State */}
      {isLoading && (
        <Card>
          <div style={{ textAlign: 'center', padding: '40px 0' }}>
            <Spin size="large" />
            <div style={{ marginTop: '16px' }}>
              <Text strong>Analyse des anomalies en cours...</Text>
              <br />
              <Text type="secondary">
                L'algorithme Isolation Forest examine chaque application pour détecter les anomalies.
              </Text>
            </div>
          </div>
        </Card>
      )}

      {/* Error State */}
      {error && !isLoading && (
        <Alert
          message="Erreur de Détection d'Anomalies"
          description={error}
          type="error"
          closable
          onClose={() => clearPredictionError('anomalies')}
          style={{ marginBottom: '16px' }}
          action={
            <Button size="small" icon={<ReloadOutlined />} onClick={runAnomalyDetection}>
              Réessayer
            </Button>
          }
        />
      )}

      {/* Results */}
      {results && !isLoading && (
        <>
          {/* Summary Cards */}
          <Row gutter={16} style={{ marginBottom: '16px' }}>
            <Col span={6}>
              <Card size="small">
                <Statistic
                  title="Applications Analysées"
                  value={results.si_info?.num_apps || 0}
                  prefix={<InfoCircleOutlined />}
                />
              </Card>
            </Col>
            <Col span={6}>
              <Card size="small">
                <Statistic
                  title="Anomalies Détectées"
                  value={results.anomaly_summary?.anomalous_apps_count || 0}
                  prefix={<ExclamationCircleOutlined />}
                  valueStyle={{ color: '#fa8c16' }}
                />
              </Card>
            </Col>
            <Col span={6}>
              <Card size="small">
                <Statistic
                  title="Taux d'Anomalie"
                  value={results.anomaly_summary?.anomaly_rate_percentage || '0%'}
                  prefix={<WarningOutlined />}
                  valueStyle={{ color: '#ff4d4f' }}
                />
              </Card>
            </Col>
            <Col span={6}>
              <Card size="small">
                <Statistic
                  title="Score de Base"
                  value={results.si_info?.baseline_score?.toFixed(2) || '0.00'}
                  suffix="/ 5.0"
                  prefix={<CheckCircleOutlined />}
                  valueStyle={{ color: '#52c41a' }}
                />
              </Card>
            </Col>
          </Row>

          {/* Visualization */}
          <Card 
            title={
              <Space>
                <EyeOutlined />
                <span>Visualisation des Anomalies</span>
              </Space>
            }
            style={{ marginBottom: '16px' }}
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
                    width: '20px',
                    height: '20px',
                    background: '#f6ffed',
                    border: '2px solid #52c41a',
                    borderRadius: '50%'
                  }} />
                  <Text style={{ fontSize: '11px' }}>
                    Applications Normales
                  </Text>
                </Space>
                <Space size="small">
                  <div style={{
                    width: '20px',
                    height: '20px',
                    background: '#fff7e6',
                    border: '2px solid #fa8c16',
                    borderRadius: '50%'
                  }} />
                  <Text style={{ fontSize: '11px' }}>
                    Anomalies Faibles
                  </Text>
                </Space>
                <Space size="small">
                  <div style={{
                    width: '20px',
                    height: '20px',
                    background: '#fff2f0',
                    border: '2px solid #ff4d4f',
                    borderRadius: '50%'
                  }} />
                  <Text style={{ fontSize: '11px' }}>
                    Anomalies Fortes
                  </Text>
                </Space>
              </Space>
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
                <Background color="#f0f0f0" gap={20} />
              </ReactFlow>
            </div>
          </Card>

          {/* Performance Assessment */}
          <Card 
            title="Évaluation des Performances" 
            style={{ marginBottom: '16px' }}
            size="small"
          >            
            <Row gutter={16}>
              <Col span={6}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#89e89c' }}>
                    {results.performance_assessment?.overall_rating || 'N/A'}
                  </div>
                  <div style={{ fontSize: '12px', color: '#666' }}>Note Globale</div>
                </div>
              </Col>
              <Col span={6}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#52c41a' }}>
                    {results.performance_assessment?.baseline_score_rating || 'N/A'}
                  </div>
                  <div style={{ fontSize: '12px', color: '#666' }}>Score de Base</div>
                </div>
              </Col>
              <Col span={6}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#fa8c16' }}>
                    {results.performance_assessment?.anomaly_rate_rating || 'N/A'}
                  </div>
                  <div style={{ fontSize: '12px', color: '#666' }}>Taux d'Anomalies</div>
                </div>
              </Col>
              <Col span={6}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#722ed1' }}>
                    {results.performance_assessment?.size_category || 'N/A'}
                  </div>
                  <div style={{ fontSize: '12px', color: '#666' }}>Taille du SI</div>
                </div>
              </Col>
            </Row>
            
            {/* Additional metrics */}
            {results.performance_assessment?.metrics && (
              <div style={{ marginTop: '16px', padding: '12px', background: '#f9f9f9', borderRadius: '6px' }}>
                <Row gutter={16}>
                  <Col span={8}>
                    <Statistic
                      title="Score Interopérabilité"
                      value={results.performance_assessment.metrics.baseline_score?.toFixed(1) || '0.0'}
                      suffix="/ 5.0"
                      precision={1}
                      valueStyle={{ color: '#89e89c' }}
                    />
                  </Col>
                  <Col span={8}>
                    <Statistic
                      title="Taux d'Anomalie"
                      value={((results.performance_assessment.metrics.anomaly_rate || 0) * 100).toFixed(1)}
                      suffix="%"
                      precision={1}
                      valueStyle={{ color: '#fa8c16' }}
                    />
                  </Col>
                  <Col span={8}>
                    <Statistic
                      title="Taille SI"
                      value={results.performance_assessment.metrics.si_size || 0}
                      suffix="apps"
                      valueStyle={{ color: '#722ed1' }}
                    />
                  </Col>
                </Row>
              </div>
            )}
            
            {/* Recommendation */}
            {results.performance_assessment?.recommendation && (
              <Alert
                message="Recommandation"
                description={results.performance_assessment.recommendation}
                type="info"
                showIcon
                style={{ marginTop: '12px' }}
              />
            )}
          </Card>

          {/* Anomalous Applications */}
          {results.anomalous_applications && results.anomalous_applications.length > 0 && (
            <Card 
              title="Applications Anomales" 
              style={{ marginBottom: '16px' }}
              size="small"
            >
              <List
                dataSource={results.anomalous_applications}
                renderItem={(app) => (
                  <List.Item>
                    <List.Item.Meta
                      title={
                        <Space>
                          <Text strong>{app.name}</Text>
                          <Tag color={app.is_beneficial_removal ? 'red' : 'orange'}>
                            {app.is_beneficial_removal ? 'Suppression Recommandée' : 'À Surveiller'}
                          </Tag>
                        </Space>
                      }
                      description={
                        <Space direction="vertical" size="small" style={{ width: '100%' }}>
                          <div>
                            <Text type="secondary">Score d'anomalie: </Text>
                            <Tag color="red">{app.anomaly_score?.toFixed(3)}</Tag>
                          </div>
                          <div>
                            <Text type="secondary">Impact de suppression: </Text>
                            <Tag color={app.removal_impact > 0 ? 'green' : 'default'}>
                              {app.removal_impact_percentage}
                            </Tag>
                          </div>
                        </Space>
                      }
                    />
                  </List.Item>
                )}
              />
            </Card>
          )}

          {/* Optimization Recommendations */}
          {results.optimization_recommendations && results.optimization_recommendations.length > 0 && (
            <Card 
              title="Recommandations d'Optimisation" 
              size="small"
            >
              <List
                dataSource={results.optimization_recommendations}
                renderItem={(rec) => (
                  <List.Item>
                    <List.Item.Meta
                      title={
                        <Space>
                          <Text strong>{rec.name}</Text>
                          <Tag color={
                            rec.priority === 'High' ? 'red' : 
                            rec.priority === 'Medium' ? 'orange' : 'default'
                          }>
                            Priorité {rec.priority}
                          </Tag>
                        </Space>
                      }
                      description={
                        <div>
                          <Text>Amélioration attendue: </Text>
                          <Tag color="green">{rec.improvement_percentage}</Tag>
                        </div>
                      }
                    />
                  </List.Item>
                )}
              />
            </Card>
          )}

          {/* Show empty state if no anomalies */}
          {(!results.anomalous_applications || results.anomalous_applications.length === 0) && (
            <Card>
              <Empty 
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  <div>
                    <Text strong>Aucune anomalie détectée</Text>
                    <br />
                    <Text type="secondary">
                      Toutes les applications de votre SI semblent cohérentes entre elles.
                    </Text>
                  </div>
                }
              />
            </Card>
          )}
        </>
      )}
    </div>
  );
};

export default AnomalyDetection;