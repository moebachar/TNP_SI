import React, { useState } from 'react';
import { Layout, Menu, message, Space } from 'antd';
import { RobotOutlined, LinkOutlined, ExclamationCircleOutlined, SaveOutlined } from '@ant-design/icons';
import { useFlexDiagramStore } from '../store/flexDiagramStore';
import ApplicationPrediction from '../components/analysis/ApplicationPrediction';
import LinkPrediction from '../components/analysis/LinkPrediction';
import AnomalyDetection from '../components/analysis/AnomalyDetection';

const { Sider, Content } = Layout;

const Analysis = () => {
  const [selectedKey, setSelectedKey] = useState('prediction');
  const { 
    diagram, 
    currentFilePath, 
    applicationPredictions,
    linkPredictions,
    anomalyResults
  } = useFlexDiagramStore();

  const showSaveReminder = () => {
    if (diagram && !currentFilePath) {
      message.warning({
        content: 'N\'oubliez pas de sauvegarder votre projet avant de lancer les analyses IA !',
        duration: 5,
        icon: <SaveOutlined />,
      });
    }
  };

  const handleMenuClick = ({ key }) => {
    showSaveReminder();
    setSelectedKey(key);
  };


  const menuItems = [
    {
      key: 'prediction',
      icon: <RobotOutlined />,
      label: 'Prédiction des Applications',
    },
    {
      key: 'links',
      icon: <LinkOutlined />,
      label: 'Prédiction des Liens',
    },
    {
      key: 'anomalies',
      icon: <ExclamationCircleOutlined />,
      label: 'Détection des Anomalies',
    },
  ];

  const renderContent = () => {
    switch (selectedKey) {
      case 'prediction':
        return <ApplicationPrediction />;
      case 'links':
        return <LinkPrediction />;
      case 'anomalies':
        return <AnomalyDetection />;
      default:
        return <div>Sélectionnez une analyse</div>;
    }
  };

  return (
    <Layout style={{ height: 'calc(100vh - 64px)' }}>
      <Sider width={250} style={{ background: '#fff', borderRight: '1px solid #f0f0f0' }}>
        <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
          <Menu
            mode="inline"
            selectedKeys={[selectedKey]}
            style={{ flex: 1, borderRight: 0 }}
            items={menuItems}
            onClick={handleMenuClick}
          />
          
          {/* Analysis Status */}
          <div style={{ 
            padding: '16px', 
            borderTop: '1px solid #f0f0f0',
            backgroundColor: '#fafafa'
          }}>
            
            {/* Status indicator */}
            <div style={{ 
              fontSize: '11px', 
              color: '#666',
              textAlign: 'center'
            }}>
              <Space size="small">
                <span style={{ 
                  color: applicationPredictions ? '#52c41a' : '#d9d9d9' 
                }}>
                  Applications
                </span>
                <span style={{ 
                  color: linkPredictions ? '#52c41a' : '#d9d9d9' 
                }}>
                  Liens
                </span>
                <span style={{ 
                  color: anomalyResults ? '#52c41a' : '#d9d9d9' 
                }}>
                  Anomalies
                </span>
              </Space>
              <div style={{ 
                marginTop: '4px',
                color: (applicationPredictions && linkPredictions && anomalyResults) ? '#52c41a' : '#fa8c16'
              }}>
                {(applicationPredictions && linkPredictions && anomalyResults)
                  ? 'Toutes les analyses complétées' 
                  : `${[applicationPredictions, linkPredictions, anomalyResults].filter(Boolean).length}/3 analyses complétées`
                }
              </div>
            </div>
          </div>
        </div>
      </Sider>
      <Layout>
        <Content style={{ padding: '24px', background: '#fff' }}>
          {renderContent()}
        </Content>
      </Layout>
    </Layout>
  );
};

export default Analysis;