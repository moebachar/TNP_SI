import React, { useRef } from "react";
import { Card, Button, Tooltip } from "antd";
import {
  PlusOutlined,
  EditOutlined,
  DragOutlined,
  AppstoreAddOutlined,
} from "@ant-design/icons";
import { getColorById } from "../../utils/colorPalette";
import { useDiagramStore } from "../../store/diagramStore";
import { useModals } from "../../contexts/ModalContext"; // NOUVEAU

function MovableSubBlock({
  subBlock,
  parentBlockId,
  parentSize,
  isSelected,
  onSelect,
  useAutoLayout = false, // New prop for auto-layout mode
}) {
  const subBlockRef = useRef(null);
  const { updateSubBlockSize, applications } = useDiagramStore();
  
  // Helper function to get app color by ID using the color palette (same as SubBlock)
  const getAppColor = (appId) => {
    const appIndex = applications.findIndex(app => app.id === appId);
    if (appIndex !== -1) {
      // Extract numeric ID from string ID, same logic as ApplicationItem
      let numericId;
      if (typeof appId === 'string' && appId.includes('-')) {
        const parts = appId.split('-');
        numericId = parseInt(parts[parts.length - 1]) || (appIndex + 1);
      } else if (typeof appId === 'number') {
        numericId = appId;
      } else {
        numericId = appIndex + 1;
      }
      return getColorById(numericId);
    }
    return getColorById(1); // Default to first color if app not found
  };
  const { openFunctionModal, openEditFunctionModal, openAppModal } =
    useModals(); // NOUVEAU

  // Calculer la hauteur automatique basée sur le nombre de fonctions
  const calculateAutoHeight = () => {
    const headerHeight = 45;
    const functionHeight = 35;
    const padding = 16;
    const minHeight = 100;

    const functionsCount = subBlock.functions ? subBlock.functions.length : 0;
    const contentHeight =
      functionsCount > 0 ? functionsCount * functionHeight + padding : 60;

    return Math.max(minHeight, headerHeight + contentHeight);
  };

  // Auto-update height when functions change (only if not using auto-layout)
  React.useEffect(() => {
    if (!useAutoLayout) {
      const newHeight = calculateAutoHeight();
      if (newHeight !== subBlock.height) {
        updateSubBlockSize(parentBlockId, subBlock.id, {
          width: subBlock.width,
          height: newHeight,
        });
      }
    }
  }, [subBlock.functions?.length, useAutoLayout]);

  const handleButtonClick = (e, action) => {
    e.stopPropagation();
    e.preventDefault();
    action();
  };

  const handleSubBlockClick = (e) => {
    e.stopPropagation();
    onSelect(subBlock.id);
  };

  const handleFunctionClick = (e, func) => {
    e.stopPropagation();
    openEditFunctionModal(parentBlockId, subBlock.id, func);
  };

  return (
    <div
      ref={subBlockRef}
      style={{
        position: "absolute",
        left: subBlock.position?.x || 0,
        top: subBlock.position?.y || 0,
        width: subBlock.width || 180,
        height: useAutoLayout ? calculateAutoHeight() : (subBlock.height || 100),
        border: `2px solid ${isSelected ? "#ff4d4f" : "#89e89c"}`,
        borderRadius: "6px",
        backgroundColor: "rgba(255,255,255,0.95)",
        cursor: useAutoLayout ? "default" : "pointer", // Disable drag cursor in auto-layout mode
        userSelect: "none",
        boxShadow: isSelected
          ? "0 4px 12px rgba(255,77,79,0.3)"
          : "0 2px 8px rgba(0,0,0,0.1)",
        zIndex: isSelected ? 100 : 1,
        transition: "all 0.3s ease", // Smooth transitions for layout changes
      }}
      onClick={handleSubBlockClick}
    >
      {/* Header avec titre et boutons */}
      <div
        style={{
          padding: "8px",
          borderBottom: "1px solid #d9d9d9",
          backgroundColor: isSelected ? "#fff2f0" : "#f8f9fa",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          borderRadius: "4px 4px 0 0",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
          <DragOutlined style={{ color: isSelected ? "#ff4d4f" : "#999" }} />
          <strong style={{ fontSize: "12px" }}>{subBlock.title}</strong>
          {isSelected && (
            <span style={{ fontSize: "10px", color: "#ff4d4f" }}>
              (Sélectionné)
            </span>
          )}
        </div>
        <div style={{ display: "flex", gap: "2px" }}>
          <Tooltip title="Ajouter une fonction">
            <Button
              size="small"
              icon={<PlusOutlined />}
              onClick={(e) =>
                handleButtonClick(e, () =>
                  openFunctionModal(parentBlockId, subBlock.id, subBlock.title)
                )
              }
              style={{ padding: "2px 4px" }}
            />
          </Tooltip>
          <Tooltip title="Ajouter une application">
            <Button
              size="small"
              icon={<AppstoreAddOutlined />}
              onClick={(e) =>
                handleButtonClick(e, () =>
                  openAppModal(parentBlockId, subBlock.id)
                )
              }
              style={{ padding: "2px 4px" }}
            />
          </Tooltip>
        </div>
      </div>

      {/* Contenu - Liste des fonctions SANS SCROLL */}
      <div
        style={{
          padding: "8px",
          height: "calc(100% - 45px)",
        }}
      >
        {subBlock.functions?.map((func) => (
          <div
            key={func.id}
            style={{
              border: "1px solid #e8e8e8",
              borderRadius: "4px",
              padding: "6px",
              margin: "4px 0",
              backgroundColor: "white",
              cursor: "pointer",
              transition: "all 0.2s",
              height: "25px",
              display: "flex",
              alignItems: "center",
            }}
            onClick={(e) => handleFunctionClick(e, func)}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = "#89e89c";
              e.currentTarget.style.backgroundColor = "#f6ffed";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = "#e8e8e8";
              e.currentTarget.style.backgroundColor = "white";
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                width: "100%",
              }}
            >
              <span style={{ fontSize: "11px", fontWeight: "500" }}>
                {func.title}
              </span>
              <div style={{ display: "flex", gap: "2px" }}>
                {func.associatedApps?.map((appId) => {
                  const app = applications.find(app => app.id === appId);
                  return (
                    <div
                      key={appId}
                      style={{
                        width: 8,
                        height: 8,
                        backgroundColor: getAppColor(appId),
                        borderRadius: "1px",
                      }}
                      title={app ? app.name : appId}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        ))}

        {(!subBlock.functions || subBlock.functions.length === 0) && (
          <div
            style={{
              textAlign: "center",
              color: "#999",
              fontSize: "11px",
              marginTop: "20px",
            }}
          >
            Aucune fonction
            <br />
            Cliquez "+" pour ajouter
          </div>
        )}
      </div>
    </div>
  );
}

export default MovableSubBlock;
