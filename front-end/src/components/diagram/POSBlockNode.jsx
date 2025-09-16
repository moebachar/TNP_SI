import React, { useState, useEffect } from "react";
import { Card, Button, Empty, List } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { Handle, Position } from "reactflow";
import { useDiagramStore } from "../../store/diagramStore";
import { useBlockLayout } from "../../utils/blockLayoutHelper";
import AddSubBlockModal from "../modals/AddSubBlockModal";
import AddApplicationModal from "../modals/AddApplicationModal";
import MovableSubBlock from "./MovableSubBlock";
import SubBlockController from "./SubBlockController";

function POSBlockNode({ data, id }) {
  const [isHovered, setIsHovered] = useState(false);
  const [isSubBlockModalOpen, setIsSubBlockModalOpen] = useState(false);
  const [isApplicationModalOpen, setIsApplicationModalOpen] = useState(false);
  const [selectedSubBlockId, setSelectedSubBlockId] = useState(null);

  const { addSubBlock, addApplication, applications } = useDiagramStore();

  const handleAddContent = () => {
    if (data.type === "applications") {
      setIsApplicationModalOpen(true);
    } else {
      setIsSubBlockModalOpen(true);
    }
  };

  const handleAddSubBlock = (subBlockData) => {
    addSubBlock(id, subBlockData);
  };

  const handleAddApplication = (applicationData) => {
    addApplication(applicationData);
  };

  const handleSubBlockSelect = (subBlockId) => {
    setSelectedSubBlockId(
      selectedSubBlockId === subBlockId ? null : subBlockId
    );
  };

  const renderContent = () => {
    const hasContent =
      data.type === "applications"
        ? data.applications && data.applications.length > 0
        : data.subBlocks && data.subBlocks.length > 0;

    if (!hasContent) {
      return (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={`Bloc ${data.title} vide`}
          style={{ margin: "20px 0" }}
        >
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleAddContent}
          >
            Ajouter du contenu
          </Button>
        </Empty>
      );
    }

    // Bloc applications - two column grid
    if (data.type === "applications") {
      return (
        <div>
          <div
            style={{
              display: "grid !important",
              gridTemplateColumns: "1fr 1fr !important",
              gap: "4px",
              marginBottom: "8px",
              width: "100%"
            }}
          >
            {(data.applications || []).map((app, index) => (
              <div
                key={app.id || index}
                style={{ display: "flex", alignItems: "center", gap: "6px", padding: "2px 0" }}
              >
                <div
                  style={{
                    width: 10,
                    height: 10,
                    backgroundColor: app.color,
                    borderRadius: "2px",
                  }}
                />
                <div style={{ fontWeight: "bold", fontSize: "11px" }}>
                  {app.name}
                </div>
              </div>
            ))}
          </div>
          <Button
            type="dashed"
            icon={<PlusOutlined />}
            onClick={handleAddContent}
            style={{ width: "100%", marginTop: "8px" }}
            size="small"
          >
            Ajouter une application
          </Button>
        </div>
      );
    }

    // Autres blocs avec sous-blocs mobiles
    return (
      <>
        <div style={{ position: "relative", height: "100%" }}>
          {/* Zone pour les sous-blocs mobiles avec layout automatique */}
          <div
            style={{
              position: "relative",
              height: "calc(100% - 40px)",
              overflow: "visible", // Allow sub-blocks to be visible
              minHeight: "150px"
            }}
          >
            {data.subBlocks?.map((subBlock) => (
              <MovableSubBlock
                key={subBlock.id}
                subBlock={subBlock}
                parentBlockId={id}
                parentSize={data.size}
                isSelected={selectedSubBlockId === subBlock.id}
                onSelect={handleSubBlockSelect}
                useAutoLayout={true} // Enable auto-layout positioning
              />
            ))}
          </div>

          {/* Bouton pour ajouter un sous-bloc */}
          <Button
            type="dashed"
            icon={<PlusOutlined />}
            onClick={handleAddContent}
            style={{
              position: "absolute",
              bottom: "8px",
              left: "8px",
              right: "8px",
            }}
            size="small"
          >
            Ajouter un sous-bloc
          </Button>
        </div>

        {/* Contrôleur de sous-bloc */}
        <SubBlockController
          selectedSubBlockId={selectedSubBlockId}
          parentBlockId={id}
          parentSize={data.size}
        />
      </>
    );
  };

  // Use layout helper for dynamic sizing
  const { calculateLayout } = useBlockLayout(data.size?.width || 300, data.size?.height || 200);
  
  // Calculate layout when sub-blocks change
  const layoutResult = data.subBlocks ? calculateLayout(data.subBlocks) : null;
  
  const getCardStyle = () => ({
    width: data.size?.width || 300,
    height: data.size?.height || 200, // Use actual block height from store
    backgroundColor: data.color || "#f8f9fa",
    border: `2px solid ${isHovered ? "#89e89c" : "#d9d9d9"}`,
    borderRadius: "8px",
    transition: "all 0.3s ease",
    position: "relative",
  });

  return (
    <>
      <div
        style={getCardStyle()}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <Card
          title={
            <div style={{ fontSize: "14px", fontWeight: "bold" }}>
              {data.title}
            </div>
          }
          size="small"
          style={{
            height: "100%",
            border: "none",
            backgroundColor: "transparent",
          }}
          bodyStyle={{
            padding: "12px",
            height: "calc(100% - 40px)",
            overflow: data.type === "applications" ? "auto" : "visible",
            minHeight: "120px" // Ensure minimum content area
          }}
        >
          {renderContent()}
        </Card>

        {/* Handles pour les connexions */}
        {data.type === "applications" && (
          <Handle type="source" position={Position.Right} />
        )}
        {(data.type === "fonctionnel" || data.type === "support") && (
          <>
            <Handle type="target" position={Position.Left} />
            <Handle type="source" position={Position.Right} />
          </>
        )}
        {(data.type === "donneesRef" || data.type === "donneesProd") && (
          <Handle type="target" position={Position.Left} />
        )}
      </div>

      {/* Modal pour ajouter du contenu */}
      <AddSubBlockModal
        isOpen={isSubBlockModalOpen}
        onClose={() => setIsSubBlockModalOpen(false)}
        onSubmit={handleAddSubBlock}
        blockType={data.type}
        blockTitle={data.title}
      />

      {/* Modal spécialisé pour les applications */}
      <AddApplicationModal
        isOpen={isApplicationModalOpen}
        onClose={() => setIsApplicationModalOpen(false)}
        onSubmit={handleAddApplication}
      />
    </>
  );
}

export default POSBlockNode;
