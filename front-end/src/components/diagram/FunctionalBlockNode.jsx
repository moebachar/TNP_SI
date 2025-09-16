import React, { useState } from "react";
import { Card, Button, List, Tag, Modal, Form, Input, Select } from "antd";
import { PlusOutlined, EditOutlined, DeleteOutlined } from "@ant-design/icons";
import { Handle, Position } from "reactflow";

function FunctionalBlockNode({ data }) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form] = Form.useForm();

  // Applications disponibles (à récupérer du store plus tard)
  const availableApps = [
    { id: "app1", name: "SIFAC", color: "#ff5733" },
    { id: "app2", name: "SIHAM", color: "#33ff57" },
    { id: "app3", name: "Moodle", color: "#3357ff" },
  ];

  const handleAddFunction = (values) => {
    const newFunction = {
      id: Date.now().toString(),
      name: values.name,
      apps: values.apps || [],
    };

    // Ici on ajoutera la logique pour mettre à jour le store
    console.log("Nouvelle fonction:", newFunction);
    setIsModalOpen(false);
    form.resetFields();
  };

  const getAppById = (appId) => availableApps.find((app) => app.id === appId);

  return (
    <div style={{ minWidth: 280 }}>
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
            Fonction
          </Button>
        }
        style={{
          background: "white",
          border: "2px solid #89e89c",
          borderRadius: "8px",
          boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
        }}
      >
        <List
          dataSource={data.functions || []}
          renderItem={(func) => (
            <List.Item
              style={{
                padding: "12px 0",
                borderBottom: "1px solid #f0f0f0",
              }}
              actions={[
                <Button icon={<EditOutlined />} size="small" />,
                <Button icon={<DeleteOutlined />} size="small" danger />,
              ]}
            >
              <div style={{ width: "100%" }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <span style={{ fontWeight: "bold" }}>{func.name}</span>
                  <div style={{ display: "flex", gap: "4px" }}>
                    {func.apps?.map((appId) => {
                      const app = getAppById(appId);
                      return app ? (
                        <div
                          key={appId}
                          style={{
                            width: 12,
                            height: 12,
                            backgroundColor: app.color,
                            borderRadius: "2px",
                            title: app.name,
                          }}
                          title={app.name}
                        />
                      ) : null;
                    })}
                  </div>
                </div>
              </div>
            </List.Item>
          )}
        />
      </Card>

      {/* Modal pour ajouter une fonction */}
      <Modal
        title={`Ajouter une fonction - ${data.title}`}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        onOk={() => form.submit()}
      >
        <Form form={form} onFinish={handleAddFunction} layout="vertical">
          <Form.Item
            name="name"
            label="Nom de la fonction"
            rules={[{ required: true, message: "Le nom est requis" }]}
          >
            <Input placeholder="Ex: Admissions" />
          </Form.Item>
          <Form.Item name="apps" label="Applications associées">
            <Select
              mode="multiple"
              placeholder="Sélectionner les applications"
              options={availableApps.map((app) => ({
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

      {/* Handles pour les connexions */}
      <Handle type="target" position={Position.Left} />
      <Handle type="source" position={Position.Right} />
    </div>
  );
}

export default FunctionalBlockNode;
