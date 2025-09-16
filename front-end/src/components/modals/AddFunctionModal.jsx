import React, { useState, useEffect } from "react";
import { Modal, Form, Input, Select, AutoComplete } from "antd";
import { useFlexDiagramStore } from "../../store/flexDiagramStore";
import { useDatasetStore } from "../../store/datasetStore";
import { 
  getUniqueFonctionValues, 
  filterSuggestions 
} from "../../utils/datasetHelpers";
import { getColorById } from "../../utils/colorPalette";

function AddFunctionModal({ isOpen, onClose, onSubmit, subBlockTitle, editData }) {
  const [form] = Form.useForm();
  const { diagram } = useFlexDiagramStore();
  const diagramApplications = diagram?.structure?.blocks?.applications?.items || [];
  
  // Helper function to get app color by ID using the color palette
  const getAppColor = (app, index) => {
    let numericId;
    if (typeof app.id === 'string' && app.id.includes('-')) {
      const parts = app.id.split('-');
      numericId = parseInt(parts[parts.length - 1]) || (index + 1);
    } else if (typeof app.id === 'number') {
      numericId = app.id;
    } else {
      numericId = index + 1;
    }
    return getColorById(numericId);
  };
  const { applications } = useDatasetStore();
  
  // State for function suggestions
  const [functionSuggestions, setFunctionSuggestions] = useState([]);
  const [allFonctionValues, setAllFonctionValues] = useState([]);
  
  // Load fonction values for autocomplete
  useEffect(() => {
    if (applications && applications.length > 0) {
      console.log('🔍 AddFunctionModal loading fonction values from dataset:', applications.length);
      const uniqueValues = getUniqueFonctionValues(applications);
      console.log('🔍 Found unique fonction values:', uniqueValues.length, uniqueValues.slice(0, 10));
      setAllFonctionValues(uniqueValues);
      setFunctionSuggestions(uniqueValues.slice(0, 10)); // Initial suggestions
    }
  }, [applications]);
  
  // Handle search for function suggestions
  const handleFunctionSearch = (value) => {
    console.log('🔍 AddFunctionModal handleFunctionSearch called with:', value);
    if (allFonctionValues.length > 0) {
      const filtered = filterSuggestions(allFonctionValues, value);
      console.log('🔍 Filtered suggestions:', filtered.length, filtered.slice(0, 5));
      setFunctionSuggestions(filtered);
    }
  };

  // Load edit data into form when modal opens
  useEffect(() => {
    if (isOpen && editData) {
      form.setFieldsValue({
        title: editData.title,
        associatedApps: editData.associatedApps
      });
    }
  }, [isOpen, editData, form]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      onSubmit(values);
      form.resetFields();
      onClose();
    } catch (error) {
      console.error("Validation failed:", error);
    }
  };

  return (
    <Modal
      title={editData ? `Modifier la Fonction - ${editData.title}` : `Ajouter une Fonction - ${subBlockTitle}`}
      open={isOpen}
      onCancel={onClose}
      onOk={handleSubmit}
      okText={editData ? "Modifier" : "Ajouter"}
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
            options={diagramApplications.map((app, index) => ({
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
                      backgroundColor: getAppColor(app, index),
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
  );
}

export default AddFunctionModal;
