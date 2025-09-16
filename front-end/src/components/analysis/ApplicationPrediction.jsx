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
  Empty
} from 'antd';
import { 
  RobotOutlined, 
  ThunderboltOutlined, 
  CheckCircleOutlined,
  InfoCircleOutlined,
  ReloadOutlined
} from '@ant-design/icons';
import { useFlexDiagramStore } from '../../store/flexDiagramStore';
import { useDatasetStore } from '../../store/datasetStore';
import apiService from '../../services/apiService';

const { Title, Text, Paragraph } = Typography;

const ApplicationPrediction = () => {
  const [topK, setTopK] = useState(5);

  const { 
    diagram, 
    links, 
    applicationPredictions,
    predictionLoading,
    predictionErrors,
    setApplicationPredictions,
    setPredictionLoading,
    setPredictionError,
    clearPredictionError
  } = useFlexDiagramStore();
  
  // Use store values instead of local state
  const isLoading = predictionLoading.applications;
  const predictions = applicationPredictions;
  const error = predictionErrors.applications;
  const { backendStatus } = useDatasetStore();

  // Extract applications from diagram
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

  // Run prediction
  const runPrediction = async () => {
    try {
      setPredictionLoading('applications', true);
      clearPredictionError('applications');
      setApplicationPredictions(null);

      // Check if backend is available
      if (backendStatus !== 'online') {
        throw new Error('Backend non disponible. Veuillez vérifier la connexion.');
      }

      const apps = extractApplicationsFromDiagram();
      const linksData = extractAllLinks();

      if (apps.length === 0) {
        throw new Error('Aucune application trouvée dans le diagramme. Veuillez d\'abord ajouter des applications.');
      }

      console.log('🤖 Starting prediction with:', {
        apps: apps.length,
        links: linksData.length,
        topK
      });

      const response = await apiService.predictApplications({
        apps,
        links: linksData,
        top_k: topK
      });

      if (response.status === 'success') {
        setApplicationPredictions(response);
        message.success(`${response.predictions.length} recommandations générées avec succès !`);
        console.log('✅ Predictions received:', response);
      } else {
        throw new Error(response.message || 'Erreur dans la réponse de prédiction');
      }

    } catch (error) {
      console.error('❌ Prediction error:', error);
      setPredictionError('applications', error.message);
      message.error(`Erreur de prédiction: ${error.message}`);
    } finally {
      setPredictionLoading('applications', false);
    }
  };

  // Table columns for predictions
  const columns = [
    {
      title: 'Rang',
      dataIndex: 'rank',
      key: 'rank',
      width: 80,
      render: (_, __, index) => (
        <Tag color={index < 2 ? 'gold' : index < 4 ? 'blue' : 'default'}>
          #{index + 1}
        </Tag>
      ),
    },
    {
      title: 'Application Recommandée',
      dataIndex: 'application',
      key: 'application',
      render: (text) => (
        <Text strong style={{ fontSize: '14px' }}>
          {text}
        </Text>
      ),
    },
    {
      title: 'Confiance',
      dataIndex: 'confidence',
      key: 'confidence',
      width: 200,
      render: (confidence, record) => (
        <Space direction="vertical" size="small" style={{ width: '100%' }}>
          <Progress
            percent={Math.round(confidence * 100)}
            size="small"
            status={confidence > 0.7 ? 'success' : confidence > 0.5 ? 'active' : 'normal'}
            format={() => record.confidence_percentage}
          />
        </Space>
      ),
    },
    {
      title: 'Recommandation',
      key: 'recommendation',
      render: (_, record) => {
        const confidence = record.confidence;
        if (confidence > 0.8) {
          return <Tag color="green">Fortement Recommandée</Tag>;
        } else if (confidence > 0.6) {
          return <Tag color="blue">Recommandée</Tag>;
        } else if (confidence > 0.4) {
          return <Tag color="orange">À Considérer</Tag>;
        } else {
          return <Tag color="default">Faible Priorité</Tag>;
        }
      },
    },
  ];

  // Check if we have applications in diagram
  const currentApps = extractApplicationsFromDiagram();
  const hasApplications = currentApps.length > 0;

  return (
    <div style={{ padding: '0 8px' }}>
      {/* Header */}
      <div style={{ marginBottom: '24px' }}>
        <Title level={3} style={{ margin: 0 }}>
          <RobotOutlined style={{ color: '#89e89c', marginRight: '8px' }} />
          Prédiction d'Applications IA
        </Title>
        <Paragraph type="secondary" style={{ margin: '8px 0 0 0' }}>
          Utilisez l'intelligence artificielle pour recommander les meilleures applications à ajouter à votre système d'information.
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
        
        {hasApplications && (
          <>
            <Divider orientation="left" style={{ margin: '16px 0 8px 0' }}>
              Applications Actuelles
            </Divider>
            <div style={{ marginTop: '12px' }}>
              {currentApps.map((app, index) => (
                <Tag key={index} style={{ margin: '2px' }}>
                  {app.nom_application}
                </Tag>
              ))}
            </div>
            
            {extractAllLinks().length > 0 && (
              <>
                <Divider orientation="left" style={{ margin: '16px 0 8px 0' }}>
                  Liens Détectés ({extractAllLinks().length})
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
        title="Paramètres de Prédiction" 
        style={{ marginBottom: '16px' }}
        size="small"
      >
        <Row gutter={16} align="middle">
          <Col span={12}>
            <Space>
              <Text>Nombre de recommandations :</Text>
              <InputNumber
                min={1}
                max={20}
                value={topK}
                onChange={setTopK}
                style={{ width: '80px' }}
              />
            </Space>
          </Col>
          <Col span={12} style={{ textAlign: 'right' }}>
            <Button
              type="primary"
              icon={<ThunderboltOutlined />}
              onClick={runPrediction}
              loading={isLoading}
              disabled={!hasApplications || backendStatus !== 'online'}
              size="large"
            >
              {isLoading ? 'Analyse en cours...' : 'Lancer la Prédiction IA'}
            </Button>
          </Col>
        </Row>
        
        {!hasApplications && (
          <Alert
            message="Aucune application détectée"
            description="Veuillez d'abord ajouter des applications dans votre diagramme avant de lancer la prédiction."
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
              <Text strong>Analyse des applications en cours...</Text>
              <br />
              <Text type="secondary">
                Le modèle GCN analyse votre système d'information pour générer des recommandations personnalisées.
              </Text>
            </div>
          </div>
        </Card>
      )}

      {/* Error State */}
      {error && !isLoading && (
        <Alert
          message="Erreur de Prédiction"
          description={error}
          type="error"
          closable
          onClose={() => clearPredictionError('applications')}
          style={{ marginBottom: '16px' }}
          action={
            <Button size="small" icon={<ReloadOutlined />} onClick={runPrediction}>
              Réessayer
            </Button>
          }
        />
      )}

      {/* Results */}
      {predictions && !isLoading && (
        <Card title="Résultats de la Prédiction">
          {/* Summary */}
          <div style={{ marginBottom: '16px' }}>
            <Row gutter={16}>
              <Col span={8}>
                <Statistic
                  title="Recommandations Générées"
                  value={predictions.predictions?.length || 0}
                  prefix={<RobotOutlined />}
                />
              </Col>
              <Col span={8}>
                <Statistic
                  title="Applications Analysées"
                  value={predictions.si_info?.num_apps || 0}
                  prefix={<InfoCircleOutlined />}
                />
              </Col>
              <Col span={8}>
                <Statistic
                  title="Liens Pris en Compte"
                  value={predictions.si_info?.num_links || 0}
                  prefix={<InfoCircleOutlined />}
                />
              </Col>
            </Row>
          </div>

          <Divider />

          {/* Predictions Table */}
          {predictions.predictions && predictions.predictions.length > 0 ? (
            <Table
              dataSource={predictions.predictions.map((pred, index) => ({
                ...pred,
                key: index
              }))}
              columns={columns}
              pagination={false}
              size="middle"
            />
          ) : (
            <Empty 
              description="Aucune recommandation générée"
              image={Empty.PRESENTED_IMAGE_SIMPLE}
            />
          )}

          {/* System Info */}
          {predictions.si_info?.app_names && predictions.si_info.app_names.length > 0 && (
            <>
              <Divider orientation="left">Applications Analysées</Divider>
              <div>
                {predictions.si_info.app_names.map((appName, index) => (
                  <Tag key={index} color="blue" style={{ margin: '2px' }}>
                    {appName}
                  </Tag>
                ))}
              </div>
            </>
          )}
        </Card>
      )}
    </div>
  );
};

export default ApplicationPrediction;