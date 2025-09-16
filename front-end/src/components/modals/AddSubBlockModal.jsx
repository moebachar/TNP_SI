import React, { useState, useEffect } from "react";
import { Modal, Form, Input, InputNumber, Space, AutoComplete } from "antd";
import { useDatasetStore } from "../../store/datasetStore";
import { getUniqueSousDomaineValues, filterSuggestions } from "../../utils/datasetHelpers";

function AddSubBlockModal({
  isOpen,
  onClose,
  onSubmit,
  blockType,
  blockTitle,
  editData
}) {
  const [form] = Form.useForm();
  const [suggestions, setSuggestions] = useState([]);
  const [allSousDomaineValues, setAllSousDomaineValues] = useState([]);
  
  // Get applications from dataset store
  const { applications } = useDatasetStore();

  // Load all sous_domaine values when component mounts
  useEffect(() => {
    if (applications && applications.length > 0) {
      console.log('🔍 AddSubBlockModal Debug:');
      console.log('Applications received:', applications.length);
      console.log('Sample application:', applications[0]);
      
      const uniqueValues = getUniqueSousDomaineValues(applications);
      console.log('Unique sous_domaine values:', uniqueValues.length, uniqueValues.slice(0, 10));
      
      setAllSousDomaineValues(uniqueValues);
      setSuggestions(uniqueValues.slice(0, 10)); // Initial suggestions
    } else {
      console.log('⚠️ AddSubBlockModal: No applications available');
    }
  }, [applications]);

  // Handle real-time search for sous_domaine suggestions
  const handleSearch = (value) => {
    if (allSousDomaineValues.length > 0) {
      const filtered = filterSuggestions(allSousDomaineValues, value);
      setSuggestions(filtered);
    }
  };

  // Prepare AutoComplete options
  const autoCompleteOptions = suggestions.map(value => ({
    value,
    label: value
  }));

  // Load edit data into form when modal opens
  useEffect(() => {
    if (isOpen && editData) {
      if (blockType === 'applications') {
        form.setFieldsValue({
          name: editData.name,
          description: editData.description,
          color: editData.color
        });
      } else if (blockType === 'generic_item') {
        form.setFieldsValue({
          title: editData.title,
          description: editData.description
        });
      } else {
        form.setFieldsValue({
          title: editData.title,
          width: editData.width,
          height: editData.height
        });
      }
    }
  }, [isOpen, editData, blockType, form]);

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

  const getModalTitle = () => {
    if (editData) {
      switch (blockType) {
        case "applications":
          return "Modifier l'Application";
        case "generic_item":
          return `Modifier l'Élément - ${blockTitle}`;
        default:
          return `Modifier le Sous-bloc - ${blockTitle}`;
      }
    } else {
      switch (blockType) {
        case "applications":
          return "Ajouter une Application";
        case "generic_item":
          return `Ajouter un Élément - ${blockTitle}`;
        default:
          return `Ajouter un Sous-bloc - ${blockTitle}`;
      }
    }
  };

  const renderApplicationForm = () => (
    <>
      <Form.Item
        name="name"
        label="Nom de l'application"
        rules={[{ required: true, message: "Le nom est requis" }]}
      >
        <Input placeholder="Ex: SIFAC" />
      </Form.Item>
      <Form.Item
        name="description"
        label="Description"
        rules={[{ required: true, message: "La description est requise" }]}
      >
        <Input.TextArea placeholder="Ex: Système financier et comptable" />
      </Form.Item>
      <Form.Item
        name="color"
        label="Couleur (format hex)"
        rules={[{ required: true, message: "La couleur est requise" }]}
        initialValue="#89e89c"
      >
        <Input placeholder="#89e89c" />
      </Form.Item>
    </>
  );

  const renderGenericItemForm = () => (
    <>
      <Form.Item
        name="title"
        label="Titre de l'élément"
        rules={[{ required: true, message: "Le titre est requis" }]}
      >
        <Input placeholder="Ex: Indicateur de performance" />
      </Form.Item>
      <Form.Item
        name="description"
        label="Description"
      >
        <Input.TextArea placeholder="Description de l'élément..." />
      </Form.Item>
    </>
  );

  const renderSubBlockForm = () => (
    <>
      <Form.Item
        name="title"
        label="Titre du sous-bloc (avec suggestions sous-domaines)"
        rules={[{ required: true, message: "Le titre est requis" }]}
      >
        <AutoComplete
          options={autoCompleteOptions}
          onSearch={handleSearch}
          placeholder="Tapez pour voir les suggestions de sous-domaines..."
          filterOption={false}
          notFoundContent={
            allSousDomaineValues.length === 0 
              ? "Dataset pas encore chargé..." 
              : "Aucune suggestion trouvée"
          }
          style={{ width: '100%' }}
        />
      </Form.Item>
      <Space.Compact>
        <Form.Item
          name="width"
          label="Largeur"
          initialValue={200}
          style={{ marginRight: "16px" }}
        >
          <InputNumber min={150} max={600} placeholder="200" />
        </Form.Item>
        <Form.Item name="height" label="Hauteur" initialValue={120}>
          <InputNumber min={100} max={400} placeholder="120" />
        </Form.Item>
      </Space.Compact>
    </>
  );

  return (
    <Modal
      title={getModalTitle()}
      open={isOpen}
      onCancel={onClose}
      onOk={handleSubmit}
      okText={editData ? "Modifier" : "Ajouter"}
      cancelText="Annuler"
      getContainer={() => document.body}
      destroyOnClose={true}
      centered={true}
      width={600}
      zIndex={10000}
      maskClosable={true}
      keyboard={true}
      style={{
        position: "fixed",
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
      }}
    >
      <Form form={form} layout="vertical">
        {blockType === "applications" && renderApplicationForm()}
        {blockType === "generic_item" && renderGenericItemForm()}
        {!blockType || (blockType !== "applications" && blockType !== "generic_item") && renderSubBlockForm()}
      </Form>
    </Modal>
  );
}

export default AddSubBlockModal;
