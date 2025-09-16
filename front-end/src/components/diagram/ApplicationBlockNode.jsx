import React, { useState } from "react";
import { Card, Button, List, Tag, Modal, Form, Input, ColorPicker } from "antd";
import { PlusOutlined, EditOutlined, DeleteOutlined } from "@ant-design/icons";
import { Handle, Position } from "reactflow";

function ApplicationBlockNode({ data }) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form] = Form.useForm();

  const handleAddApp = (values) => {
    const newApp = {
      id: Date.now().toString(),
      name: values.name,
      description: values.description,
      color: values.color?.toHexString() || "#89e89c",
    };

    // Ici on ajoutera la logique pour mettre à jour le store
    console.log("Nouvelle app:", newApp);
    setIsModalOpen(false);
    form.resetFields();
  };

  return (
    <div style={{ minWidth: 250 }}>
      <Card
        title={data.title}
        size="small"
        extra={
          <Button
            icon={<PlusOutlined />}
            size="small"
            type="primary"
            onClick={() => setIsModalOpen(true)}
          >
            Ajouter
          </Button>
        }
        style={{
          background: "#f8f9fa",
          border: "2px solid #dee2e6",
          borderRadius: "8px",
        }}
      >
        <List
          dataSource={data.applications || []}
          renderItem={(app) => (
            <List.Item
              style={{ padding: "8px 0" }}
              actions={[
                <Button icon={<EditOutlined />} size="small" />,
                <Button icon={<DeleteOutlined />} size="small" danger />,
              ]}
            >
              <div
                style={{ display: "flex", alignItems: "center", gap: "8px" }}
              >
                <div
                  style={{
                    width: 16,
                    height: 16,
                    backgroundColor: app.color,
                    borderRadius: "3px",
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
      </Card>

      {/* Modal pour ajouter une application */}
      <Modal
        title="Ajouter une application"
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        onOk={() => form.submit()}
      >
        <Form form={form} onFinish={handleAddApp} layout="vertical">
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
          <Form.Item name="color" label="Couleur">
            <ColorPicker defaultValue="#89e89c" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Handle pour les connexions */}
      <Handle type="source" position={Position.Right} />
    </div>
  );
}

export default ApplicationBlockNode;
