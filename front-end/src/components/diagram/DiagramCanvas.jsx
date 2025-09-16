import React, { useCallback, useState, useRef } from "react";
import ReactFlow, {
  ReactFlowProvider,
  useNodesState,
  useEdgesState,
  Controls,
  MiniMap,
  Background,
  BackgroundVariant,
  useReactFlow,
} from "reactflow";
import { Button, Space } from "antd";
import {
  ReloadOutlined,
  ZoomInOutlined,
} from "@ant-design/icons";
import "reactflow/dist/style.css";

import POSBlockNode from "./POSBlockNode";
import { POS_EMPTY_TEMPLATE } from "../../utils/posStructure";
import { useDiagramStore } from "../../store/diagramStore";

const nodeTypes = {
  posBlock: POSBlockNode,
};

// State global pour bloquer React Flow
let blockingCallbacks = [];

export const setReactFlowBlocked = (blocked) => {
  blockingCallbacks.forEach((callback) => callback(blocked));
};

export const addBlockingCallback = (callback) => {
  blockingCallbacks.push(callback);
  return () => {
    blockingCallbacks = blockingCallbacks.filter((cb) => cb !== callback);
  };
};

// Composant interne avec accès à useReactFlow
function DiagramCanvasInner() {
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [isTemplateLoaded, setIsTemplateLoaded] = useState(false);
  const [isReactFlowBlocked, setIsReactFlowBlocked] = useState(false);
  const containerRef = useRef(null);
  const { setCenter } = useReactFlow();
  const { setBlocks, blocks, isProjectLoaded } = useDiagramStore();

  // S'abonner aux changements de blocage
  React.useEffect(() => {
    return addBlockingCallback(setIsReactFlowBlocked);
  }, []);

  // Define centerAndFitDiagram before using it in useEffect
  const centerAndFitDiagram = useCallback(() => {
    const diagramWidth = POS_EMPTY_TEMPLATE.GRID_WIDTH;
    const diagramHeight = POS_EMPTY_TEMPLATE.GRID_HEIGHT;

    const centerX = diagramWidth / 2;
    const centerY = diagramHeight / 2;

    setCenter(centerX, centerY, { zoom: 0.8, duration: 800 });
  }, [setCenter]);

  // Sync project loaded state
  React.useEffect(() => {
    if (isProjectLoaded && blocks.length > 0) {
      setIsTemplateLoaded(true);
      // Center the diagram after a small delay to ensure rendering
      setTimeout(() => {
        centerAndFitDiagram();
      }, 300);
    }
  }, [isProjectLoaded, blocks.length, centerAndFitDiagram]);

  // Synchroniser les changements du store avec les nodes
  React.useEffect(() => {
    if (isTemplateLoaded && blocks.length > 0) {
      const updatedNodes = blocks.map((block) => ({
        id: block.id,
        type: "posBlock",
        position: { 
          x: block.position?.x ?? 0, 
          y: block.position?.y ?? 0 
        },
        data: {
          ...block,
          title: block.title,
          type: block.type,
          size: block.size,
          color: block.color,
          isEmpty:
            block.isEmpty ||
            ((!block.subBlocks || block.subBlocks.length === 0) &&
              (!block.applications || block.applications.length === 0)),
        },
        style: {
          width: block.size?.width ?? block.width ?? 200,
          height: block.size?.height ?? block.height ?? 150,
        },
        draggable: false,
        selectable: true,
      }));
      setNodes(updatedNodes);
    }
  }, [blocks, isTemplateLoaded, setNodes]);

  const loadEmptyTemplate = useCallback(() => {
    setBlocks(POS_EMPTY_TEMPLATE.blocks);
    setIsTemplateLoaded(true);

    setTimeout(() => {
      centerAndFitDiagram();
    }, 200);
  }, [setBlocks, centerAndFitDiagram]);

  const resetCanvas = () => {
    setNodes([]);
    setEdges([]);
    setBlocks([]);
    setIsTemplateLoaded(false);
  };

  const canvasHeight = "850px";

  return (
    <div
      ref={containerRef}
      style={{
        width: "100%",
        height: canvasHeight,
        position: "relative",
        backgroundColor: "transparent",
      }}
    >
      {/* OVERLAY BRUTAL - Bloque TOUT React Flow pendant la manipulation */}
      {isReactFlowBlocked && (
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 999,
            backgroundColor: "transparent",
            cursor: "grabbing",
          }}
          onMouseDown={(e) => e.preventDefault()}
          onMouseMove={(e) => e.preventDefault()}
          onMouseUp={(e) => e.preventDefault()}
          onClick={(e) => e.preventDefault()}
        />
      )}

      {/* Toolbar */}
      <div
        style={{
          position: "absolute",
          top: 10,
          left: 10,
          zIndex: 1000,
          background: "white",
          padding: "8px",
          borderRadius: "6px",
          boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
        }}
      >
        <Space>
          {!isTemplateLoaded ? (
            <Button type="primary" onClick={loadEmptyTemplate}>
              Charger Template POS Vide
            </Button>
          ) : (
            <>
              <Button icon={<ReloadOutlined />} onClick={resetCanvas}>
                Reset
              </Button>
              <Button
                icon={<ZoomInOutlined />}
                onClick={centerAndFitDiagram}
                type="primary"
              >
                Centrer & Ajuster
              </Button>
            </>
          )}
        </Space>
      </div>

      {/* Canvas React Flow */}
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
        minZoom={0.1}
        maxZoom={3}
        defaultViewport={{ x: 0, y: 0, zoom: 0.8 }}
        fitViewOptions={{ padding: 0.1 }}
        nodesDraggable={false}
        nodesConnectable={false}
        panOnDrag={true}
        zoomOnDoubleClick={false}
      >
        <Controls />
        <MiniMap
          nodeColor={(node) => node.data.color || "#f8f9fa"}
          style={{
            backgroundColor: "#f8f9fa",
          }}
        />
        <Background
          variant={BackgroundVariant.Dots}
          gap={20}
          size={1}
          color="#e1e1e1"
        />
      </ReactFlow>

      {/* Instructions si pas de template */}
      {!isTemplateLoaded && (
        <div
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            textAlign: "center",
            color: "#666",
          }}
        >
          <h3>Canvas POS vide</h3>
          <p>Cliquez sur "Charger Template POS Vide" pour commencer</p>
        </div>
      )}
    </div>
  );
}

// Composant principal avec ReactFlowProvider
function DiagramCanvas() {
  return (
    <ReactFlowProvider>
      <DiagramCanvasInner />
    </ReactFlowProvider>
  );
}

export default DiagramCanvas;
