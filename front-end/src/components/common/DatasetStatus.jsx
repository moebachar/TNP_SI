import React from "react";
import { Card, Statistic, Row, Col, Tag, Button, Space, Collapse } from "antd";
import { DatabaseOutlined, LinkOutlined, ReloadOutlined, CheckCircleOutlined, ExclamationCircleOutlined, BranchesOutlined } from "@ant-design/icons";
import { useDatasetStore } from "../../store/datasetStore";
import { getUniqueSousDomaineValues, getUniqueFonctionValues } from "../../utils/datasetHelpers";

const { Panel } = Collapse;

function DatasetStatus() {
  const {
    applications,
    links,
    isLoading,
    error,
    backendStatus,
    lastUpdated,
    refreshDatasets,
    getDatasetStats
  } = useDatasetStore();

  const stats = getDatasetStats();

  // Get unique sous_domaine and fonction values for testing
  const sousDomaineValues = getUniqueSousDomaineValues(applications);
  const fonctionValues = getUniqueFonctionValues(applications);

  // Debug logging
  React.useEffect(() => {
    if (applications && applications.length > 0) {
      console.log('🔍 DatasetStatus Debug:');
      console.log('Total applications:', applications.length);
      console.log('Sample application:', applications[0]);
      console.log('Available fields:', Object.keys(applications[0] || {}));
      console.log('Sous-domaines found:', sousDomaineValues.length, sousDomaineValues.slice(0, 5));
      console.log('Fonctions found:', fonctionValues.length, fonctionValues.slice(0, 5));
    }
  }, [applications, sousDomaineValues, fonctionValues]);

  const handleRefresh = async () => {
    try {
      await refreshDatasets();
    } catch (error) {
      console.error('Failed to refresh datasets:', error);
    }
  };

  const getStatusColor = () => {
    switch (backendStatus) {
      case 'online': return 'success';
      case 'offline': return 'error';
      default: return 'default';
    }
  };

  const getStatusIcon = () => {
    switch (backendStatus) {
      case 'online': return <CheckCircleOutlined />;
      case 'offline': return <ExclamationCircleOutlined />;
      default: return <DatabaseOutlined />;
    }
  };

  return (
    <Card 
      title="État des Données" 
      size="small"
      extra={
        <Space>
          <Tag 
            color={getStatusColor()} 
            icon={getStatusIcon()}
          >
            {backendStatus === 'online' ? 'En ligne' : 
             backendStatus === 'offline' ? 'Hors ligne' : 'Inconnu'}
          </Tag>
          <Button 
            size="small" 
            icon={<ReloadOutlined />} 
            onClick={handleRefresh}
            loading={isLoading}
          >
            Actualiser
          </Button>
        </Space>
      }
    >
      <Row gutter={16}>
        <Col span={6}>
          <Statistic
            title="Applications"
            value={stats.totalApplications}
            prefix={<DatabaseOutlined />}
            valueStyle={{ color: '#89e89c' }}
          />
        </Col>
        <Col span={6}>
          <Statistic
            title="Liens"
            value={stats.totalLinks}
            prefix={<LinkOutlined />}
            valueStyle={{ color: '#52c41a' }}
          />
        </Col>
        <Col span={6}>
          <Statistic
            title="Sous-domaines"
            value={sousDomaineValues.length}
            prefix={<BranchesOutlined />}
            valueStyle={{ color: '#fa8c16' }}
          />
        </Col>
        <Col span={6}>
          <Statistic
            title="Fonctions"
            value={fonctionValues.length}
            prefix={<BranchesOutlined />}
            valueStyle={{ color: '#722ed1' }}
          />
        </Col>
      </Row>
      <Row gutter={16} style={{ marginTop: 16 }}>
        <Col span={24}>
          <Statistic
            title="Dernière MAJ"
            value={lastUpdated ? new Date(lastUpdated).toLocaleTimeString() : 'Jamais'}
            valueStyle={{ 
              color: stats.hasError ? '#ff4d4f' : '#89e89c',
              fontSize: '14px'
            }}
          />
        </Col>
      </Row>
      
      {error && (
        <div style={{ marginTop: 8, color: '#ff4d4f', fontSize: '12px' }}>
          ⚠️ {error}
        </div>
      )}

      {/* Collapsible sections to show examples */}
      {(sousDomaineValues.length > 0 || fonctionValues.length > 0) && (
        <Collapse size="small" style={{ marginTop: 8 }}>
          {sousDomaineValues.length > 0 && (
            <Panel header={`Exemples de sous-domaines (${sousDomaineValues.length} au total)`} key="1">
              <div style={{ fontSize: '12px' }}>
                {sousDomaineValues.slice(0, 15).map((value, index) => (
                  <Tag key={`sd-${index}`} color="orange" style={{ margin: '2px' }}>{value}</Tag>
                ))}
                {sousDomaineValues.length > 15 && (
                  <Tag style={{ margin: '2px' }}>... et {sousDomaineValues.length - 15} autres</Tag>
                )}
              </div>
            </Panel>
          )}
          
          {fonctionValues.length > 0 && (
            <Panel header={`Exemples de fonctions (${fonctionValues.length} au total)`} key="2">
              <div style={{ fontSize: '12px' }}>
                {fonctionValues.slice(0, 15).map((value, index) => (
                  <Tag key={`fn-${index}`} color="purple" style={{ margin: '2px' }}>{value}</Tag>
                ))}
                {fonctionValues.length > 15 && (
                  <Tag style={{ margin: '2px' }}>... et {fonctionValues.length - 15} autres</Tag>
                )}
              </div>
            </Panel>
          )}
        </Collapse>
      )}
    </Card>
  );
}

export default DatasetStatus;