# TNP SI - Outil d'Architecture de Systèmes d'Information

Une application desktop pour la création et l'analyse d'architectures de systèmes d'information avec des insights alimentés par l'IA et l'analyse de conformité réglementaire française.

## Démonstration

[![Démonstration TNP SI](https://img.shields.io/badge/▶️_Voir_la_démo-Video-red?style=for-the-badge&logo=youtube)](Demo%20TNP%20SI%20-%20Made%20with%20Clipchamp.mp4)

*Cliquez pour voir la présentation complète des fonctionnalités*

## Installation

### Prérequis

- Docker Desktop
- Node.js 18+

### Démarrage rapide

1. Cloner le dépôt :

```bash
git clone https://github.com/moebachar/TNP_SI.git
cd TNP_SI
```

2. Démarrer le backend Docker :

```bash
docker-compose up --build
```

3. Lancer l'application desktop :

**Windows :**

```bash
smart-launch.bat
```

**Linux/macOS :**

```bash
chmod +x smart-launch.sh
./smart-launch.sh
```

## Architecture technique

- **Frontend** : React 19 + Electron 37 (Application Desktop)
- **Backend** : API Flask avec capacités IA/ML (Dockerisé)
- **Modèles IA** : PyTorch, scikit-learn, intégration OpenAI
- **Base de données** : ChromaDB pour le stockage vectoriel

## Fonctionnalités principales

### Création de diagrammes POS

- **Interface interactive** : Création de diagrammes Plan d'Occupation des Sols avec 7 blocs architecturaux standard
- **Glisser-déposer intuitif** : Interface basée sur React Flow pour une manipulation fluide des éléments
- **Gestion des applications** : Système de couleurs unique pour chaque application avec associations fonctionnelles
- **Import/Export XML** : Sauvegarde et chargement complets des architectures avec toutes les métadonnées

### Analyses alimentées par l'IA

#### Prédiction d'applications

- **Modèle GCN avancé** : Utilise des réseaux de convolution de graphes pour recommander des applications optimales
- **Analyse contextuelle** : Prend en compte l'écosystème existant, les technologies utilisées et les besoins fonctionnels
- **Scores de confiance** : Chaque recommandation est accompagnée d'un pourcentage de confiance
- **Top-K personnalisable** : Ajustement du nombre de recommandations selon les besoins

#### Détection d'anomalies

- **Algorithme Isolation Forest** : Identification des applications incohérentes dans l'architecture
- **Analyse d'impact** : Évaluation de l'impact de la suppression d'applications anomales
- **Scoring multi-dimensionnel** : Analyse technique, organisationnelle, sémantique et légale
- **Recommandations d'optimisation** : Suggestions concrètes d'amélioration de l'architecture

#### Prédiction de liaisons

- **Embeddings Node2Vec** : Utilise des représentations vectorielles pour identifier les connexions optimales
- **Analyse de similarité cosinus** : Calcul des affinités entre applications
- **Modes d'optimisation** : Approches "qualité", "quantité" ou "équilibrée"
- **Analyse topologique** : Évaluation des métriques de réseau et recommandations de connectivité

### Conformité réglementaire française

#### Rapports de conformité automatisés

- **RGPD (Règlement Général sur la Protection des Données)** : 8 questions spécialisées sur la protection des données
- **PSSI (Politique de Sécurité des Systèmes d'Information)** : 8 questions sur la sécurité informatique
- **RGAA (Référentiel Général d'Amélioration de l'Accessibilité)** : 8 questions sur l'accessibilité numérique

#### Pipeline RAG intégré

- **Base documentaire** : Corpus de référence des réglementations françaises
- **Génération contextuelle** : Analyses personnalisées selon l'architecture spécifique
- **Recommandations structurées** : Plans d'action concrets pour la mise en conformité

### Génération de rapports

#### Rapports PDF complets

- **Design professionnel** : Thème TNP avec typographie Space Grotesk
- **Captures d'écran intégrées** : Documentation visuelle automatique des analyses
- **Sections structurées** : Synthèse exécutive, analyses détaillées, recommandations prioritaires
- **Export automatisé** : Génération en un clic avec horodatage

#### Scoring d'interopérabilité

- **Métriques avancées** : Calcul multi-dimensionnel de l'interopérabilité
- **Paramètres configurables** : Ajustement des pondérations selon les priorités métier
- **Visualisations** : Graphiques et tableaux pour une compréhension immédiate

## Interface utilisateur

### Navigation principale

- **Barre de navigation horizontale** : 5 sections principales accessibles via menu intuitif
- **Bouton paramètres** : Configuration globale de l'application et préférences utilisateur
- **Interface desktop** : Application Electron native optimisée pour les systèmes Windows, macOS et Linux

### 1. Accueil

Page d'accueil avec vue d'ensemble du projet et accès rapide aux fonctionnalités principales.

### 2. Plan d'Occupation des Sols (POS)

<img src="export-Syst-me-d-Information-Universitaire---Campus-Num-rique--Donn-es-API-Enrichies--2025-09-16.png" width="400" align="right" alt="Exemple POS">

- **Canvas interactif** : Zone de travail avec zoom, pan et ajustement automatique
- **7 blocs architecturaux standard** : Indicateurs, Applications, Fonctions clés, Support, Échanges, Données de référence, Données produites
- **Glisser-déposer intuitif** : Manipulation fluide des éléments avec positionnement libre
- **Gestion des applications** : Système de couleurs unique par application avec métadonnées complètes
- **Export/Import JSON** : Sauvegarde et chargement des diagrammes avec toutes les données

### 3. Liens d'Intégration

Interface dédiée à la gestion et visualisation des interconnexions entre applications du système d'information.

### 4. Analyse d'Interopérabilité par IA

Interface d'analyse avancée avec trois modules principaux :

#### Prédiction d'Applications

- **Contrôles de paramétrage** : Nombre de recommandations (1-20), statut backend en temps réel
- **État du système** : Vue d'ensemble des applications actuelles et liens détectés
- **Résultats structurés** : Tableaux avec rangs, scores de confiance en pourcentage, recommandations prioritaires
- **Tags de recommandation** : Fortement Recommandée, Recommandée, À Considérer, Faible Priorité

#### Détection d'Anomalies

- **Visualisation React Flow** : Graphique interactif des applications avec codes couleur (vert=normal, orange=anomalie faible, rouge=anomalie forte)
- **Métriques de performance** : Score d'interopérabilité, taux d'anomalie, évaluation globale
- **Applications anomales** : Liste détaillée avec scores d'anomalie et impact de suppression
- **Recommandations d'optimisation** : Suggestions prioritaires d'amélioration

#### Prédiction de Liaisons

- **Paramètres configurables** : Nombre max de prédictions, seuil de similarité, modes d'optimisation
- **Analyse Node2Vec** : Embeddings vectoriels pour identifier les connexions optimales
- **Modes d'optimisation** : Qualité, Quantité, Équilibré

### 5. Rapport de Conformité IA

- **Interface de génération** : Questionnaires spécialisés RGPD, PSSI, RGAA
- **Rendu de rapport** : Visualisation structurée avec métadonnées, sections thématiques, niveaux de risque
- **Export PDF** : Génération automatique de rapports professionnels avec graphiques et recommandations

### Exemple d'utilisation : Système Universitaire

L'application TNP SI est livrée avec un exemple complet d'architecture universitaire que vous pouvez importer pour tester toutes les fonctionnalités.

#### Architecture XML complète

```xml
<?xml version="1.0" encoding="UTF-8"?>
<posProject>
  <metadata>
    <name>Système d'Information Universitaire - Campus Numérique</name>
    <description>Architecture complète du système d'information d'un établissement d'enseignement supérieur français</description>
    <version>3.0</version>
    <domain>educational</domain>
  </metadata>

  <!-- Applications avec métadonnées enrichies -->
  <applications>
    <application id="app-1" name="Apogée" color="#1890ff">
      <columns>
        <column name="type_application" value="Application"/>
        <column name="architecture" value="Web"/>
        <column name="technologie" value="Web"/>
        <column name="fonction" value="Business Core"/>
      </columns>
    </application>
    <application id="app-2" name="SIFAC" color="#52c41a">
      <columns>
        <column name="type_application" value="Application"/>
        <column name="fonction" value="Business Support"/>
      </columns>
    </application>
    <!-- ... 32 autres applications -->
  </applications>

  <!-- Structure des 7 blocs fonctionnels -->
  <blocks>
    <block id="applications" title="Applications" type="applications"/>
    <block id="core_functions" title="Fonctions Clés" type="core_functions"/>
    <block id="support_functions" title="Fonctions Support"/>
    <!-- ... autres blocs -->
  </blocks>

  <!-- 41 interconnexions entre applications -->
  <interconnections>
    <connection from="app-10" to="app-1" type="authentication" description="Authentification SSO Apogée"/>
    <connection from="app-1" to="app-3" type="data_sync" description="Synchronisation données étudiants"/>
    <!-- ... autres connexions -->
  </interconnections>
</posProject>
```

> 📄 **[Télécharger l'architecture complète](complete-si-university.xml)** - Fichier XML à importer dans l'application

#### Contenu de l'exemple

- **34 applications** : Apogée, SIFAC, Moodle, Teams, Office 365, ENT, CAS, GLPI, BigBlueButton, Nextcloud, etc.
- **7 blocs fonctionnels** : Indicateurs de pilotage, Applications, Fonctions clés, Support, Échanges, Données de référence, Données produites
- **41 interconnexions** : Liaisons d'authentification SSO, synchronisations de données, intégrations API
- **Métadonnées enrichies** : Chaque application dispose de données complètes (technologie, architecture, protocoles, formats supportés)

## Endpoints API

- `GET /health` - Vérification de l'état du service
- `GET /datasets` - Récupération des jeux de données d'applications et liaisons
- `POST /predict` - Recommandations d'applications par IA
- `POST /anomaly` - Analyse de détection d'anomalies
- `POST /links/predict` - Analyse de prédiction de liaisons
- `POST /compliance` - Génération de rapports de conformité réglementaire
- `POST /generate-report` - Génération de rapports PDF complets

## Configuration requise

- **Système d'exploitation** : Windows 10+, macOS 10.14+, Ubuntu 18.04+
- **Mémoire** : 4 Go minimum (8 Go recommandés pour les opérations ML)
- **Stockage** : 2 Go d'espace disque disponible
- **Réseau** : Connexion Internet pour les appels API IA

Développé pour l'analyse et la conformité des architectures de systèmes d'information français
