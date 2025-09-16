import React from "react";
import ReactDOM from "react-dom";

// Composant pour créer un conteneur de modales au niveau du body
function ModalRoot({ children }) {
  const [modalContainer] = React.useState(() => {
    const div = document.createElement("div");
    div.setAttribute("id", "modal-root");
    div.style.position = "fixed";
    div.style.top = "0";
    div.style.left = "0";
    div.style.width = "100%";
    div.style.height = "100%";
    div.style.pointerEvents = "none";
    div.style.zIndex = "9999";
    return div;
  });

  React.useEffect(() => {
    document.body.appendChild(modalContainer);
    return () => {
      document.body.removeChild(modalContainer);
    };
  }, [modalContainer]);

  // Permettre les interactions uniquement avec les éléments enfants
  const wrappedChildren = React.Children.map(children, (child) => {
    if (React.isValidElement(child)) {
      return React.cloneElement(child, {
        ...child.props,
        style: {
          ...child.props.style,
          pointerEvents: "auto",
        },
      });
    }
    return child;
  });

  return ReactDOM.createPortal(wrappedChildren, modalContainer);
}

export default ModalRoot;
