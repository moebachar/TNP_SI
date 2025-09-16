import React from "react";
import { Button, Space } from "antd";
import { POS_STRUCTURE } from "../../utils/posStructure";

function POSTemplate({ onCreateTemplate }) {
  const createCompleteTemplate = () => {
    const templateNodes = [];

    // Créer les nœuds pour chaque section
    Object.values(POS_STRUCTURE).forEach((section, index) => {
      // Nœud principal de section
      templateNodes.push({
        id: section.id,
        type: "posSection",
        position: section.position,
        data: {
          title: section.title,
          color: section.color,
          subBlocks: section.subBlocks || section.subBlocks,
          type: section.id,
        },
      });
    });

    onCreateTemplate(templateNodes);
  };

  return (
    <div
      style={{
        padding: "20px",
        textAlign: "center",
        border: "2px dashed #d9d9d9",
        borderRadius: "8px",
        margin: "20px 0",
      }}
    >
      <h3>Créer un diagramme POS</h3>
      <p>Choisissez un template pour commencer :</p>
      <Space>
        <Button type="primary" size="large" onClick={createCompleteTemplate}>
          Template POS Complet
        </Button>
        <Button size="large">Diagramme Vide</Button>
      </Space>
    </div>
  );
}

export default POSTemplate;
