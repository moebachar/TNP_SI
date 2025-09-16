import React, { useState } from "react";
import { Layout, Menu, Button, Space } from "antd";
import { AppstoreOutlined, SettingOutlined, DashboardOutlined, LinkOutlined, RobotOutlined, FileSearchOutlined } from "@ant-design/icons";
import { useNavigate, useLocation } from "react-router-dom";
import Settings from "./Settings";

const { Header } = Layout;

function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [settingsVisible, setSettingsVisible] = useState(false);

  const menuItems = [
    {
      key: "/",
      icon: <AppstoreOutlined />,
      label: "Accueil",
    },
    {
      key: "/flex",
      icon: <DashboardOutlined />,
      label: "Plan d'occupation des Sols",
    },
    {
      key: "/links",
      icon: <LinkOutlined />,
      label: "Liens d'Intégration",
    },
    {
      key: "/analysis",
      icon: <RobotOutlined />,
      label: "Analyse d'interopérabilité par IA",
    },
    {
      key: "/compliance-ia",
      icon: <FileSearchOutlined />,
      label: "Rapport de Conformité IA",
    },
  ];

  return (
    <>
      <Header style={{ 
        background: "#001529", 
        padding: "0 20px", 
        height: "48px", 
        lineHeight: "48px",
        position: "sticky",
        top: 0,
        zIndex: 2147483647,
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center"
      }}>
        <Menu
          mode="horizontal"
          selectedKeys={[location.pathname]}
          style={{ 
            background: "#001529", 
            borderBottom: 0,
            lineHeight: "48px",
            flex: 1
          }}
          theme="dark"
          items={menuItems}
          onClick={({ key }) => navigate(key)}
        />
        
        <Space>
          <Button
            type="text"
            icon={<SettingOutlined />}
            onClick={() => setSettingsVisible(true)}
            style={{ 
              color: "#fff",
              border: "1px solid rgba(255, 255, 255, 0.2)"
            }}
            size="small"
          >
            Paramètres
          </Button>
        </Space>
      </Header>

      <Settings 
        visible={settingsVisible}
        onClose={() => setSettingsVisible(false)}
      />
    </>
  );
}

export default Sidebar;
