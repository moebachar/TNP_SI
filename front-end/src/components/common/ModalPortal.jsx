import React from "react";
import { createPortal } from "react-dom";

function ModalPortal({ children, isFullscreen }) {
  // Créer le portal dans le bon container selon le mode
  const getContainer = () => {
    if (isFullscreen) {
      // En mode plein écran, utiliser l'élément fullscreen
      return document.fullscreenElement || document.body;
    }
    return document.body;
  };

  return createPortal(children, getContainer());
}

export default ModalPortal;
