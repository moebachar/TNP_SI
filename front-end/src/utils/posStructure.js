// Structure POS vide avec dimensions exactes
export const POS_EMPTY_TEMPLATE = {
  // Dimensions augmentées
  GRID_WIDTH: 1400, // +200px
  GRID_HEIGHT: 900, // +100px

  blocks: [
    {
      id: "indicateurs-pilotage",
      title: "Indicateurs de pilotage",
      type: "indicateurs",
      position: { x: 0, y: 0 },
      size: {
        width: 233, // 1/6 de 1400px
        height: 675, // 3/4 de 900px
      },
      color: "#87CEEB",
      isEmpty: true,
      subBlocks: [],
    },
    {
      id: "applications",
      title: "Applications",
      type: "applications",
      position: { x: 0, y: 675 },
      size: {
        width: 233, // 1/6 de 1400px
        height: 225, // 1/4 de 900px
      },
      color: "#FFB6C1",
      isEmpty: true,
      applications: [],
    },
    {
      id: "fonctions-cles",
      title: "Fonctions clés / cœurs de métier",
      type: "fonctionnel",
      position: { x: 233, y: 0 },
      size: {
        width: 700, // 3/6 de 1400px
        height: 450, // 2/4 de 900px
      },
      color: "#90EE90",
      isEmpty: true,
      subBlocks: [],
    },
    {
      id: "fonctions-support",
      title: "Fonctions support",
      type: "support",
      position: { x: 233, y: 450 },
      size: {
        width: 700, // 3/6 de 1400px
        height: 225, // 1/4 de 900px
      },
      color: "#ADD8E6",
      isEmpty: true,
      subBlocks: [],
    },
    {
      id: "echanges",
      title: "Échanges",
      type: "echanges",
      position: { x: 233, y: 675 },
      size: {
        width: 700, // 3/6 de 1400px
        height: 225, // 1/4 de 900px
      },
      color: "#DDD",
      isEmpty: true,
      exchanges: [],
    },
    {
      id: "donnees-reference",
      title: "Données de référence",
      type: "donneesRef",
      position: { x: 933, y: 0 },
      size: {
        width: 467, // 2/6 de 1400px
        height: 450, // 2/4 de 900px
      },
      color: "#B0C4DE",
      isEmpty: true,
      dataItems: [],
    },
    {
      id: "donnees-produites",
      title: "Données produites",
      type: "donneesProd",
      position: { x: 933, y: 450 },
      size: {
        width: 467, // 2/6 de 1400px
        height: 450, // 2/4 de 900px
      },
      color: "#DDA0DD",
      isEmpty: true,
      dataItems: [],
    },
  ],
};

export const BLOCK_TYPES = {
  INDICATEURS: "indicateurs",
  APPLICATIONS: "applications",
  FONCTIONNEL: "fonctionnel",
  SUPPORT: "support",
  ECHANGES: "echanges",
  DONNEES_REF: "donneesRef",
  DONNEES_PROD: "donneesProd",
};
