import React, { useState, useEffect } from "react";
import {
  Modal,
  Form,
  Input,
  Select,
  Card,
  Divider,
  Typography,
  Space,
  Alert,
  Spin,
} from "antd";
import { useDatasetStore } from "../../store/datasetStore";
import { useFlexDiagramStore } from "../../store/flexDiagramStore";
import { getUniqueApplicationNames } from "../../utils/datasetHelpers";
import AppCategoriesService from "../../services/appCategoriesService";

const { TextArea } = Input;
const { Title, Text } = Typography;
const { Option } = Select;

// Remove color palette - now using simple ID-based colors

function AddApplicationModal({ isOpen, onClose, onSubmit }) {
  const [form] = Form.useForm();
  const [allApplicationNames, setAllApplicationNames] = useState([]);
  const [selectedApp, setSelectedApp] = useState(null);
  const [isCustomApp, setIsCustomApp] = useState(false);
  const [categories, setCategories] = useState({});
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [categoriesError, setCategoriesError] = useState(null);

  // Get applications from dataset store and diagram store
  const { applications: datasetApps } = useDatasetStore();
  const { diagram } = useFlexDiagramStore();
  
  // No more color calculation needed


  // Load all application names when component mounts
  useEffect(() => {
    if (datasetApps && datasetApps.length > 0) {
      const uniqueNames = getUniqueApplicationNames(datasetApps);
      setAllApplicationNames(uniqueNames);
    }
  }, [datasetApps]);

  // Load categories for custom applications
  useEffect(() => {
    const loadCategories = async () => {
      if (!isOpen) return; // Only load when modal is open
      
      setLoadingCategories(true);
      setCategoriesError(null);
      
      try {
        const categoriesData = await AppCategoriesService.fetchCategories();
        
        // Ensure all required categories are available with fallbacks
        const enrichedCategories = {
          technologie: categoriesData.technologie || ['PHP', 'Java', 'JavaScript', 'Python', 'C++', '.NET', 'Ruby', 'Go', 'Web'],
          protocoles_supportes: categoriesData.protocoles_supportes || ['HTTP', 'HTTPS', 'SOAP', 'REST', 'LDAP', 'FTP', 'SSH', 'TCP', 'WebDAV'],
          formats_donnees_supportes: categoriesData.formats_donnees_supportes || ['JSON', 'XML', 'HTML', 'CSV', 'SQL', 'LDIF', 'PDF', 'Binary'],
          environnement: categoriesData.environnement || ['Production', 'Test', 'Développement', 'Staging', 'Cloud', 'On-premise'],
          type_application: categoriesData.type_application || ['Application', 'Web Server', 'Database', 'Service', 'API', 'Tool'],
          base_donnees: categoriesData.base_donnees || ['MySQL', 'PostgreSQL', 'Oracle', 'SQL Server', 'MongoDB', 'SQLite', 'Redis', 'None'],
          architecture: categoriesData.architecture || ['Web', 'Client-serveur', 'Modulaire', 'Microservices', 'Monolithique', 'SOA'],
          secteur_utilisation: categoriesData.secteur_utilisation || ['Général', 'Education', 'Finance', 'Santé', 'Administration', 'Commerce'],
        };
        
        setCategories(enrichedCategories);
      } catch (error) {
        setCategoriesError(error.message);
        console.error('Failed to load categories:', error);
        
        // Use fallback categories if backend fails
        setCategories({
          technologie: ['PHP', 'Java', 'JavaScript', 'Python', 'C++', '.NET', 'Ruby', 'Go', 'Web'],
          protocoles_supportes: ['HTTP', 'HTTPS', 'SOAP', 'REST', 'LDAP', 'FTP', 'SSH', 'TCP', 'WebDAV'],
          formats_donnees_supportes: ['JSON', 'XML', 'HTML', 'CSV', 'SQL', 'LDIF', 'PDF', 'Binary'],
          environnement: ['Production', 'Test', 'Développement', 'Staging', 'Cloud', 'On-premise'],
          type_application: ['Application', 'Web Server', 'Database', 'Service', 'API', 'Tool'],
          base_donnees: ['MySQL', 'PostgreSQL', 'Oracle', 'SQL Server', 'MongoDB', 'SQLite', 'Redis', 'None'],
          architecture: ['Web', 'Client-serveur', 'Modulaire', 'Microservices', 'Monolithique', 'SOA'],
          secteur_utilisation: ['Général', 'Education', 'Finance', 'Santé', 'Administration', 'Commerce'],
        });
      } finally {
        setLoadingCategories(false);
      }
    };

    loadCategories();
  }, [isOpen]);

  // Handle application selection
  const handleAppSelect = (value) => {
    if (value === "AUTRE") {
      // Show custom form
      setIsCustomApp(true);
      setSelectedApp(null);
      form.setFieldsValue({
        name: "",
        description: "",
        technologie: [],
        protocoles_supportes: [],
        formats_donnees_supportes: [],
        environnement: undefined,
        type_application: undefined,
        base_donnees: undefined,
        architecture: undefined,
        secteur_utilisation: undefined,
      });
    } else {
      // Find selected app from database
      const selectedAppData = datasetApps?.find(
        (app) => app.nom_application === value
      );

      if (selectedAppData) {
        setSelectedApp(selectedAppData);
        setIsCustomApp(false);

        // Auto-fill form
        form.setFieldsValue({
          name: selectedAppData.nom_application,
          description: selectedAppData.description_complete,
        });
      }
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();

      const applicationData = {
        id: `app-${Date.now()}`,
        name: isCustomApp ? values.name : values.appSelection,
        description: values.description,
        // No color assigned here - will be calculated by ID when rendering
        isCustom: isCustomApp,
        // If it's a custom app, include all the additional fields
        ...(isCustomApp && {
          fullData: {
            nom_application: values.name,
            description_complete: values.description,
            // Required categorical fields for inference
            technologie: Array.isArray(values.technologie) ? values.technologie.join(" | ") : (values.technologie || ""),
            protocoles_supportes: Array.isArray(values.protocoles_supportes) ? values.protocoles_supportes.join(" | ") : (values.protocoles_supportes || ""),
            formats_donnees_supportes: Array.isArray(values.formats_donnees_supportes) ? values.formats_donnees_supportes.join(" | ") : (values.formats_donnees_supportes || ""),
            environnement: values.environnement || "",
            type_application: values.type_application || "",
            base_donnees: values.base_donnees || "",
            architecture: values.architecture || "",
            secteur_utilisation: values.secteur_utilisation || "",
          },
        }),
        // If it's from dataset, include original data
        ...(selectedApp && { originalData: selectedApp }),
      };

      onSubmit(applicationData);

      // Reset all states
      form.resetFields();
      setSelectedApp(null);
      setIsCustomApp(false);

      onClose();
    } catch (error) {
      console.error("Validation failed:", error);
    }
  };

  // Handle modal close
  const handleClose = () => {
    // Reset all states when closing
    form.resetFields();
    setSelectedApp(null);
    setIsCustomApp(false);
    setCategoriesError(null);
    onClose();
  };

  // Prepare Select options - all app names + "Autre"
  const selectOptions = [
    ...allApplicationNames.map((name) => ({ value: name, label: name })),
    { value: "AUTRE", label: "➕ Autre (nouvelle application)" },
  ];

  // Debug logs removed

  return (
    <Modal
      title="Ajouter une Application"
      open={isOpen}
      onCancel={handleClose}
      onOk={handleSubmit}
      okText="Ajouter"
      cancelText="Annuler"
      width={900}
      destroyOnClose={true}
      centered={true}
      styles={{
        body: {
          maxHeight: "80vh",
          minHeight: "500px",
          overflowY: "auto",
          paddingRight: "6px",
        },
      }}
    >
      <Form form={form} layout="vertical">
        {/* Application Selection */}
        <Form.Item
          name="appSelection"
          label="Choisir une application"
          rules={[
            { required: true, message: "Veuillez choisir une application" },
          ]}
        >
          <Select
            placeholder="Sélectionnez une application ou 'Autre' pour créer une nouvelle"
            onChange={handleAppSelect}
            showSearch
            filterOption={(input, option) => {
              console.log("🔍 Filtering:", input, "against", option?.label);
              if (!input) return true;
              if (!option?.label) return false;

              // Always show "Autre" option
              if (option.value === "AUTRE") return true;

              const result = option.label
                .toLowerCase()
                .includes(input.toLowerCase());
              console.log("🔍 Result:", result);
              return result;
            }}
            options={selectOptions}
            style={{ width: "100%" }}
            getPopupContainer={(triggerNode) => triggerNode.parentNode}
          />
        </Form.Item>

        {/* Name field - only show for custom apps */}
        {isCustomApp && (
          <Form.Item
            name="name"
            label="Nom de l'application"
            rules={[{ required: true, message: "Le nom est requis" }]}
          >
            <Input placeholder="Entrez le nom de votre nouvelle application" />
          </Form.Item>
        )}

        {/* Description field - show for both but disabled for database apps */}
        {(selectedApp || isCustomApp) && (
          <Form.Item
            name="description"
            label="Description"
            rules={[{ required: true, message: "La description est requise" }]}
          >
            <TextArea
              rows={3}
              placeholder={
                selectedApp
                  ? "Description automatiquement chargée depuis la base de données"
                  : "Décrivez brièvement l'application et ses fonctionnalités principales"
              }
              disabled={!!selectedApp}
            />
          </Form.Item>
        )}

        {/* Custom Application Fields */}
        {isCustomApp && (
          <>
            <Divider orientation="left">
              <Title level={5}>
                Caractéristiques techniques (Application personnalisée)
              </Title>
            </Divider>

            {categoriesError && (
              <Alert
                message="Erreur de chargement"
                description={`Impossible de charger les catégories: ${categoriesError}`}
                type="error"
                showIcon
                style={{ marginBottom: 16 }}
              />
            )}

            <Spin spinning={loadingCategories}>
              <Card size="small" style={{ backgroundColor: "#fafafa" }}>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "16px",
                  }}
                >
                  {/* Multi-categorical fields */}
                  <Form.Item
                    name="technologie"
                    label="Technologies"
                    rules={[{ required: true, message: "Sélectionnez au moins une technologie" }]}
                  >
                    <Select
                      mode="multiple"
                      placeholder="Sélectionnez les technologies"
                      disabled={loadingCategories || !categories.technologie}
                      getPopupContainer={(triggerNode) => triggerNode.parentNode}
                    >
                      {categories.technologie?.map(tech => (
                        <Option key={tech} value={tech}>{tech}</Option>
                      ))}
                    </Select>
                  </Form.Item>

                  <Form.Item
                    name="protocoles_supportes"
                    label="Protocoles supportés"
                    rules={[{ required: true, message: "Sélectionnez au moins un protocole" }]}
                  >
                    <Select
                      mode="multiple"
                      placeholder="Sélectionnez les protocoles"
                      disabled={loadingCategories || !categories.protocoles_supportes}
                      getPopupContainer={(triggerNode) => triggerNode.parentNode}
                    >
                      {categories.protocoles_supportes?.map(protocol => (
                        <Option key={protocol} value={protocol}>{protocol}</Option>
                      ))}
                    </Select>
                  </Form.Item>

                  <Form.Item
                    name="formats_donnees_supportes"
                    label="Formats de données"
                    rules={[{ required: true, message: "Sélectionnez au moins un format" }]}
                  >
                    <Select
                      mode="multiple"
                      placeholder="Sélectionnez les formats"
                      disabled={loadingCategories || !categories.formats_donnees_supportes}
                      getPopupContainer={(triggerNode) => triggerNode.parentNode}
                    >
                      {categories.formats_donnees_supportes?.map(format => (
                        <Option key={format} value={format}>{format}</Option>
                      ))}
                    </Select>
                  </Form.Item>

                  <Form.Item
                    name="environnement"
                    label="Environnement"
                    rules={[{ required: true, message: "Sélectionnez un environnement" }]}
                  >
                    <Select
                      placeholder="Type d'environnement"
                      disabled={loadingCategories || !categories.environnement}
                      getPopupContainer={(triggerNode) => triggerNode.parentNode}
                    >
                      {categories.environnement?.map(env => (
                        <Option key={env} value={env}>{env}</Option>
                      ))}
                    </Select>
                  </Form.Item>

                  <Form.Item
                    name="type_application"
                    label="Type d'application"
                    rules={[{ required: true, message: "Sélectionnez un type" }]}
                  >
                    <Select
                      placeholder="Type d'application"
                      disabled={loadingCategories || !categories.type_application}
                      getPopupContainer={(triggerNode) => triggerNode.parentNode}
                    >
                      {categories.type_application?.map(type => (
                        <Option key={type} value={type}>{type}</Option>
                      ))}
                    </Select>
                  </Form.Item>

                  <Form.Item
                    name="base_donnees"
                    label="Base de données"
                    rules={[{ required: true, message: "Sélectionnez une base de données" }]}
                  >
                    <Select
                      placeholder="Type de base de données"
                      disabled={loadingCategories || !categories.base_donnees}
                      getPopupContainer={(triggerNode) => triggerNode.parentNode}
                    >
                      {categories.base_donnees?.map(db => (
                        <Option key={db} value={db}>{db}</Option>
                      ))}
                    </Select>
                  </Form.Item>

                  <Form.Item
                    name="architecture"
                    label="Architecture"
                    rules={[{ required: true, message: "Sélectionnez une architecture" }]}
                  >
                    <Select
                      placeholder="Type d'architecture"
                      disabled={loadingCategories || !categories.architecture}
                      getPopupContainer={(triggerNode) => triggerNode.parentNode}
                    >
                      {categories.architecture?.map(arch => (
                        <Option key={arch} value={arch}>{arch}</Option>
                      ))}
                    </Select>
                  </Form.Item>

                  <Form.Item
                    name="secteur_utilisation"
                    label="Secteur d'utilisation"
                    rules={[{ required: true, message: "Sélectionnez un secteur" }]}
                  >
                    <Select
                      placeholder="Secteur d'utilisation"
                      disabled={loadingCategories || !categories.secteur_utilisation}
                      getPopupContainer={(triggerNode) => triggerNode.parentNode}
                    >
                      {categories.secteur_utilisation?.map(sector => (
                        <Option key={sector} value={sector}>{sector}</Option>
                      ))}
                    </Select>
                  </Form.Item>

                </div>

                {loadingCategories && (
                  <div style={{ textAlign: 'center', padding: '20px' }}>
                    <Text type="secondary">Chargement des catégories...</Text>
                  </div>
                )}
              </Card>
            </Spin>
          </>
        )}

        {/* Info about selected app */}
        {selectedApp && (
          <Card
            size="small"
            style={{ backgroundColor: "#f6ffed", marginTop: 16 }}
          >
            <Text type="success">
              ✅ Application trouvée dans la base de données - les informations
              détaillées seront automatiquement incluses
            </Text>
          </Card>
        )}
      </Form>
    </Modal>
  );
}

export default AddApplicationModal;
