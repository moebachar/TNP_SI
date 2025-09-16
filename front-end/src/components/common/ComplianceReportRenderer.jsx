import React from 'react';
import { 
  Card, 
  Typography, 
  Tag, 
  Space, 
  Row, 
  Col, 
  Badge, 
  Progress, 
  Table, 
  Timeline,
  Statistic,
  Alert,
  Divider
} from 'antd';
import {
  FileTextOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  WarningOutlined,
  SecurityScanOutlined,
  EyeOutlined,
  UserOutlined,
  SafetyOutlined
} from '@ant-design/icons';

const { Title, Paragraph, Text } = Typography;

const ComplianceReportRenderer = ({ reportData }) => {
  if (!reportData || !reportData.report) {
    return (
      <Alert
        message="Aucune donnée de rapport disponible"
        description="Le rapport de conformité n'a pas pu être chargé."
        type="warning"
        showIcon
      />
    );
  }

  const { report, si_info, summary } = reportData;
  const { metadata, sections } = report.content;

  // Risk level color mapping
  const getRiskLevelColor = (level) => {
    switch (level) {
      case 'Élevé':
        return '#f5222d';
      case 'Modéré':
        return '#fa8c16';
      case 'Faible':
        return '#52c41a';
      default:
        return '#d9d9d9';
    }
  };

  // Compliance level color mapping
  const getComplianceLevelColor = (level) => {
    switch (level) {
      case 'AAA':
        return '#52c41a';
      case 'AA':
        return '#fadb14';
      case 'A':
        return '#fa8c16';
      case 'NC':
        return '#f5222d';
      default:
        return '#d9d9d9';
    }
  };

  // Render metadata header
  const renderHeader = () => (
    <Card style={{ marginBottom: '24px', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
      <div style={{ color: 'white' }}>
        <Title level={1} style={{ color: 'white', margin: 0, textAlign: 'center' }}>
          <FileTextOutlined style={{ marginRight: '12px' }} />
          {metadata.title}
        </Title>
        <Row gutter={[24, 16]} style={{ marginTop: '24px' }}>
          <Col span={6}>
            <Statistic
              title={<span style={{ color: '#e6f7ff' }}>Date du Rapport</span>}
              value={new Date(metadata.date).toLocaleDateString('fr-FR')}
              prefix={<ClockCircleOutlined />}
              valueStyle={{ color: 'white' }}
            />
          </Col>
          <Col span={6}>
            <Statistic
              title={<span style={{ color: '#e6f7ff' }}>Applications Analysées</span>}
              value={si_info.num_apps}
              prefix={<UserOutlined />}
              valueStyle={{ color: 'white' }}
            />
          </Col>
          <Col span={6}>
            <Statistic
              title={<span style={{ color: '#e6f7ff' }}>Liaisons Examinées</span>}
              value={si_info.num_links}
              prefix={<SafetyOutlined />}
              valueStyle={{ color: 'white' }}
            />
          </Col>
          <Col span={6}>
            <Statistic
              title={<span style={{ color: '#e6f7ff' }}>Réglementations</span>}
              value={summary.total_regulations}
              prefix={<SecurityScanOutlined />}
              valueStyle={{ color: 'white' }}
            />
          </Col>
        </Row>
        <div style={{ textAlign: 'center', marginTop: '16px' }}>
          <Space>
            {metadata.regulations.map(reg => (
              <Tag key={reg} color="blue" style={{ fontSize: '14px', padding: '4px 12px' }}>
                {reg}
              </Tag>
            ))}
          </Space>
        </div>
      </div>
    </Card>
  );

  // Render risk matrix figure
  const renderRiskMatrix = (figureData) => {
    const { regulations, risk_levels, color_mapping } = figureData.content;
    
    return (
      <Card title={figureData.title || "Matrice des Risques"} style={{ marginBottom: '16px' }}>
        <Row gutter={[16, 16]}>
          {regulations.map((reg, index) => (
            <Col span={8} key={reg.name}>
              <Card
                size="small"
                style={{
                  borderColor: getRiskLevelColor(reg.risk_level),
                  borderWidth: '2px'
                }}
              >
                <div style={{ textAlign: 'center', marginBottom: '12px' }}>
                  <Title level={4} style={{ margin: 0, color: getRiskLevelColor(reg.risk_level) }}>
                    {reg.name}
                  </Title>
                  <Badge
                    color={getRiskLevelColor(reg.risk_level)}
                    text={reg.risk_level}
                    style={{ fontSize: '12px' }}
                  />
                </div>
                <div style={{ textAlign: 'center', marginBottom: '12px' }}>
                  <Progress
                    type="circle"
                    percent={(reg.risk_score / 5) * 100}
                    strokeColor={getRiskLevelColor(reg.risk_level)}
                    format={() => `${reg.risk_score}/5`}
                    size={80}
                  />
                </div>
                <div>
                  <Text strong>Points critiques :</Text>
                  <ul style={{ margin: '8px 0', paddingLeft: '16px', fontSize: '12px' }}>
                    {reg.key_issues.map((issue, issueIndex) => (
                      <li key={issueIndex} style={{ marginBottom: '4px' }}>{issue}</li>
                    ))}
                  </ul>
                </div>
              </Card>
            </Col>
          ))}
        </Row>
      </Card>
    );
  };

  // Render network diagram figure
  const renderNetworkDiagram = (figureData) => {
    const { nodes, edges, legend } = figureData.content;
    
    const columns = [
      {
        title: 'Application',
        dataIndex: 'label',
        key: 'label',
        render: (text, record) => (
          <Space>
            <Badge color={legend.personal} />
            <Text strong>{text}</Text>
          </Space>
        )
      },
      {
        title: 'Type',
        dataIndex: 'type',
        key: 'type',
        render: (type) => (
          <Tag color={type === 'application' ? 'blue' : 'green'}>
            {type.toUpperCase()}
          </Tag>
        )
      },
      {
        title: 'Données Personnelles',
        dataIndex: 'handles_personal_data',
        key: 'handles_personal_data',
        render: (hasData) => hasData ? (
          <Tag color="red" icon={<ExclamationCircleOutlined />}>OUI</Tag>
        ) : (
          <Tag color="green" icon={<CheckCircleOutlined />}>NON</Tag>
        )
      }
    ];

    return (
      <Card title={figureData.title || "Cartographie des Flux"} style={{ marginBottom: '16px' }}>
        <div style={{ marginBottom: '16px' }}>
          <Space>
            <Text strong>Légende :</Text>
            <Tag color={legend.personal}>Données Personnelles</Tag>
            <Tag color={legend.public}>Données Publiques</Tag>
            <Tag color={legend.sensitive}>Données Sensibles</Tag>
          </Space>
        </div>
        <Table
          dataSource={nodes.map((node, index) => ({ ...node, key: index }))}
          columns={columns}
          pagination={false}
          size="small"
        />
        
        <Divider />
        
        <Title level={5}>Connexions Réseau</Title>
        <Row gutter={[16, 8]}>
          {edges.map((edge, index) => (
            <Col span={12} key={index}>
              <Card size="small" style={{ marginBottom: '8px' }}>
                <Text>
                  <Text strong>{edge.source}</Text>
                  {' → '}
                  <Text strong>{edge.target}</Text>
                </Text>
                <br />
                <Space size="small">
                  <Tag color="blue">{edge.protocol}</Tag>
                  <Tag color={edge.encrypted ? 'green' : 'red'}>
                    {edge.encrypted ? 'Chiffré' : 'Non chiffré'}
                  </Tag>
                </Space>
              </Card>
            </Col>
          ))}
        </Row>
      </Card>
    );
  };

  // Render security architecture figure
  const renderSecurityArchitecture = (figureData) => {
    const { zones, applications, security_flows } = figureData.content;
    
    return (
      <Card title={figureData.title || "Architecture de Sécurité"} style={{ marginBottom: '16px' }}>
        <Row gutter={[16, 16]}>
          <Col span={12}>
            <Title level={5}>Zones de Sécurité</Title>
            {zones.map(zone => (
              <Card key={zone.id} size="small" style={{ marginBottom: '8px', borderColor: zone.color }}>
                <Space>
                  <Badge color={zone.color} />
                  <Text strong>{zone.name}</Text>
                  <Tag color={zone.security_level === 'High' ? 'green' : zone.security_level === 'Medium' ? 'orange' : 'red'}>
                    {zone.security_level}
                  </Tag>
                </Space>
              </Card>
            ))}
          </Col>
          <Col span={12}>
            <Title level={5}>Applications par Zone</Title>
            {zones.map(zone => {
              const zoneApps = applications.filter(app => app.zone === zone.id);
              return (
                <div key={zone.id} style={{ marginBottom: '16px' }}>
                  <Text strong style={{ color: zone.color }}>{zone.name} ({zoneApps.length})</Text>
                  <div style={{ marginTop: '4px' }}>
                    {zoneApps.slice(0, 3).map(app => (
                      <Tag key={app.name} style={{ marginBottom: '4px' }}>
                        {app.name}
                      </Tag>
                    ))}
                    {zoneApps.length > 3 && (
                      <Tag>+{zoneApps.length - 3} autres</Tag>
                    )}
                  </div>
                </div>
              );
            })}
          </Col>
        </Row>
        
        <Divider />
        
        <Title level={5}>Flux de Sécurité</Title>
        <Row gutter={[16, 8]}>
          {security_flows.map((flow, index) => (
            <Col span={12} key={index}>
              <Card size="small">
                <Text>
                  <Text strong>{flow.from}</Text> → <Text strong>{flow.to}</Text>
                </Text>
                <br />
                <Space size="small">
                  <Tag color="blue">{flow.protocol}</Tag>
                  <Tag color={flow.firewall ? 'green' : 'red'}>
                    {flow.firewall ? 'Pare-feu' : 'Sans pare-feu'}
                  </Tag>
                  <Tag color={flow.auth_required ? 'green' : 'red'}>
                    {flow.auth_required ? 'Auth requise' : 'Sans auth'}
                  </Tag>
                </Space>
              </Card>
            </Col>
          ))}
        </Row>
      </Card>
    );
  };

  // Render compliance matrix figure
  const renderComplianceMatrix = (figureData) => {
    const { applications, summary, compliance_levels, level_colors } = figureData.content;
    
    const columns = [
      {
        title: 'Application',
        dataIndex: 'name',
        key: 'name',
        render: (name) => <Text strong>{name}</Text>
      },
      {
        title: 'Niveau Actuel',
        dataIndex: 'current_level',
        key: 'current_level',
        render: (level) => (
          <Tag color={getComplianceLevelColor(level)} style={{ minWidth: '40px', textAlign: 'center' }}>
            {level}
          </Tag>
        )
      },
      {
        title: 'Niveau Cible',
        dataIndex: 'target_level',
        key: 'target_level',
        render: (level) => (
          <Tag color={getComplianceLevelColor(level)} style={{ minWidth: '40px', textAlign: 'center' }}>
            {level}
          </Tag>
        )
      },
      {
        title: 'Score',
        dataIndex: 'score',
        key: 'score',
        render: (score) => (
          <Progress 
            percent={score} 
            size="small" 
            strokeColor={score > 50 ? '#52c41a' : score > 25 ? '#fa8c16' : '#f5222d'}
          />
        )
      },
      {
        title: 'Problèmes',
        dataIndex: 'issues_count',
        key: 'issues_count',
        render: (count) => (
          <Badge count={count} style={{ backgroundColor: '#f5222d' }} />
        )
      },
      {
        title: 'Priorité',
        dataIndex: 'priority',
        key: 'priority',
        render: (priority) => (
          <Tag color={priority === 'High' ? 'red' : priority === 'Medium' ? 'orange' : 'green'}>
            {priority}
          </Tag>
        )
      }
    ];

    return (
      <Card title={figureData.title || "Matrice de Conformité RGAA"} style={{ marginBottom: '16px' }}>
        <Row gutter={16} style={{ marginBottom: '16px' }}>
          <Col span={8}>
            <Statistic
              title="Applications Conformes"
              value={summary.compliant_apps}
              suffix={`/ ${summary.total_apps}`}
              valueStyle={{ color: summary.compliant_apps > 0 ? '#52c41a' : '#f5222d' }}
              prefix={<CheckCircleOutlined />}
            />
          </Col>
          <Col span={8}>
            <Statistic
              title="Taux de Conformité"
              value={Math.round(summary.compliance_rate * 100)}
              suffix="%"
              valueStyle={{ color: summary.compliance_rate > 0.5 ? '#52c41a' : '#f5222d' }}
              prefix={<EyeOutlined />}
            />
          </Col>
          <Col span={8}>
            <div style={{ textAlign: 'center' }}>
              <Text strong>Niveaux RGAA</Text>
              <div style={{ marginTop: '8px' }}>
                {compliance_levels.map(level => (
                  <Tag key={level} color={getComplianceLevelColor(level)} style={{ margin: '2px' }}>
                    {level}
                  </Tag>
                ))}
              </div>
            </div>
          </Col>
        </Row>
        
        <Table
          dataSource={applications.map((app, index) => ({ ...app, key: index }))}
          columns={columns}
          pagination={false}
          size="small"
        />
      </Card>
    );
  };

  // Render Gantt chart figure
  const renderGanttChart = (figureData) => {
    const { tasks, milestones, timeline } = figureData.content;
    
    const taskColumns = [
      {
        title: 'Tâche',
        dataIndex: 'name',
        key: 'name',
        width: 300,
        render: (name, record) => (
          <div>
            <Text strong>{name}</Text>
            <br />
            <Text type="secondary" style={{ fontSize: '12px' }}>
              {record.responsible} • {record.regulation}
            </Text>
          </div>
        )
      },
      {
        title: 'Période',
        key: 'period',
        render: (_, record) => (
          <div>
            <Text style={{ fontSize: '12px' }}>
              {new Date(record.start_date).toLocaleDateString('fr-FR')} → {new Date(record.end_date).toLocaleDateString('fr-FR')}
            </Text>
            <br />
            <Text type="secondary" style={{ fontSize: '11px' }}>
              {record.duration_days} jours
            </Text>
          </div>
        )
      },
      {
        title: 'Priorité',
        dataIndex: 'priority',
        key: 'priority',
        render: (priority) => (
          <Tag color={
            priority === 'Critical' ? 'red' : 
            priority === 'High' ? 'orange' : 
            priority === 'Medium' ? 'blue' : 'green'
          }>
            {priority}
          </Tag>
        )
      },
      {
        title: 'Statut',
        dataIndex: 'status',
        key: 'status',
        render: (status) => (
          <Tag color={
            status === 'Completed' ? 'green' : 
            status === 'In Progress' ? 'blue' : 
            status === 'Not Started' ? 'default' : 'red'
          }>
            {status}
          </Tag>
        )
      }
    ];

    return (
      <Card title={figureData.title || "Planification des Actions"} style={{ marginBottom: '16px' }}>
        <Row gutter={16} style={{ marginBottom: '16px' }}>
          <Col span={12}>
            <Card size="small" title="Période du Projet">
              <Timeline mode="left">
                <Timeline.Item color="green">
                  <Text strong>Début : </Text>
                  {new Date(timeline.start).toLocaleDateString('fr-FR')}
                </Timeline.Item>
                <Timeline.Item color="blue">
                  <Text strong>Fin : </Text>
                  {new Date(timeline.end).toLocaleDateString('fr-FR')}
                </Timeline.Item>
              </Timeline>
            </Card>
          </Col>
          <Col span={12}>
            <Card size="small" title="Jalons Importants">
              <Timeline size="small">
                {milestones.map((milestone, index) => (
                  <Timeline.Item 
                    key={index}
                    color={milestone.type === 'Deadline' ? 'red' : milestone.type === 'Review' ? 'orange' : 'blue'}
                  >
                    <Text strong>{milestone.name}</Text>
                    <br />
                    <Text type="secondary" style={{ fontSize: '12px' }}>
                      {new Date(milestone.date).toLocaleDateString('fr-FR')}
                    </Text>
                  </Timeline.Item>
                ))}
              </Timeline>
            </Card>
          </Col>
        </Row>
        
        <Title level={5}>Tâches du Projet</Title>
        <Table
          dataSource={tasks.map((task, index) => ({ ...task, key: index }))}
          columns={taskColumns}
          pagination={false}
          size="small"
          scroll={{ x: true }}
        />
      </Card>
    );
  };

  // Render figure based on chart type
  const renderFigure = (figureKey, figureData) => {
    const chartType = figureData.content?.chart_type;
    
    switch (chartType) {
      case 'risk_matrix':
        return renderRiskMatrix(figureData);
      case 'network_diagram':
        return renderNetworkDiagram(figureData);
      case 'security_architecture':
        return renderSecurityArchitecture(figureData);
      case 'compliance_matrix':
        return renderComplianceMatrix(figureData);
      case 'gantt_chart':
        return renderGanttChart(figureData);
      default:
        return (
          <Card title={figureKey} style={{ marginBottom: '16px' }}>
            <Alert
              message="Type de diagramme non supporté"
              description={`Le type "${chartType}" n'est pas encore pris en charge.`}
              type="info"
              showIcon
            />
          </Card>
        );
    }
  };

  // Render text content
  const renderTextContent = (content) => (
    <div style={{ marginBottom: '16px' }}>
      <Paragraph style={{ textAlign: 'justify', lineHeight: '1.6' }}>
        {content}
      </Paragraph>
    </div>
  );

  // Render section elements
  const renderSectionElements = (elements) => {
    return Object.entries(elements).map(([elementKey, elementData]) => (
      <div key={elementKey} style={{ marginBottom: '24px' }}>
        <Title level={4} style={{ color: '#89e89c', borderBottom: '2px solid #f0f0f0', paddingBottom: '8px' }}>
          {elementKey}
        </Title>
        {elementData.type === 'text' ? 
          renderTextContent(elementData.content) : 
          renderFigure(elementKey, elementData)
        }
      </div>
    ));
  };

  // Render main sections
  const renderSections = () => {
    return Object.entries(sections).map(([sectionKey, sectionData]) => (
      <Card 
        key={sectionKey}
        title={
          <Title level={2} style={{ color: '#722ed1', margin: 0 }}>
            {sectionKey}
          </Title>
        }
        style={{ marginBottom: '32px' }}
        bodyStyle={{ padding: '24px' }}
      >
        {renderSectionElements(sectionData.elements)}
      </Card>
    ));
  };

  // Render report footer
  const renderFooter = () => (
    <Card style={{ marginTop: '24px', textAlign: 'center', background: '#fafafa' }}>
      <Space direction="vertical" align="center">
        <Text type="secondary">
          Rapport généré le {new Date(report.metadata?.generation_timestamp).toLocaleString('fr-FR')}
        </Text>
        <Text type="secondary">
          Temps de lecture estimé : {summary.estimated_read_time_minutes} minutes
        </Text>
        <Text type="secondary">
          Modèle utilisé : {report.metadata?.api_provider?.toUpperCase()} • {report.metadata?.questions_processed} questions analysées
        </Text>
      </Space>
    </Card>
  );

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
      {renderHeader()}
      {renderSections()}
      {renderFooter()}
    </div>
  );
};

export default ComplianceReportRenderer;