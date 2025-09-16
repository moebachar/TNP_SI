import React, { createContext, useContext, useState, useEffect } from "react";
import { Modal, Form, Input, Select, List, AutoComplete } from "antd";
import { useDiagramStore } from "../store/diagramStore";
import { useDatasetStore } from "../store/datasetStore";
import { getUniqueFonctionValues, filterSuggestions } from "../utils/datasetHelpers";
import ModalRoot from "../components/common/ModalRoot";
import LoadProjectModal from "../components/modals/LoadProjectModal";

const ModalContext = createContext();

export const useModals = () => {
  const context = useContext(ModalContext);
  if (!context) {
    throw new Error("useModals must be used within a ModalProvider");
  }
  return context;
};

export const ModalProvider = ({ children }) => {
  const [functionModalState, setFunctionModalState] = useState({
    isOpen: false,
    subBlockId: null,
    parentBlockId: null,
    subBlockTitle: "",
  });

  const [editFunctionModalState, setEditFunctionModalState] = useState({
    isOpen: false,
    subBlockId: null,
    parentBlockId: null,
    functionData: null,
  });

  const [appModalState, setAppModalState] = useState({
    isOpen: false,
    subBlockId: null,
    parentBlockId: null,
  });

  const [loadProjectModalState, setLoadProjectModalState] = useState({
    isOpen: false,
    onProjectLoaded: null,
  });

  const [form] = Form.useForm();
  const [editForm] = Form.useForm();

  const {
    addFunctionToSubBlock,
    updateFunction,
    applications,
    addAppToSubBlock,
  } = useDiagramStore();
  
  const { applications: datasetApplications } = useDatasetStore();
  
  // State for function suggestions
  const [functionSuggestions, setFunctionSuggestions] = useState([]);
  const [allFonctionValues, setAllFonctionValues] = useState([]);
  
  // Load fonction values for autocomplete
  useEffect(() => {
    if (datasetApplications && datasetApplications.length > 0) {
      console.log('🔍 ModalContext loading fonction values from dataset:', datasetApplications.length);
      const uniqueValues = getUniqueFonctionValues(datasetApplications);
      console.log('🔍 Found unique fonction values:', uniqueValues.length, uniqueValues.slice(0, 10));
      setAllFonctionValues(uniqueValues);
      setFunctionSuggestions(uniqueValues.slice(0, 10)); // Initial suggestions
    }
  }, [datasetApplications]);
  
  // Handle search for function suggestions
  const handleFunctionSearch = (value) => {
    console.log('🔍 ModalContext handleFunctionSearch called with:', value);
    if (allFonctionValues.length > 0) {
      const filtered = filterSuggestions(allFonctionValues, value);
      console.log('🔍 Filtered suggestions:', filtered.length, filtered.slice(0, 5));
      setFunctionSuggestions(filtered);
    }
  };

  // Ouvrir modal d'ajout de fonction
  const openFunctionModal = (parentBlockId, subBlockId, subBlockTitle) => {
    setFunctionModalState({
      isOpen: true,
      subBlockId,
      parentBlockId,
      subBlockTitle,
    });
  };

  // Ouvrir modal d'édition de fonction
  const openEditFunctionModal = (parentBlockId, subBlockId, functionData) => {
    setEditFunctionModalState({
      isOpen: true,
      subBlockId,
      parentBlockId,
      functionData,
    });
    editForm.setFieldsValue({
      title: functionData.title,
      associatedApps: functionData.associatedApps,
    });
  };

  // Ouvrir modal d'ajout d'app
  const openAppModal = (parentBlockId, subBlockId) => {
    setAppModalState({
      isOpen: true,
      subBlockId,
      parentBlockId,
    });
  };

  // Ouvrir modal de chargement de projet
  const openLoadProjectModal = (onProjectLoaded = null) => {
    setLoadProjectModalState({
      isOpen: true,
      onProjectLoaded,
    });
  };

  // Fermer toutes les modales
  const closeAllModals = () => {
    setFunctionModalState({
      isOpen: false,
      subBlockId: null,
      parentBlockId: null,
      subBlockTitle: "",
    });
    setEditFunctionModalState({
      isOpen: false,
      subBlockId: null,
      parentBlockId: null,
      functionData: null,
    });
    setAppModalState({ isOpen: false, subBlockId: null, parentBlockId: null });
    setLoadProjectModalState({ isOpen: false, onProjectLoaded: null });
    form.resetFields();
    editForm.resetFields();
  };

  // Gérer l'ajout de fonction
  const handleAddFunction = async () => {
    try {
      const values = await form.validateFields();
      addFunctionToSubBlock(
        functionModalState.parentBlockId,
        functionModalState.subBlockId,
        values
      );
      closeAllModals();
    } catch (error) {
      console.error("Validation failed:", error);
    }
  };

  // Gérer l'édition de fonction
  const handleEditFunction = async () => {
    try {
      const values = await editForm.validateFields();
      updateFunction(
        editFunctionModalState.parentBlockId,
        editFunctionModalState.subBlockId,
        editFunctionModalState.functionData.id,
        values
      );
      closeAllModals();
    } catch (error) {
      console.error("Validation failed:", error);
    }
  };

  // Gérer l'ajout d'app
  const handleAddApp = (appId) => {
    addAppToSubBlock(
      appModalState.parentBlockId,
      appModalState.subBlockId,
      appId
    );
    closeAllModals();
  };

  const contextValue = {
    openFunctionModal,
    openEditFunctionModal,
    openAppModal,
    openLoadProjectModal,
    closeAllModals,
  };

  return (
    <ModalContext.Provider value={contextValue}>
      {children}

      {/* MODALES GLOBALES - RENDUES DANS LE MODAL ROOT */}
      <ModalRoot>
        {/* Modal pour ajouter une fonction */}
        <Modal
          title={`Ajouter une Fonction - ${functionModalState.subBlockTitle}`}
          open={functionModalState.isOpen}
          onCancel={closeAllModals}
          onOk={handleAddFunction}
          okText="Ajouter"
          cancelText="Annuler"
          destroyOnHidden={true}
          centered={true}
          width={600}
          zIndex={10000}
          maskClosable={true}
          keyboard={true}
          getContainer={() => document.body}
          style={{
            position: "fixed",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
          }}
        >
          <Form form={form} layout="vertical">
            <Form.Item
              name="title"
              label="Nom de la fonction (avec suggestions)"
              rules={[{ required: true, message: "Le nom est requis" }]}
            >
              <AutoComplete
                options={functionSuggestions.map(value => ({ value, label: value }))}
                onSearch={handleFunctionSearch}
                placeholder="Tapez pour voir les suggestions de fonctions... (Ex: Admissions, Finances)"
                filterOption={false}
                notFoundContent={
                  allFonctionValues.length === 0 
                    ? "Dataset pas encore chargé..." 
                    : "Aucune suggestion trouvée"
                }
                style={{ width: '100%' }}
                autoFocus
              />
            </Form.Item>
            <Form.Item name="associatedApps" label="Applications associées">
              <Select
                mode="multiple"
                placeholder="Sélectionner les applications"
                options={applications.map((app) => ({
                  value: app.id,
                  label: (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      <div
                        style={{
                          width: 12,
                          height: 12,
                          backgroundColor: app.color,
                          borderRadius: "2px",
                        }}
                      />
                      {app.name}
                    </div>
                  ),
                }))}
              />
            </Form.Item>
          </Form>
        </Modal>

        {/* Modal pour éditer une fonction */}
        <Modal
          title={`Modifier la Fonction - ${editFunctionModalState.functionData?.title}`}
          open={editFunctionModalState.isOpen}
          onCancel={closeAllModals}
          onOk={handleEditFunction}
          okText="Modifier"
          cancelText="Annuler"
          destroyOnHidden={true}
          centered={true}
          width={600}
          zIndex={10000}
          maskClosable={true}
          keyboard={true}
          getContainer={() => document.body}
          style={{
            position: "fixed",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
          }}
        >
          <Form form={editForm} layout="vertical">
            <Form.Item
              name="title"
              label="Nom de la fonction"
              rules={[{ required: true, message: "Le nom est requis" }]}
            >
              <Input placeholder="Ex: Admissions" />
            </Form.Item>
            <Form.Item name="associatedApps" label="Applications associées">
              <Select
                mode="multiple"
                placeholder="Sélectionner les applications"
                options={applications.map((app) => ({
                  value: app.id,
                  label: (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      <div
                        style={{
                          width: 12,
                          height: 12,
                          backgroundColor: app.color,
                          borderRadius: "2px",
                        }}
                      />
                      {app.name}
                    </div>
                  ),
                }))}
              />
            </Form.Item>
          </Form>
        </Modal>

        {/* Modal pour ajouter une app au sous-bloc */}
        <Modal
          title="Ajouter une Application au Sous-bloc"
          open={appModalState.isOpen}
          onCancel={closeAllModals}
          footer={null}
          destroyOnHidden={true}
          centered={true}
          width={500}
          zIndex={10000}
          maskClosable={true}
          keyboard={true}
          getContainer={() => document.body}
          style={{
            position: "fixed",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
          }}
        >
          <List
            dataSource={applications}
            renderItem={(app) => (
              <List.Item
                style={{ cursor: "pointer", padding: "12px" }}
                onClick={() => handleAddApp(app.id)}
                onMouseEnter={(e) => {
                  e.target.style.backgroundColor = "#f0f0f0";
                }}
                onMouseLeave={(e) => {
                  e.target.style.backgroundColor = "white";
                }}
              >
                <div
                  style={{ display: "flex", alignItems: "center", gap: "8px" }}
                >
                  <div
                    style={{
                      width: 16,
                      height: 16,
                      backgroundColor: app.color,
                      borderRadius: "2px",
                    }}
                  />
                  <div>
                    <div style={{ fontWeight: "bold" }}>{app.name}</div>
                    <div style={{ fontSize: "12px", color: "#666" }}>
                      {app.description}
                    </div>
                  </div>
                </div>
              </List.Item>
            )}
          />
        </Modal>

        {/* Modal pour charger un projet */}
        <LoadProjectModal
          visible={loadProjectModalState.isOpen}
          onClose={() => setLoadProjectModalState({ isOpen: false, onProjectLoaded: null })}
          onProjectLoaded={loadProjectModalState.onProjectLoaded}
        />
      </ModalRoot>
    </ModalContext.Provider>
  );
};
