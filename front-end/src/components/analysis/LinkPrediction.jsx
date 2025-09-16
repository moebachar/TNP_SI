import React, { useState } from 'react';
import { 
  Card, 
  Button, 
  Table, 
  Spin, 
  Alert, 
  Progress, 
  Tag, 
  Typography, 
  Space, 
  InputNumber, 
  message, 
  Divider,
  Row,
  Col,
  Statistic,
  Empty,
  Select,
  Slider,
  Collapse,
  Badge,
  Tooltip
} from 'antd';
import { 
  LinkOutlined, 
  ThunderboltOutlined, 
  CheckCircleOutlined,
  InfoCircleOutlined,
  ReloadOutlined,
  PartitionOutlined,
  TrophyOutlined,
  RiseOutlined,
  SettingOutlined,
  NodeIndexOutlined,
  BranchesOutlined
} from '@ant-design/icons';
import { useFlexDiagramStore } from '../../store/flexDiagramStore';
import { useDatasetStore } from '../../store/datasetStore';
import apiService from '../../services/apiService';
import ReactFlowNetworkVisualization from './ReactFlowNetworkVisualization';

const { Title, Text, Paragraph } = Typography;
const { Panel } = Collapse;

const LinkPrediction = () => {
  // Configuration parameters
  const [maxPredictions, setMaxPredictions] = useState(10);
  const [minSimilarity, setMinSimilarity] = useState(0.3);
  const [optimizationMode, setOptimizationMode] = useState('balanced');

  const { 
    diagram, 
    links,
    linkPredictions,
    predictionLoading,
    predictionErrors,
    setLinkPredictions,
    setPredictionLoading,
    setPredictionError,
    clearPredictionError
  } = useFlexDiagramStore();
  
  // Use store values instead of local state
  const isLoading = predictionLoading.links;
  const predictions = linkPredictions;
  const error = predictionErrors.links;
  const { backendStatus } = useDatasetStore();

  // Extract applications from diagram (same as ApplicationPrediction)
  const extractApplicationsFromDiagram = () => {
    if (!diagram?.structure?.blocks?.applications?.items) {
      return [];
    }
    
    return diagram.structure.blocks.applications.items.map(app => ({
      nom_application: app.nom || app.name || 'Application Inconnue',
      technologie: app.technologie || '',
      type_application: app.typeApplication || '',
      architecture: app.architecture || 'Web', // Required field that was missing
      base_donnees: app.baseDonnees || app.base_donnees || 'MySQL', // Required field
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
    
    return mapping;
  };

  // Extract ALL links (manual + interconnections)
  const extractAllLinks = () => {
    const allLinks = [];
    
    // Create mapping from app IDs to names
    const appIdToName = createAppIdToNameMapping();
    
    // 1. Add manual links from store (these already have app names)
    const manualLinks = links.map(link => ({
      source: link.source,
      target: link.target,
      weight: link.weight || 0.5
    }));
    allLinks.push(...manualLinks);
    
    // 2. Add interconnections from diagram (these have app IDs, need to convert to names)
    if (diagram?.interconnections && diagram.interconnections.length > 0) {
      const interconnectionLinks = diagram.interconnections
        .map(conn => {
          const sourceId = conn.from;
          const targetId = conn.to;
          const sourceName = appIdToName[sourceId];
          const targetName = appIdToName[targetId];
          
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
    
    return uniqueLinks;
  };

  // Run link prediction
  const runLinkPrediction = async () => {
    try {
      setPredictionLoading('links', true);
      clearPredictionError('links');
      setLinkPredictions(null);

      // Check if backend is available
      if (backendStatus !== 'online') {
        throw new Error('Backend non disponible. Veuillez vérifier la connexion.');
      }

      const apps = extractApplicationsFromDiagram();
      const linksData = extractAllLinks();

      if (apps.length === 0) {
        throw new Error('Aucune application trouvée dans le diagramme. Veuillez d\'abord ajouter des applications.');
      }

      console.log('🔗 Starting link prediction with:', {
        apps: apps.length,
        links: linksData.length,
        maxPredictions,
        minSimilarity,
        optimizationMode
      });

      // Call the API directly to bypass potential config issues
      const payload = {
        apps,
        links: linksData,
        max_predictions: maxPredictions,
        min_similarity: minSimilarity,
        optimization_mode: optimizationMode
      };

      console.log('📦 Payload being sent:', {
        appsData: apps,
        linksData: linksData,
        payload
      });

      const response = await fetch('http://localhost:5000/links/predict', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const responseData = await response.json();

      if (responseData.status === 'success') {
        setLinkPredictions(responseData);
        const totalLinks = responseData.link_predictions?.total_predictions || 0;
        message.success(`${totalLinks} liens recommandés générés avec succès !`);
        console.log('✅ Link predictions received:', responseData);
      } else {
        throw new Error(responseData.message || 'Erreur dans la réponse de prédiction des liens');
      }

    } catch (error) {
      console.error('❌ Link prediction error:', error);
      setPredictionError('links', error.message);
      message.error(`Erreur de prédiction des liens: ${error.message}`);
    } finally {
      setPredictionLoading('links', false);
    }
  };

  // Table columns for predicted links
  const linkColumns = [
    {
      title: 'Rang',
      dataIndex: 'priority_rank',
      key: 'rank',
      width: 80,
      render: (rank) => (
        <Badge 
          count={rank} 
          style={{ 
            backgroundColor: rank <= 3 ? '#52c41a' : rank <= 6 ? '#89e89c' : '#8c8c8c' 
          }} 
        />
      ),
    },
    {
      title: 'Connexion Recommandée',
      key: 'connection',
      render: (_, record) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Tag color="blue">{record.source}</Tag>
          <LinkOutlined />
          <Tag color="green">{record.target}</Tag>
        </div>
      ),
    },
    {
      title: 'Similarité',
      dataIndex: 'similarity_score',
      key: 'similarity',
      width: 200,
      render: (similarity, record) => (
        <Space direction="vertical" size="small" style={{ width: '100%' }}>
          <Progress
            percent={Math.round(similarity * 100)}
            size="small"
            status={similarity > 0.7 ? 'success' : similarity > 0.5 ? 'active' : 'normal'}
            format={() => record.confidence_percentage}
          />
        </Space>
      ),
    },
    {
      title: 'Priorité',
      dataIndex: 'priority_score',
      key: 'priority',
      width: 120,
      render: (priority) => {
        if (priority > 0.7) {
          return <Tag color="red" icon={<TrophyOutlined />}>Critique</Tag>;
        } else if (priority > 0.5) {
          return <Tag color="orange" icon={<RiseOutlined />}>Haute</Tag>;
        } else if (priority > 0.3) {
          return <Tag color="blue">Moyenne</Tag>;
        } else {
          return <Tag color="default">Faible</Tag>;
        }
      },
    },
  ];

  // Priority links columns for implementation
  const priorityColumns = [
    {
      title: 'Phase',
      dataIndex: 'rank',
      key: 'phase',
      width: 80,
      render: (rank) => (
        <Tag color={rank <= 2 ? 'gold' : 'blue'}>
          Phase {rank <= 2 ? '1' : '2'}
        </Tag>
      ),
    },
    {
      title: 'Source → Target',
      key: 'connection',
      render: (_, record) => (
        <Space>
          <Text strong>{record.source}</Text>
          <Text type="secondary">→</Text>
          <Text strong>{record.target}</Text>
        </Space>
      ),
    },
    {
      title: 'Score Priorité',
      dataIndex: 'priority_score',
      key: 'priority_score',
      width: 120,
      render: (score) => (
        <Progress 
          percent={Math.round(score * 100)} 
          size="small" 
          format={() => `${(score * 100).toFixed(1)}%`}
        />
      ),
    },
    {
      title: 'Recommandation',
      dataIndex: 'recommendation',
      key: 'recommendation',
      render: (rec) => {
        const color = rec === 'High Priority' ? 'red' : 
                      rec === 'Medium Priority' ? 'orange' : 'default';
        return <Tag color={color}>{rec}</Tag>;
      },
    },
  ];

  // Check if we have applications in diagram
  const currentApps = extractApplicationsFromDiagram();
  const currentLinks = extractAllLinks();
  const hasApplications = currentApps.length > 0;

  return (
    <div style={{ padding: '0 8px' }}>
      {/* Header */}
      <div style={{ marginBottom: '24px' }}>
        <Title level={3} style={{ margin: 0 }}>
          <LinkOutlined style={{ color: '#52c41a', marginRight: '8px' }} />
          Prédiction de Liens IA
        </Title>
        <Paragraph type="secondary" style={{ margin: '8px 0 0 0' }}>
          Analysez votre réseau d'applications et obtenez des recommandations de liens pour optimiser l'interopérabilité using Node2Vec embeddings.
        </Paragraph>
      </div>

      {/* System Status */}
      {backendStatus !== 'online' && (
        <Alert
          message="Backend non disponible"
          description="Le service de prédiction IA n'est pas accessible. Veuillez vérifier que le serveur backend est démarré."
          type="warning"
          closable
          style={{ marginBottom: '16px' }}
        />
      )}

      {/* Current System Overview */}
      <Card 
        title={
          <Space>
            <NodeIndexOutlined />
            <span>État Actuel du Réseau</span>
          </Space>
        } 
        style={{ marginBottom: '16px' }}
        size="small"
      >
        <Row gutter={16}>
          <Col span={6}>
            <Statistic
              title="Applications"
              value={currentApps.length}
              prefix={<InfoCircleOutlined />}
            />
          </Col>
          <Col span={6}>
            <Statistic
              title="Liens Existants"
              value={currentLinks.length}
              prefix={<BranchesOutlined />}
            />
          </Col>
          <Col span={6}>
            <Statistic
              title="Densité Réseau"
              value={currentApps.length > 1 ? 
                `${((currentLinks.length / (currentApps.length * (currentApps.length - 1))) * 100).toFixed(1)}%` : 
                '0%'
              }
              prefix={<PartitionOutlined />}
            />
          </Col>
          <Col span={6}>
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
        
        {hasApplications && (
          <>
            <Divider orientation="left" style={{ margin: '16px 0 8px 0' }}>
              Applications du Réseau ({currentApps.length})
            </Divider>
            <div style={{ marginTop: '12px' }}>
              {currentApps.map((app, index) => (
                <Tag key={index} color="processing" style={{ margin: '2px' }}>
                  {app.nom_application}
                </Tag>
              ))}
            </div>
            
            {currentLinks.length > 0 && (
              <>
                <Divider orientation="left" style={{ margin: '16px 0 8px 0' }}>
                  Liens Actuels par Type
                </Divider>
                <Row gutter={16}>
                  <Col span={12}>
                    <Text type="secondary">Liens Manuels: </Text>
                    <Tag color="blue">{links.length}</Tag>
                  </Col>
                  <Col span={12}>
                    <Text type="secondary">Interconnections: </Text>
                    <Tag color="green">{(diagram?.interconnections?.length || 0)}</Tag>
                  </Col>
                </Row>
              </>
            )}
          </>
        )}
      </Card>

      {/* Prediction Controls */}
      <Card 
        title={
          <Space>
            <SettingOutlined />
            <span>Configuration de la Prédiction</span>
          </Space>
        } 
        style={{ marginBottom: '16px' }}
        size="small"
      >
        <Row gutter={16} style={{ marginBottom: '16px' }}>
          <Col span={8}>
            <Space direction="vertical" style={{ width: '100%' }}>
              <Text strong>Nombre de liens à prédire:</Text>
              <InputNumber
                min={1}
                max={50}
                value={maxPredictions}
                onChange={setMaxPredictions}
                style={{ width: '100%' }}
              />
            </Space>
          </Col>
          <Col span={8}>
            <Space direction="vertical" style={{ width: '100%' }}>
              <Text strong>Seuil de similarité:</Text>
              <Slider
                min={0.1}
                max={0.9}
                step={0.1}
                value={minSimilarity}
                onChange={setMinSimilarity}
                tooltip={{ formatter: (value) => `${(value * 100).toFixed(0)}%` }}
                marks={{
                  0.1: '10%',
                  0.3: '30%',
                  0.5: '50%',
                  0.7: '70%',
                  0.9: '90%'
                }}
              />
            </Space>
          </Col>
          <Col span={8}>
            <Space direction="vertical" style={{ width: '100%' }}>
              <Text strong>Mode d'optimisation:</Text>
              <Select
                value={optimizationMode}
                onChange={setOptimizationMode}
                style={{ width: '100%' }}
                options={[
                  { value: 'quality', label: '🎯 Qualité - Moins de liens, plus précis' },
                  { value: 'balanced', label: '⚖️ Équilibré - Compromis qualité/quantité' },
                  { value: 'quantity', label: '📈 Quantité - Plus de liens potentiels' }
                ]}
              />
            </Space>
          </Col>
        </Row>
        
        <Row justify="center">
          <Col>
            <Button
              type="primary"
              size="large"
              icon={<ThunderboltOutlined />}
              onClick={runLinkPrediction}
              loading={isLoading}
              disabled={!hasApplications || backendStatus !== 'online'}
            >
              {isLoading ? 'Analyse du réseau en cours...' : 'Lancer la Prédiction de Liens'}
            </Button>
          </Col>
        </Row>
        
        {!hasApplications && (
          <Alert
            message="Réseau insuffisant"
            description="Veuillez ajouter au moins 2 applications dans votre diagramme pour analyser les liens potentiels."
            type="info"
            style={{ marginTop: '12px' }}
          />
        )}
      </Card>

      {/* Loading State */}
      {isLoading && (
        <Card>
          <div style={{ textAlign: 'center', padding: '40px 0' }}>
            <Spin size="large" />
            <div style={{ marginTop: '16px' }}>
              <Text strong>Analyse du réseau avec Node2Vec...</Text>
              <br />
              <Text type="secondary">
                Génération d'embeddings et calcul de similarités cosinus pour identifier les liens optimaux.
              </Text>
            </div>
          </div>
        </Card>
      )}

      {/* Error State */}
      {error && !isLoading && (
        <Alert
          message="Erreur de Prédiction des Liens"
          description={error}
          type="error"
          closable
          onClose={() => clearPredictionError('links')}
          style={{ marginBottom: '16px' }}
          action={
            <Button size="small" icon={<ReloadOutlined />} onClick={runLinkPrediction}>
              Réessayer
            </Button>
          }
        />
      )}

      {/* Results */}
      {predictions && !isLoading && (
        <>
          {/* Summary Statistics */}
          <Card title="Résultats de l'Analyse" style={{ marginBottom: '16px' }}>
            <Row gutter={16} style={{ marginBottom: '16px' }}>
              <Col span={6}>
                <Statistic
                  title="Liens Recommandés"
                  value={predictions.link_predictions?.total_predictions || 0}
                  prefix={<LinkOutlined />}
                  valueStyle={{ color: '#3f8600' }}
                />
              </Col>
              <Col span={6}>
                <Statistic
                  title="Similarité Moyenne"
                  value={`${((predictions.link_predictions?.average_similarity || 0) * 100).toFixed(1)}%`}
                  prefix={<RiseOutlined />}
                />
              </Col>
              <Col span={6}>
                <Statistic
                  title="Score Interopérabilité"
                  value={`${(predictions.si_info?.baseline_score || 0).toFixed(2)}/5.0`}
                  prefix={<TrophyOutlined />}
                />
              </Col>
              <Col span={6}>
                <Statistic
                  title="Mode Optimisation"
                  value={predictions.si_info?.optimization_mode || 'balanced'}
                  prefix={<SettingOutlined />}
                />
              </Col>
            </Row>

            {/* Network Visualization */}
            {predictions.link_predictions?.predicted_links?.length > 0 && (
              <div style={{ marginBottom: '16px' }}>
                <ReactFlowNetworkVisualization 
                  applications={currentApps}
                  manualLinks={links} // Liens manuels uniquement
                  interconnections={diagram?.interconnections || []} // Interconnections du diagramme
                  predictedLinks={predictions.link_predictions.predicted_links}
                />
              </div>
            )}
          </Card>

          {/* Detailed Results in Collapsible Sections */}
          <Collapse defaultActiveKey={['links']} size="large">
            {/* Predicted Links */}
            <Panel 
              header={
                <Space>
                  <LinkOutlined />
                  <span>Liens Recommandés</span>
                  <Badge count={predictions.link_predictions?.total_predictions || 0} />
                </Space>
              } 
              key="links"
            >
              {predictions.link_predictions?.predicted_links?.length > 0 ? (
                <Table
                  dataSource={predictions.link_predictions.predicted_links.map((link, index) => ({
                    ...link,
                    key: index
                  }))}
                  columns={linkColumns}
                  pagination={{ pageSize: 10 }}
                  size="middle"
                />
              ) : (
                <Empty 
                  description="Aucun lien recommandé trouvé"
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                />
              )}
            </Panel>

            {/* Implementation Priority */}
            <Panel 
              header={
                <Space>
                  <TrophyOutlined />
                  <span>Priorités d'Implémentation</span>
                  <Badge count={predictions.implementation_priority?.length || 0} />
                </Space>
              } 
              key="priority"
            >
              {predictions.implementation_priority?.length > 0 ? (
                <Table
                  dataSource={predictions.implementation_priority.map((item, index) => ({
                    ...item,
                    key: index
                  }))}
                  columns={priorityColumns}
                  pagination={false}
                  size="middle"
                />
              ) : (
                <Empty description="Aucune priorité définie" />
              )}
            </Panel>


            {/* Network Analysis */}
            <Panel 
              header={
                <Space>
                  <PartitionOutlined />
                  <span>Analyse du Réseau</span>
                </Space>
              } 
              key="network"
            >
              {predictions.network_analysis && (
                <>
                  <Row gutter={16} style={{ marginBottom: '16px' }}>
                    <Col span={8}>
                      <Statistic
                        title="Densité du Réseau"
                        value={`${((predictions.network_analysis.network_metrics?.network_density || 0) * 100).toFixed(1)}%`}
                        prefix={<PartitionOutlined />}
                      />
                    </Col>
                    <Col span={8}>
                      <Statistic
                        title="Diamètre du Réseau"
                        value={predictions.network_analysis.network_metrics?.diameter || 0}
                        prefix={<NodeIndexOutlined />}
                      />
                    </Col>
                    <Col span={8}>
                      <Statistic
                        title="Composants Connectés"
                        value={predictions.network_analysis.current_connectivity?.connected_components || 0}
                        prefix={<BranchesOutlined />}
                      />
                    </Col>
                  </Row>

                  {predictions.network_analysis.topology_insights?.length > 0 && (
                    <div>
                      <Title level={5}>Insights Topologiques</Title>
                      {predictions.network_analysis.topology_insights.map((insight, index) => (
                        <Alert
                          key={index}
                          message={insight}
                          type="info"
                          showIcon
                          style={{ marginBottom: '8px' }}
                        />
                      ))}
                    </div>
                  )}
                </>
              )}
            </Panel>

            {/* Recommendations */}
            {predictions.optimization_recommendations?.length > 0 && (
              <Panel 
                header={
                  <Space>
                    <InfoCircleOutlined />
                    <span>Recommandations</span>
                    <Badge count={predictions.optimization_recommendations.length} />
                  </Space>
                } 
                key="recommendations"
              >
                {predictions.optimization_recommendations.map((rec, index) => (
                  <Alert
                    key={index}
                    message={rec}
                    type="success"
                    showIcon
                    style={{ marginBottom: '8px' }}
                  />
                ))}
              </Panel>
            )}
          </Collapse>

          {/* Debug Info */}
          {predictions.debug_info && (
            <Card 
              title="Informations de Debug" 
              size="small" 
              style={{ marginTop: '16px' }}
              type="inner"
            >
              <Row gutter={16}>
                <Col span={8}>
                  <Text type="secondary">Apps en Référence: </Text>
                  <Text>{predictions.debug_info.total_apps_in_reference}</Text>
                </Col>
                <Col span={8}>
                  <Text type="secondary">Apps SI Trouvées: </Text>
                  <Text>{predictions.debug_info.si_apps_found_in_reference}</Text>
                </Col>
                <Col span={8}>
                  <Text type="secondary">Seuil Utilisé: </Text>
                  <Text>{(predictions.debug_info.threshold_used * 100).toFixed(0)}%</Text>
                </Col>
              </Row>
            </Card>
          )}
        </>
      )}
    </div>
  );
};

export default LinkPrediction;