import React from "react";
import { Typography, Space, Button } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import DiagramCanvas from "../components/diagram/DiagramCanvas";

const { Title } = Typography;

function Editor() {
  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "20px",
        }}
      >
        <Title level={3} style={{ margin: 0 }}>
          Éditeur de Diagramme
        </Title>
        <Space>
          <Button type="primary" icon={<PlusOutlined />}>
            Nouveau Bloc
          </Button>
        </Space>
      </div>

      <div
        style={{
          border: "1px solid #d9d9d9",
          borderRadius: "8px",
          overflow: "hidden",
        }}
      >
        <DiagramCanvas />
      </div>
    </div>
  );
}

export default Editor;
