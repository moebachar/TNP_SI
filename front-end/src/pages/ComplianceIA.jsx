import React, { useState } from 'react';
import { Button, Card, Typography, Space, Alert, Spin, message } from 'antd';
import { FileSearchOutlined, ThunderboltOutlined, DeleteOutlined } from '@ant-design/icons';
import { useFlexDiagramStore } from '../store/flexDiagramStore';
import { useDatasetStore } from '../store/datasetStore';
import apiService from '../services/apiService';
import ComplianceReportRenderer from '../components/common/ComplianceReportRenderer';

const { Title, Paragraph } = Typography;

const ComplianceIA = () => {
  const [error, setError] = useState(null);

  const { diagram, links } = useFlexDiagramStore();
  const { 
    backendStatus, 
    complianceReport, 
    isGeneratingCompliance, 
    setComplianceReport, 
    clearComplianceReport,
    setGeneratingCompliance 
  } = useDatasetStore();

  // Extract applications from diagram (same logic as other analysis pages)
  const extractApplicationsFromDiagram = () => {
    if (!diagram?.structure?.blocks?.applications?.items) {
      return [];
    }
    
    return diagram.structure.blocks.applications.items.map(app => ({
      nom_application: app.nom || app.name || 'Application Inconnue',
      type_application: app.typeApplication || '',
      fonction: app.fonction || '',
      technologie: app.technologie || '',
      architecture: app.architecture || 'Web',
      base_donnees: app.baseDonnees || app.base_donnees || 'MySQL',
      environnement: app.environnement || 'Production',
      secteur_utilisation: app.secteur || '',
      target_users: app.users || '',
      license_type: app.license || '',
      protocoles_supportes: app.protocoles || '',
      formats_donnees_supportes: app.formats || '',
      integration_capabilities: app.integrations || '',
      // Additional compliance-specific fields
      donnees_personnelles: app.donneesPersonnelles || true,
      niveau_criticite: app.niveauCriticite || 'Medium',
      niveau_conformite_rgaa: app.niveauConformiteRgaa || 'NC',
      localisation_donnees: app.localisationDonnees || 'EU',
      date_derniere_revision: app.dateDerniereRevision || new Date().toISOString().split('T')[0]
    }));
  };

  // Extract links from store (same logic as other analysis pages)
  const extractAllLinks = () => {
    const allLinks = [];
    
    // Create mapping from app IDs to names
    const appIdToName = {};
    if (diagram?.structure?.blocks?.applications?.items) {
      diagram.structure.blocks.applications.items.forEach(app => {
        const appId = app.id;
        const appName = app.nom || app.name || 'Application Inconnue';
        appIdToName[appId] = appName;
      });
    }
    
    // Add manual links from store
    const manualLinks = links.map(link => ({
      source_app: link.source,
      target_app: link.target,
      pattern_integration: link.description || 'Point-to-Point',
      mode_communication: 'Synchrone',
      protocole_transport: 'HTTPS',
      format_donnees: 'JSON',
      criticite_liaison: 'Medium',
      authentification: 'LDAP',
      chiffrement: 'TLS',
      donnees_sensibles: false,
      supervision_active: true,
      weight: link.weight || 0.5
    }));
    allLinks.push(...manualLinks);
    
    // Add interconnections from diagram
    if (diagram?.interconnections && diagram.interconnections.length > 0) {
      const interconnectionLinks = diagram.interconnections
        .map(conn => {
          const sourceId = conn.from;
          const targetId = conn.to;
          const sourceName = appIdToName[sourceId];
          const targetName = appIdToName[targetId];
          
          if (sourceName && targetName) {
            return {
              source_app: sourceName,
              target_app: targetName,
              pattern_integration: 'Interconnection',
              mode_communication: 'Synchrone',
              protocole_transport: 'HTTPS',
              format_donnees: 'JSON',
              criticite_liaison: 'Medium',
              authentification: 'LDAP',
              chiffrement: 'TLS',
              donnees_sensibles: false,
              supervision_active: true,
              weight: conn.weight || 0.6
            };
          }
          return null;
        })
        .filter(link => link !== null);
      
      allLinks.push(...interconnectionLinks);
    }
    
    return allLinks;
  };

  // Generate compliance report
  const generateComplianceReport = async () => {
    try {
      setGeneratingCompliance(true);
      setError(null);

      // Check if backend is available
      if (backendStatus !== 'online') {
        throw new Error('Backend non disponible. Veuillez vérifier la connexion.');
      }

      const apps = extractApplicationsFromDiagram();
      const linksData = extractAllLinks();

      if (apps.length === 0) {
        throw new Error('Aucune application trouvée dans le diagramme. Veuillez d\'abord ajouter des applications.');
      }

      console.log('🤖 Starting compliance report generation with:', {
        apps: apps.length,
        links: linksData.length
      });

      // Call the compliance endpoint with explicit API configuration
      const response = await apiService.generateComplianceReport({
        apps,
        links: linksData,
        regulations: ['RGPD', 'PSSI', 'RGAA']
      }, {
        useApi: true,
        apiConfig: {
          provider: "openai",
          api_key: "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",
          chat_model: "gpt-4o-mini",
          embedding_model: "text-embedding-3-small"
        }
      });

      if (response.status === 'success') {
        setComplianceReport(response);
        message.success('Rapport de conformité généré avec succès !');
        console.log('✅ Compliance report received:', response);
      } else {
        throw new Error(response.message || 'Erreur dans la réponse du rapport de conformité');
      }

    } catch (error) {
      console.error('❌ Compliance report error:', error);
      setError(error.message);
      message.error(`Erreur de génération du rapport: ${error.message}`);
    } finally {
      setGeneratingCompliance(false);
    }
  };

  // Check if we have applications in diagram
  const currentApps = extractApplicationsFromDiagram();
  const hasApplications = currentApps.length > 0;

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom: '24px' }}>
        <Title level={2} style={{ margin: 0, color: '#89e89c' }}>
          <FileSearchOutlined style={{ marginRight: '8px' }} />
          Rapport de Conformité par IA
        </Title>
        <Paragraph style={{ margin: '8px 0 0 0', fontSize: '16px' }}>
          Générez un rapport détaillé de conformité réglementaire (RGPD, PSSI, RGAA) en utilisant l'intelligence artificielle.
        </Paragraph>
      </div>

      {/* System Status */}
      {backendStatus !== 'online' && (
        <Alert
          message="Backend non disponible"
          description="Le service d'analyse de conformité IA n'est pas accessible. Veuillez vérifier que le serveur backend est démarré."
          type="warning"
          closable
          style={{ marginBottom: '16px' }}
        />
      )}

      {/* Generate Report Control */}
      <Card 
        title="Génération du Rapport de Conformité" 
        style={{ marginBottom: '24px' }}
      >
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <div>
            <Paragraph>
              Ce rapport analysera votre système d'information selon les réglementations françaises :
            </Paragraph>
            <ul>
              <li><strong>RGPD</strong> : Protection des données personnelles</li>
              <li><strong>PSSI</strong> : Politique de sécurité des systèmes d'information</li>
              <li><strong>RGAA</strong> : Référentiel général d'amélioration de l'accessibilité</li>
            </ul>
          </div>

          <div style={{ textAlign: 'center' }}>
            <Space size="large">
              <Button
                type="primary"
                size="large"
                icon={<ThunderboltOutlined />}
                onClick={generateComplianceReport}
                loading={isGeneratingCompliance}
                disabled={!hasApplications || backendStatus !== 'online' || isGeneratingCompliance}
                style={{
                  height: '48px',
                  fontSize: '16px',
                  fontWeight: 'bold',
                  minWidth: '200px'
                }}
              >
                {isGeneratingCompliance ? 'Génération en cours...' : 'Lancer le Rapport IA'}
              </Button>
              
              {complianceReport && !isGeneratingCompliance && (
                <Button
                  danger
                  size="large"
                  icon={<DeleteOutlined />}
                  onClick={() => {
                    clearComplianceReport();
                    message.success('Rapport effacé');
                  }}
                  style={{
                    height: '48px',
                    fontSize: '16px',
                    fontWeight: 'bold'
                  }}
                >
                  Effacer le Rapport
                </Button>
              )}
            </Space>
          </div>

          {!hasApplications && (
            <Alert
              message="Aucune application détectée"
              description="Veuillez d'abord ajouter des applications dans votre diagramme avant de générer le rapport de conformité."
              type="info"
            />
          )}

          {hasApplications && (
            <div style={{ fontSize: '14px', color: '#666', textAlign: 'center' }}>
              Système détecté : {currentApps.length} application{currentApps.length > 1 ? 's' : ''} et {extractAllLinks().length} lien{extractAllLinks().length > 1 ? 's' : ''}
            </div>
          )}
        </Space>
      </Card>

      {/* Loading State */}
      {isGeneratingCompliance && (
        <Card>
          <div style={{ textAlign: 'center', padding: '40px 0' }}>
            <Spin size="large" />
            <div style={{ marginTop: '16px' }}>
              <Title level={4}>Génération du rapport de conformité en cours...</Title>
              <Paragraph type="secondary">
                L'IA analyse votre système d'information selon les réglementations RGPD, PSSI et RGAA.
                <br />
                Cette opération peut prendre plusieurs minutes.
              </Paragraph>
            </div>
          </div>
        </Card>
      )}

      {/* Error State */}
      {error && !isGeneratingCompliance && (
        <Alert
          message="Erreur de Génération du Rapport"
          description={error}
          type="error"
          closable
          onClose={() => setError(null)}
          style={{ marginBottom: '16px' }}
        />
      )}

      {/* Results - Rendered Compliance Report */}
      {complianceReport && !isGeneratingCompliance && (
        <div style={{ marginTop: '24px' }}>
          <ComplianceReportRenderer reportData={complianceReport} />
        </div>
      )}
    </div>
  );
};

export default ComplianceIA;