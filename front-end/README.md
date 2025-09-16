# POS Diagram Creator

Application desktop pour créer des diagrammes de **Plan d'Occupation des Sols (POS)** pour l'urbanisation des systèmes d'information.

![React](https://img.shields.io/badge/React-18.0.0-61dafb) ![Electron](https://img.shields.io/badge/Electron-25.0.0-9feaf9) ![Ant Design](https://img.shields.io/badge/Ant%20Design-5.0.0-1890ff)

## 🎯 Description

Outil de création de diagrammes POS permettant aux auditeurs et architectes SI de visualiser l'architecture fonctionnelle d'un système d'information à travers des blocs prédéfinis et personnalisables.

## ✨ Fonctionnalités principales

- **Template POS** avec 7 blocs prédéfinis (Indicateurs, Applications, Fonctions clés, Support, Échanges, Données)
- **Sous-blocs mobiles** avec contrôleur de position et redimensionnement intelligent
- **Gestion des applications** avec système de couleurs
- **Fonctions métier** associables aux applications
- **Mode plein écran** et canvas interactif (zoom, pan)
- **Sauvegarde XML** et export d'images
- **Interface moderne** avec Ant Design

## 🚀 Installation

```bash
# Cloner et installer
git clone https://github.com/votre-username/pos-diagram-creator.git
cd pos-diagram-creator
npm install

# Lancer en développement
npm run dev

# Build pour production
npm run build:electron
```

## 📂 Structure du projet

```
pos-diagram-creator/
├── public/
│   └── electron.js                     # Process principal Electron
├── src/
│   ├── components/
│   │   ├── common/
│   │   │   ├── Header.jsx              # Barre de navigation
│   │   │   └── Sidebar.jsx             # Menu latéral
│   │   ├── diagram/
│   │   │   ├── DiagramCanvas.jsx       # Canvas principal (React Flow)
│   │   │   ├── POSBlockNode.jsx        # Bloc fonctionnel
│   │   │   ├── MovableSubBlock.jsx     # Sous-bloc déplaçable
│   │   │   └── SubBlockController.jsx  # Contrôleur de position
│   │   └── modals/
│   │       ├── AddSubBlockModal.jsx    # Ajout sous-bloc
│   │       ├── AddFunctionModal.jsx    # Ajout fonction
│   │       └── AddAppModal.jsx         # Ajout application
│   ├── contexts/
│   │   └── ModalContext.jsx            # Provider global modales
│   ├── pages/
│   │   ├── Home.jsx                    # Page d'accueil
│   │   └── Editor.jsx                  # Éditeur principal
│   ├── store/
│   │   ├── projectStore.js             # État projet
│   │   └── diagramStore.js             # État diagramme/données
│   ├── services/
│   │   ├── xmlService.js               # Import/Export XML
│   │   ├── fileService.js              # Gestion fichiers
│   │   └── exportService.js            # Export images
│   ├── utils/
│   │   ├── constants.js                # Constantes
│   │   ├── helpers.js                  # Fonctions utiles
│   │   └── posStructure.js             # Structure POS prédéfinie
│   ├── styles/
│   │   └── App.css                     # Styles globaux
│   ├── App.jsx                         # Composant racine
│   └── index.js                        # Point d'entrée
├── package.json                        # Dépendances et scripts
├── electron-builder.json               # Config build Electron
└── README.md                          # Documentation
```

## 🛠️ Technologies

- **Frontend** : React 18, JavaScript ES6+, Ant Design 5
- **Canvas** : React Flow 11 (diagrammes interactifs)
- **État** : Zustand 4 (state management)
- **Desktop** : Electron 25
- **Utilitaires** : xml2js, html2canvas, React Router 6

## 📋 Scripts

```bash
npm start              # React développement
npm run dev            # React + Electron
npm run build          # Build React
npm run build:electron # Build complet Electron
```

## 🎮 Utilisation rapide

1. **Charger template POS** → 7 blocs prédéfinis apparaissent
2. **Ajouter applications** → Bloc Applications (nom, couleur, description)
3. **Créer sous-blocs** → Dans les autres blocs fonctionnels
4. **Ajouter fonctions** → Dans les sous-blocs + association applications
5. **Positionner** → Contrôleur circulaire pour déplacer/redimensionner
6. **Sauvegarder** → Export XML + image

## 🏛️ Architecture

**Flux de données** : User Input → Components → Zustand Store → React Flow Nodes → XML Export

**Patterns** : Context Provider, Custom Hooks, Component Composition, Portal Pattern

---

**Développé avec React + Electron pour simplifier la création de diagrammes POS**
