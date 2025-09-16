import React from "react";
import { Button, Tooltip } from "antd";
import {
  ArrowUpOutlined,
  ArrowDownOutlined,
  ArrowLeftOutlined,
  ArrowRightOutlined,
  PlusOutlined,
  MinusOutlined,
} from "@ant-design/icons";
import { useDiagramStore } from "../../store/diagramStore";

function SubBlockController({ selectedSubBlockId, parentBlockId, parentSize }) {
  const { updateSubBlockPosition, updateSubBlockSize, getBlockById } =
    useDiagramStore();

  if (!selectedSubBlockId) return null;

  const parentBlock = getBlockById(parentBlockId);
  const subBlock = parentBlock?.subBlocks?.find(
    (sb) => sb.id === selectedSubBlockId
  );

  if (!subBlock) return null;

  const moveStep = 10;
  const resizeStep = 20;

  const handleMove = (direction) => {
    const currentPos = subBlock.position;
    let newX = currentPos.x;
    let newY = currentPos.y;

    switch (direction) {
      case "up":
        newY = Math.max(5, currentPos.y - moveStep);
        break;
      case "down":
        newY = Math.min(
          parentSize.height - subBlock.height - 50,
          currentPos.y + moveStep
        );
        break;
      case "left":
        newX = Math.max(5, currentPos.x - moveStep);
        break;
      case "right":
        newX = Math.min(
          parentSize.width - subBlock.width - 5,
          currentPos.x + moveStep
        );
        break;
    }

    updateSubBlockPosition(parentBlockId, selectedSubBlockId, {
      x: newX,
      y: newY,
    });
  };

  const handleResizeWidth = (type) => {
    let newWidth = subBlock.width;

    if (type === "increase") {
      newWidth = Math.min(
        parentSize.width - subBlock.position.x - 5,
        subBlock.width + resizeStep
      );
    } else {
      newWidth = Math.max(150, subBlock.width - resizeStep);
    }

    // La hauteur reste automatique, on ne la change pas
    updateSubBlockSize(parentBlockId, selectedSubBlockId, {
      width: newWidth,
      height: subBlock.height,
    });
  };

  return (
    <div
      style={{
        position: "fixed",
        bottom: "20px",
        right: "20px",
        width: "120px",
        height: "120px",
        backgroundColor: "white",
        border: "2px solid #ff4d4f",
        borderRadius: "50%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
        zIndex: 1000,
      }}
    >
      {/* Titre du sous-bloc contrôlé */}
      <div
        style={{
          position: "absolute",
          top: "-30px",
          left: "50%",
          transform: "translateX(-50%)",
          backgroundColor: "white",
          padding: "4px 8px",
          borderRadius: "4px",
          border: "1px solid #ff4d4f",
          fontSize: "11px",
          fontWeight: "bold",
          color: "#ff4d4f",
          whiteSpace: "nowrap",
        }}
      >
        {subBlock.title}
      </div>

      {/* Flèches directionnelles */}
      <div style={{ position: "relative", width: "80px", height: "80px" }}>
        {/* Flèche haut */}
        <Tooltip title="Déplacer vers le haut">
          <Button
            size="small"
            icon={<ArrowUpOutlined />}
            onClick={() => handleMove("up")}
            style={{
              position: "absolute",
              top: "5px",
              left: "50%",
              transform: "translateX(-50%)",
              width: "24px",
              height: "24px",
              borderRadius: "50%",
              border: "1px solid #ff4d4f",
              backgroundColor: "white",
            }}
          />
        </Tooltip>

        {/* Flèche bas */}
        <Tooltip title="Déplacer vers le bas">
          <Button
            size="small"
            icon={<ArrowDownOutlined />}
            onClick={() => handleMove("down")}
            style={{
              position: "absolute",
              bottom: "5px",
              left: "50%",
              transform: "translateX(-50%)",
              width: "24px",
              height: "24px",
              borderRadius: "50%",
              border: "1px solid #ff4d4f",
              backgroundColor: "white",
            }}
          />
        </Tooltip>

        {/* Flèche gauche */}
        <Tooltip title="Déplacer vers la gauche">
          <Button
            size="small"
            icon={<ArrowLeftOutlined />}
            onClick={() => handleMove("left")}
            style={{
              position: "absolute",
              left: "5px",
              top: "50%",
              transform: "translateY(-50%)",
              width: "24px",
              height: "24px",
              borderRadius: "50%",
              border: "1px solid #ff4d4f",
              backgroundColor: "white",
            }}
          />
        </Tooltip>

        {/* Flèche droite */}
        <Tooltip title="Déplacer vers la droite">
          <Button
            size="small"
            icon={<ArrowRightOutlined />}
            onClick={() => handleMove("right")}
            style={{
              position: "absolute",
              right: "5px",
              top: "50%",
              transform: "translateY(-50%)",
              width: "24px",
              height: "24px",
              borderRadius: "50%",
              border: "1px solid #ff4d4f",
              backgroundColor: "white",
            }}
          />
        </Tooltip>

        {/* Boutons de redimensionnement largeur au centre */}
        <div
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            display: "flex",
            flexDirection: "column",
            gap: "2px",
          }}
        >
          <Tooltip title="Augmenter la largeur">
            <Button
              size="small"
              icon={<PlusOutlined />}
              onClick={() => handleResizeWidth("increase")}
              style={{
                width: "20px",
                height: "20px",
                borderRadius: "50%",
                border: "1px solid #52c41a",
                backgroundColor: "white",
                fontSize: "10px",
              }}
            />
          </Tooltip>
          <Tooltip title="Diminuer la largeur">
            <Button
              size="small"
              icon={<MinusOutlined />}
              onClick={() => handleResizeWidth("decrease")}
              style={{
                width: "20px",
                height: "20px",
                borderRadius: "50%",
                border: "1px solid #ff7875",
                backgroundColor: "white",
                fontSize: "10px",
              }}
            />
          </Tooltip>
        </div>
      </div>
    </div>
  );
}

export default SubBlockController;
