/**
 * Settings Component - Global configuration management
 * Manages all API and application configurations through a centralized settings panel
 */

import React, { useState, useEffect } from 'react';
import {
  Drawer,
  Tabs,
  Form,
  Input,
  InputNumber,
  Select,
  Switch,
  Button,
  Card,
  Divider,
  Space,
  message,
  Collapse,
  Row,
  Col,
  Typography,
  Alert,
  Tag
} from 'antd';
import {
  SettingOutlined,
  SaveOutlined,
  ReloadOutlined,
  InfoCircleOutlined,
  ExclamationCircleOutlined
} from '@ant-design/icons';
import settingsService from '../../services/settingsService';

const { Title, Text, Paragraph } = Typography;
const { Option } = Select;
const { Panel } = Collapse;
const { TextArea } = Input;

// Configuration will be loaded from settingsService

const Settings = ({ visible, onClose }) => {
  const [form] = Form.useForm();
  const [config, setConfig] = useState({});
  const [activeTab, setActiveTab] = useState('server');
  const [hasChanges, setHasChanges] = useState(false);
  const [loading, setLoading] = useState(false);
  const [validationResult, setValidationResult] = useState({ isValid: true, errors: [], warnings: [] });

  // Load configuration on mount and when drawer opens
  useEffect(() => {
    if (visible) {
      loadConfiguration();
    }
  }, [visible]);

  // Save configuration whenever it changes
  useEffect(() => {
    if (hasChanges && Object.keys(config).length > 0) {
      const timer = setTimeout(() => {
        saveConfiguration();
      }, 500); // Auto-save after 500ms of inactivity
      return () => clearTimeout(timer);
    }
  }, [config, hasChanges]);

  const loadConfiguration = () => {
    try {
      const loadedConfig = settingsService.getConfig();
      setConfig(loadedConfig);
      form.setFieldsValue(flattenConfig(loadedConfig));
      
      // Validate configuration
      const validation = settingsService.validateConfig();
      setValidationResult(validation);
      
      message.success('Configuration chargée avec succès');
    } catch (error) {
      message.error('Erreur lors du chargement de la configuration');
      console.error('Config load error:', error);
    }
  };

  const saveConfiguration = () => {
    try {
      const success = settingsService.saveConfig(config);
      if (success) {
        setHasChanges(false);
        
        // Re-validate after save
        const validation = settingsService.validateConfig();
        setValidationResult(validation);
        
        if (!loading) {
          message.success('Configuration sauvegardée automatiquement');
        }
      } else {
        message.error('Erreur lors de la sauvegarde');
      }
    } catch (error) {
      message.error('Erreur lors de la sauvegarde de la configuration');
      console.error('Config save error:', error);
    }
  };

  const flattenConfig = (obj, prefix = '') => {
    let result = {};
    
    Object.keys(obj).forEach(key => {
      const value = obj[key];
      const newKey = prefix ? `${prefix}.${key}` : key;
      
      if (typeof value === 'object' && !Array.isArray(value) && value !== null) {
        result = { ...result, ...flattenConfig(value, newKey) };
      } else {
        result[newKey] = value;
      }
    });
    
    return result;
  };

  const unflattenConfig = (flatObj) => {
    const result = {};
    
    Object.keys(flatObj).forEach(key => {
      const keys = key.split('.');
      let current = result;
      
      keys.forEach((k, index) => {
        if (index === keys.length - 1) {
          current[k] = flatObj[key];
        } else {
          current[k] = current[k] || {};
          current = current[k];
        }
      });
    });
    
    return result;
  };

  const handleFormChange = (changedFields, allFields) => {
    const flatValues = {};
    allFields.forEach(field => {
      const fieldName = Array.isArray(field.name) ? field.name.join('.') : field.name;
      flatValues[fieldName] = field.value;
    });
    
    const newConfig = unflattenConfig(flatValues);
    setConfig(newConfig);
    setHasChanges(true);
  };

  const handleSaveNow = () => {
    setLoading(true);
    setTimeout(() => {
      saveConfiguration();
      setLoading(false);
      message.success('Configuration sauvegardée manuellement');
    }, 100);
  };

  const handleResetToDefaults = () => {
    try {
      const defaultConfig = settingsService.resetToDefaults();
      setConfig(defaultConfig);
      form.setFieldsValue(flattenConfig(defaultConfig));
      setHasChanges(false); // Already saved by resetToDefaults
      
      // Re-validate
      const validation = settingsService.validateConfig();
      setValidationResult(validation);
      
      message.info('Configuration réinitialisée aux valeurs par défaut');
    } catch (error) {
      message.error('Erreur lors de la réinitialisation');
      console.error('Reset error:', error);
    }
  };

  const handleExportConfig = () => {
    try {
      const dataStr = settingsService.exportConfig();
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'tnp_si_settings.json';
      link.click();
      message.success('Configuration exportée');
    } catch (error) {
      message.error('Erreur lors de l\'exportation');
      console.error('Export error:', error);
    }
  };

  const handleImportConfig = (event) => {
    const file = event.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const success = settingsService.importConfig(e.target.result);
          if (success) {
            const newConfig = settingsService.getConfig();
            setConfig(newConfig);
            form.setFieldsValue(flattenConfig(newConfig));
            setHasChanges(false); // Already saved by importConfig
            
            // Re-validate
            const validation = settingsService.validateConfig();
            setValidationResult(validation);
            
            message.success('Configuration importée avec succès');
          } else {
            message.error('Erreur lors de l\'importation de la configuration');
          }
        } catch (error) {
          message.error('Erreur lors de l\'importation de la configuration');
          console.error('Import error:', error);
        }
      };
      reader.readAsText(file);
    }
  };

  const tabItems = [
    {
      key: 'server',
      label: 'Serveur',
      icon: <SettingOutlined />,
      children: (
        <Card title="Configuration du Serveur" size="small">
          <Form.Item name="server.logging_level" label="Niveau de log">
            <Select>
              <Option value="DEBUG">DEBUG</Option>
              <Option value="INFO">INFO</Option>
              <Option value="WARNING">WARNING</Option>
              <Option value="ERROR">ERROR</Option>
            </Select>
          </Form.Item>

          <Divider>Chemins des datasets</Divider>
          <Form.Item name="server.dataset_paths.apps_path" label="Applications (principal)">
            <Input />
          </Form.Item>
          <Form.Item name="server.dataset_paths.links_path" label="Liens (principal)">
            <Input />
          </Form.Item>
          <Form.Item name="server.dataset_paths.apps_fallback" label="Applications (fallback)">
            <Input />
          </Form.Item>
          <Form.Item name="server.dataset_paths.links_fallback" label="Liens (fallback)">
            <Input />
          </Form.Item>

          <Divider>CORS</Divider>
          <Alert 
            message="Origins CORS" 
            description="Les origines autorisées sont configurées pour http://localhost:3000 par défaut" 
            type="info" 
            showIcon 
          />
        </Card>
      )
    },
    {
      key: 'prediction',
      label: 'Prédiction',
      children: (
        <Card title="Configuration de Prédiction d'Applications" size="small">
          <Form.Item name="prediction.default_top_k" label="Top K par défaut" tooltip="Nombre d'applications recommandées par défaut">
            <InputNumber min={1} max={50} />
          </Form.Item>
          <Form.Item name="prediction.max_top_k" label="Top K maximum" tooltip="Limite maximale d'applications recommandées">
            <InputNumber min={1} max={100} />
          </Form.Item>

          <Divider>Modèle GCN</Divider>
          <Form.Item name="prediction.gcn_model.model_path" label="Chemin du modèle">
            <Input />
          </Form.Item>
          <Form.Item name="prediction.gcn_model.device" label="Device" tooltip="auto, cuda, ou cpu">
            <Select>
              <Option value="auto">Auto</Option>
              <Option value="cuda">CUDA (GPU)</Option>
              <Option value="cpu">CPU</Option>
            </Select>
          </Form.Item>
          <Form.Item name="prediction.gcn_model.hidden_dim" label="Dimension cachée">
            <InputNumber min={64} max={1024} step={32} />
          </Form.Item>
          
          <Alert 
            message="Colonnes d'encodage" 
            description="Les colonnes utilisées pour l'encodage des features sont fixes: technologie, protocoles_supportes, formats_donnees_supportes, environnement, type_application" 
            type="info" 
            showIcon 
          />
        </Card>
      )
    },
    {
      key: 'anomaly',
      label: 'Anomalies',
      children: (
        <Card title="Configuration de Détection d'Anomalies" size="small">
          <Form.Item name="anomaly.training_samples_path" label="Chemin des échantillons d'entraînement">
            <Input />
          </Form.Item>
          <Form.Item name="anomaly.training_samples_limit" label="Limite d'échantillons" tooltip="Nombre maximum d'échantillons pour l'entraînement">
            <InputNumber min={10} max={1000} />
          </Form.Item>
          <Form.Item name="anomaly.isolation_forest_contamination" label="Contamination Isolation Forest" tooltip="Proportion d'anomalies attendues">
            <InputNumber min={0.01} max={0.5} step={0.01} />
          </Form.Item>
          <Form.Item name="anomaly.removal_impact_threshold" label="Seuil d'impact de suppression" tooltip="Seuil pour recommander la suppression d'une application">
            <InputNumber min={0.0} max={1.0} step={0.01} />
          </Form.Item>
        </Card>
      )
    },
    {
      key: 'linkprediction',
      label: 'Liens',
      children: (
        <Card title="Configuration de Prédiction de Liens" size="small">
          <Form.Item name="linkPrediction.default_max_predictions" label="Prédictions max par défaut">
            <InputNumber min={1} max={50} />
          </Form.Item>
          <Form.Item name="linkPrediction.max_predictions_limit" label="Limite maximale de prédictions">
            <InputNumber min={1} max={100} />
          </Form.Item>
          <Form.Item name="linkPrediction.default_min_similarity" label="Similarité minimale par défaut">
            <InputNumber min={0.0} max={1.0} step={0.01} />
          </Form.Item>
          <Form.Item name="linkPrediction.default_optimization_mode" label="Mode d'optimisation par défaut">
            <Select>
              <Option value="quality">Qualité (moins de liens, plus précis)</Option>
              <Option value="quantity">Quantité (plus de liens)</Option>
              <Option value="balanced">Équilibré</Option>
            </Select>
          </Form.Item>

          <Divider>Node2Vec</Divider>
          <Form.Item name="linkPrediction.node2vec.embedding_dim" label="Dimension des embeddings">
            <InputNumber min={32} max={256} step={32} />
          </Form.Item>
          <Form.Item name="linkPrediction.node2vec.walk_length" label="Longueur des marches">
            <InputNumber min={10} max={100} />
          </Form.Item>
          <Form.Item name="linkPrediction.node2vec.num_walks" label="Nombre de marches">
            <InputNumber min={50} max={1000} step={50} />
          </Form.Item>

          <Divider>Seuils d'optimisation</Divider>
          <Row gutter={16}>
            <Col span={12}>
              <Text strong>Mode Qualité:</Text>
              <Form.Item name="linkPrediction.optimization_thresholds.quality.min_similarity" label="Similarité min">
                <InputNumber min={0.0} max={1.0} step={0.1} />
              </Form.Item>
              <Form.Item name="linkPrediction.optimization_thresholds.quality.max_predictions" label="Prédictions max">
                <InputNumber min={1} max={20} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Text strong>Mode Quantité:</Text>
              <Form.Item name="linkPrediction.optimization_thresholds.quantity.similarity_reduction" label="Réduction similarité">
                <InputNumber min={0.0} max={0.2} step={0.01} />
              </Form.Item>
              <Form.Item name="linkPrediction.optimization_thresholds.quantity.predictions_increase" label="Augmentation prédictions">
                <InputNumber min={1} max={20} />
              </Form.Item>
              <Form.Item name="linkPrediction.optimization_thresholds.quantity.max_predictions" label="Limite max">
                <InputNumber min={5} max={50} />
              </Form.Item>
            </Col>
          </Row>
        </Card>
      )
    },
    {
      key: 'compliance',
      label: 'Conformité',
      children: (
        <Space direction="vertical" style={{ width: '100%' }}>
          <Card title="Configuration de Conformité Réglementaire" size="small">
            <Form.Item name="compliance.default_regulations" label="Réglementations par défaut">
              <Select mode="multiple" placeholder="Sélectionnez les réglementations">
                <Option value="RGPD">RGPD</Option>
                <Option value="PSSI">PSSI</Option>
                <Option value="RGAA">RGAA</Option>
              </Select>
            </Form.Item>
            <Form.Item name="compliance.use_api_default" label="Utiliser l'API par défaut" valuePropName="checked">
              <Switch />
            </Form.Item>
          </Card>

          <Card title="Configuration des Modèles Locaux" size="small">
            <Form.Item name="compliance.local_model_config.docs_dir" label="Répertoire des documents">
              <Input />
            </Form.Item>
            <Form.Item name="compliance.local_model_config.db_path" label="Chemin de la base vectorielle">
              <Input />
            </Form.Item>
            <Form.Item name="compliance.local_model_config.embedding_model" label="Modèle d'embeddings">
              <Input />
            </Form.Item>
            <Form.Item name="compliance.local_model_config.chat_model" label="Modèle de chat">
              <Input />
            </Form.Item>
          </Card>

          <Card title="Configuration de l'API" size="small">
            <Form.Item name="compliance.api_config.provider" label="Fournisseur API">
              <Select>
                <Option value="openai">OpenAI</Option>
                <Option value="anthropic">Anthropic</Option>
              </Select>
            </Form.Item>
            <Form.Item name="compliance.api_config.api_key" label="Clé API">
              <Input.Password placeholder="Entrez votre clé API" />
            </Form.Item>
            <Form.Item name="compliance.api_config.openai_api_key" label="Clé OpenAI (pour embeddings)">
              <Input.Password placeholder="Requis si provider = anthropic" />
            </Form.Item>
            <Form.Item name="compliance.api_config.base_url" label="URL de base (optionnelle)">
              <Input placeholder="https://api.openai.com/v1" />
            </Form.Item>
            
            <Alert 
              message="Modèles disponibles" 
              description={
                <div>
                  <p><strong>OpenAI:</strong> gpt-3.5-turbo, gpt-4, gpt-4-turbo, gpt-4o-mini</p>
                  <p><strong>Anthropic:</strong> claude-3-haiku, claude-3-sonnet, claude-3-opus</p>
                  <p><strong>Embeddings:</strong> text-embedding-3-small, text-embedding-3-large</p>
                </div>
              } 
              type="info" 
              showIcon 
            />
          </Card>
        </Space>
      )
    },
    {
      key: 'interoperability',
      label: 'Interopérabilité',
      children: (
        <Space direction="vertical" style={{ width: '100%' }}>
          <Card title="Poids des Dimensions Techniques" size="small">
            <Row gutter={16}>
              <Col span={8}>
                <Form.Item name="interoperability.weights.alpha1" label="α1 - Standardisation des données">
                  <InputNumber min={0.0} max={1.0} step={0.01} />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="interoperability.weights.alpha2" label="α2 - Standardisation de l'architecture">
                  <InputNumber min={0.0} max={1.0} step={0.01} />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="interoperability.weights.alpha3" label="α3 - Homogénéité technologique">
                  <InputNumber min={0.0} max={1.0} step={0.01} />
                </Form.Item>
              </Col>
            </Row>
          </Card>

          <Card title="Poids des Dimensions Organisationnelles" size="small">
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item name="interoperability.weights.beta1" label="β1 - Alignement du domaine">
                  <InputNumber min={0.0} max={1.0} step={0.01} />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="interoperability.weights.beta2" label="β2 - Cohérence fonctionnelle">
                  <InputNumber min={0.0} max={1.0} step={0.01} />
                </Form.Item>
              </Col>
            </Row>
          </Card>

          <Card title="Poids des Dimensions Sémantiques" size="small">
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item name="interoperability.weights.gamma1" label="γ1 - Cohérence du modèle de données">
                  <InputNumber min={0.0} max={1.0} step={0.01} />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="interoperability.weights.gamma2" label="γ2 - Standardisation de la nomenclature">
                  <InputNumber min={0.0} max={1.0} step={0.01} />
                </Form.Item>
              </Col>
            </Row>
          </Card>

          <Card title="Poids des Dimensions Légales/Conformité" size="small">
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item name="interoperability.weights.delta1" label="δ1 - Compatibilité des licences">
                  <InputNumber min={0.0} max={1.0} step={0.01} />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="interoperability.weights.delta2" label="δ2 - Conformité sécuritaire">
                  <InputNumber min={0.0} max={1.0} step={0.01} />
                </Form.Item>
              </Col>
            </Row>
          </Card>

          <Card title="Poids des Dimensions Finales" size="small">
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item name="interoperability.weights.w1" label="w1 - Technique">
                  <InputNumber min={0.0} max={1.0} step={0.01} />
                </Form.Item>
                <Form.Item name="interoperability.weights.w2" label="w2 - Organisationnel">
                  <InputNumber min={0.0} max={1.0} step={0.01} />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="interoperability.weights.w3" label="w3 - Sémantique">
                  <InputNumber min={0.0} max={1.0} step={0.01} />
                </Form.Item>
                <Form.Item name="interoperability.weights.w4" label="w4 - Légal/Conformité">
                  <InputNumber min={0.0} max={1.0} step={0.01} />
                </Form.Item>
              </Col>
            </Row>
            <Alert 
              message="Note importante" 
              description="La somme w1 + w2 + w3 + w4 doit égaler 1.0 pour des résultats cohérents" 
              type="warning" 
              showIcon 
            />
          </Card>

          <Card title="Scores par Défaut" size="small">
            <Row gutter={16}>
              <Col span={8}>
                <Form.Item name="interoperability.default_scores.governance_score" label="Score de gouvernance">
                  <InputNumber min={0.0} max={5.0} step={0.1} />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="interoperability.default_scores.semantic_score" label="Score sémantique">
                  <InputNumber min={0.0} max={5.0} step={0.1} />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="interoperability.default_scores.legal_score" label="Score légal">
                  <InputNumber min={0.0} max={5.0} step={0.1} />
                </Form.Item>
              </Col>
            </Row>
          </Card>
        </Space>
      )
    },
    {
      key: 'errors',
      label: 'Erreurs',
      children: (
        <Card title="Configuration de Gestion d'Erreurs" size="small">
          <Form.Item name="errorHandling.timeout_ms" label="Timeout (ms)" tooltip="Timeout par défaut pour les requêtes API">
            <InputNumber min={30000} max={600000} step={30000} />
          </Form.Item>
          <Form.Item name="errorHandling.retry_attempts" label="Tentatives de retry">
            <InputNumber min={1} max={10} />
          </Form.Item>
          <Form.Item name="errorHandling.retry_delay_ms" label="Délai entre tentatives (ms)">
            <InputNumber min={100} max={10000} step={100} />
          </Form.Item>

          <Alert 
            message="Codes d'erreur HTTP" 
            description={
              <div>
                <p><strong>200:</strong> Succès</p>
                <p><strong>400:</strong> Requête invalide</p>
                <p><strong>404:</strong> Endpoint introuvable</p>
                <p><strong>500:</strong> Erreur serveur interne</p>
                <p><strong>503:</strong> Service indisponible</p>
              </div>
            } 
            type="info" 
            showIcon 
          />
        </Card>
      )
    }
  ];

  return (
    <Drawer
      title={
        <Space>
          <SettingOutlined />
          <span>Paramètres de Configuration</span>
          {hasChanges && <Tag color="orange">Modifications non sauvegardées</Tag>}
        </Space>
      }
      width={800}
      open={visible}
      onClose={onClose}
      footer={
        <Space style={{ float: 'right' }}>
          <Button onClick={handleResetToDefaults} icon={<ReloadOutlined />}>
            Réinitialiser
          </Button>
          <input
            type="file"
            accept=".json"
            style={{ display: 'none' }}
            id="import-config"
            onChange={handleImportConfig}
          />
          <Button onClick={() => document.getElementById('import-config').click()}>
            Importer
          </Button>
          <Button onClick={handleExportConfig}>
            Exporter
          </Button>
          <Button 
            type="primary" 
            icon={<SaveOutlined />}
            onClick={handleSaveNow}
            loading={loading}
          >
            Sauvegarder maintenant
          </Button>
        </Space>
      }
    >
      <Form
        form={form}
        layout="vertical"
        onFieldsChange={handleFormChange}
        scrollToFirstError
      >
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={tabItems}
          style={{ height: 'calc(100vh - 120px)', overflow: 'auto' }}
        />
      </Form>
      
      {/* Validation Results */}
      {!validationResult.isValid && (
        <Alert
          message="Erreurs de Configuration"
          description={
            <ul style={{ margin: 0, paddingLeft: 16 }}>
              {validationResult.errors.map((error, idx) => (
                <li key={idx}>{error}</li>
              ))}
            </ul>
          }
          type="error"
          showIcon
          style={{ marginTop: 16 }}
        />
      )}

      {validationResult.warnings.length > 0 && (
        <Alert
          message="Avertissements de Configuration"
          description={
            <ul style={{ margin: 0, paddingLeft: 16 }}>
              {validationResult.warnings.map((warning, idx) => (
                <li key={idx}>{warning}</li>
              ))}
            </ul>
          }
          type="warning"
          showIcon
          style={{ marginTop: 16 }}
        />
      )}

      {hasChanges && (
        <Alert
          message="Modifications détectées"
          description="Les modifications sont automatiquement sauvegardées. Vous pouvez également sauvegarder manuellement."
          type="info"
          showIcon
          style={{ marginTop: 16 }}
        />
      )}
    </Drawer>
  );
};

export default Settings;