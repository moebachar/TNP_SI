"""
Clean Vectorized GPU GCN Training - From Scratch
Simple, robust, fully vectorized implementation for T4 GPU

NO COMPLEX BATCHING - Just clean vectorized operations
"""

import pandas as pd
import numpy as np
import json
import torch
import torch.nn as nn
import torch.nn.functional as F
from sklearn.preprocessing import MultiLabelBinarizer, OneHotEncoder
from torch.utils.tensorboard import SummaryWriter
import time
import random
import warnings
import os
from datetime import datetime
import matplotlib.pyplot as plt
import networkx as nx
from sklearn.manifold import TSNE
import seaborn as sns

warnings.filterwarnings("ignore")

# Set matplotlib backend for server environments
plt.switch_backend("Agg")

# GPU setup
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
print(f"Using device: {device}")
if device.type == "cuda":
    print(f"GPU: {torch.cuda.get_device_name()}")
    print(f"Memory: {torch.cuda.get_device_properties(0).total_memory/1e9:.1f} GB")

# Mixed precision
scaler = torch.cuda.amp.GradScaler() if device.type == "cuda" else None


class SimpleNodeEncoder(nn.Module):
    """Simple node encoder - just linear layers"""

    def __init__(self, input_dim, output_dim=256):
        super().__init__()
        self.encoder = nn.Sequential(
            nn.Linear(input_dim, 512),
            nn.ReLU(),
            nn.Dropout(0.2),
            nn.Linear(512, output_dim),
            nn.ReLU(),
        )

    def forward(self, x):
        return self.encoder(x)


class SimpleGCN(nn.Module):
    """Improved GCN layer with proper normalization"""

    def __init__(self, in_dim, out_dim):
        super().__init__()
        self.linear = nn.Linear(in_dim, out_dim)
        self.eps = 1e-8

    def forward(self, x, adj):
        # Apply linear transformation
        x = self.linear(x)
        
        # Compute degree matrix for normalization
        degree = torch.sum(adj, dim=1, keepdim=True)
        degree = torch.clamp(degree, min=self.eps)  # Avoid division by zero
        
        # Symmetric normalization: D^(-1/2) * A * D^(-1/2)
        degree_inv_sqrt = torch.pow(degree, -0.5)
        adj_normalized = adj * degree_inv_sqrt * degree_inv_sqrt.t()
        
        # Message passing with normalized adjacency
        x = torch.mm(adj_normalized, x)
        return x


class CleanGCNClassifier(nn.Module):
    """Clean GCN classifier - simple and effective"""

    def __init__(self, feature_dim, num_apps, hidden_dim=256):
        super().__init__()

        # Node encoding
        self.node_encoder = SimpleNodeEncoder(feature_dim, hidden_dim)

        # GCN layers
        self.gcn1 = SimpleGCN(hidden_dim, hidden_dim)
        self.gcn2 = SimpleGCN(hidden_dim, hidden_dim)
        self.gcn3 = SimpleGCN(hidden_dim, hidden_dim)

        # Attention pooling
        self.attention = nn.Sequential(
            nn.Linear(hidden_dim, hidden_dim // 2),
            nn.ReLU(),
            nn.Linear(hidden_dim // 2, 1)
        )
        
        # Classifier
        self.classifier = nn.Sequential(
            nn.Linear(hidden_dim, 512),
            nn.ReLU(),
            nn.Dropout(0.3),
            nn.Linear(512, num_apps),
        )

    def forward(self, features, adj_matrix):
        """
        features: [num_nodes, feature_dim] - node features
        adj_matrix: [num_nodes, num_nodes] - adjacency matrix
        Returns: [num_apps] - logits for each app
        """
        # Encode nodes
        x = self.node_encoder(features)  # [num_nodes, hidden_dim]

        # GCN layers with residuals
        x1 = F.relu(self.gcn1(x, adj_matrix))
        x2 = F.relu(self.gcn2(x1, adj_matrix))
        x3 = self.gcn3(x2, adj_matrix)

        # Combine with residuals
        x_final = x1 + x2 + x3  # [num_nodes, hidden_dim]

        # Attention pooling
        attention_weights = self.attention(x_final)  # [num_nodes, 1]
        attention_weights = F.softmax(attention_weights, dim=0)  # [num_nodes, 1]
        
        # Weighted sum based on attention
        graph_representation = torch.sum(x_final * attention_weights, dim=0)  # [hidden_dim]

        # Classification
        logits = self.classifier(graph_representation)  # [num_apps]

        return logits


class CleanDataProcessor:
    """Clean data processor - simple feature creation"""

    def __init__(self):
        self.apps_df = pd.read_csv("clean_data/apps_with_domains.csv")
        self.links_df = pd.read_csv("clean_data/links.csv")

        print(f"Loaded {len(self.apps_df)} apps, {len(self.links_df)} links")

        # Create app mapping
        self.app_names = self.apps_df["nom_application"].tolist()
        self.app_to_idx = {name: idx for idx, name in enumerate(self.app_names)}

        # Create features
        self.features = self._create_features()

        # Create adjacency matrix
        self.adj_matrix = self._create_adjacency_matrix()

    def _create_features(self):
        """Create simple concatenated features"""
        print("Creating features...")

        feature_parts = []

        # Multi-hot features
        multi_cols = [
            "technologie",
            "protocoles_supportes",
            "formats_donnees_supportes",
        ]
        for col in multi_cols:
            feature_lists = []
            for val in self.apps_df[col].fillna(""):
                if val and str(val) != "nan":
                    items = [x.strip() for x in str(val).split("|") if x.strip()]
                    feature_lists.append(items)
                else:
                    feature_lists.append([])

            mlb = MultiLabelBinarizer()
            multi_hot = mlb.fit_transform(feature_lists)
            feature_parts.append(multi_hot.astype(np.float32))
            print(f"  {col}: {multi_hot.shape[1]} features")

        # One-hot features
        onehot_cols = ["environnement", "type_application"]
        for col in onehot_cols:
            if col in self.apps_df.columns:
                try:
                    encoder = OneHotEncoder(
                        sparse_output=False, handle_unknown="ignore"
                    )
                except:
                    encoder = OneHotEncoder(sparse=False, handle_unknown="ignore")

                onehot = encoder.fit_transform(self.apps_df[[col]].fillna("Unknown"))
                feature_parts.append(onehot.astype(np.float32))
                print(f"  {col}: {onehot.shape[1]} features")

        # Combine all features
        features = np.hstack(feature_parts)
        print(f"Total features: {features.shape[1]} dims")

        return torch.FloatTensor(features).to(device)

    def _create_adjacency_matrix(self):
        """Create adjacency matrix"""
        num_apps = len(self.apps_df)
        adj = np.zeros((num_apps, num_apps), dtype=np.float32)

        # Add edges from links
        for _, row in self.links_df.iterrows():
            src = row["source"]
            tgt = row["target"]
            weight = row["weight"]

            if src in self.app_to_idx and tgt in self.app_to_idx:
                src_idx = self.app_to_idx[src]
                tgt_idx = self.app_to_idx[tgt]
                adj[src_idx, tgt_idx] = weight
                adj[tgt_idx, src_idx] = weight  # Make symmetric

        # Add self-loops
        for i in range(num_apps):
            adj[i, i] = 1.0

        # Normalize (simple row normalization)
        row_sums = adj.sum(axis=1, keepdims=True)
        row_sums[row_sums == 0] = 1  # Avoid division by zero
        adj = adj / row_sums

        print(f"Adjacency matrix: {num_apps}x{num_apps}")
        return torch.FloatTensor(adj).to(device)


class CleanTrainer:
    """Clean trainer - simple and effective"""

    def __init__(self, model, data_processor):
        self.model = model.to(device)
        self.data_processor = data_processor

        self.optimizer = torch.optim.AdamW(
            model.parameters(), lr=0.0005, weight_decay=1e-4  # Reduced learning rate
        )
        # More aggressive learning rate scheduling
        self.scheduler = torch.optim.lr_scheduler.ReduceLROnPlateau(
            self.optimizer, patience=5, factor=0.5, min_lr=1e-6
        )

        # TensorBoard setup
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        self.writer = SummaryWriter(f"runs/gcn_training_{timestamp}")
        self.step_count = 0

        # Create visualization folder
        self.viz_folder = f"si_visualizations_{timestamp}"
        os.makedirs(self.viz_folder, exist_ok=True)
        print(f"📊 SI visualizations will be saved to: {self.viz_folder}/")
        
        # Early stopping
        self.best_val_acc = 0
        self.patience_counter = 0
        self.early_stop_patience = 10

        # We'll create t-SNE dynamically for each visualization to handle varying graph sizes

    def create_subgraph(self, app_names):
        """Create subgraph for given apps"""
        # Get indices
        indices = []
        for app in app_names:
            if app in self.data_processor.app_to_idx:
                indices.append(self.data_processor.app_to_idx[app])
            else:
                indices.append(0)  # Fallback

        indices = torch.LongTensor(indices).to(device)

        # Extract features
        features = self.data_processor.features[indices]  # [num_nodes, feature_dim]

        # Extract subgraph adjacency
        adj = self.data_processor.adj_matrix[indices][
            :, indices
        ]  # [num_nodes, num_nodes]

        return features, adj, indices

    def train_step(self, samples):
        """Single training step on multiple samples"""
        self.model.train()

        total_loss = 0
        total_correct = 0
        total_samples = 0

        # Track prediction confidence for tensorboard
        prediction_confidences = []
        target_confidences = []

        # Process samples one by one (this is fine - not a batch loop)
        for sample in samples:
            existing_apps = sample.get("apps", [])
            targets = sample.get("training_targets", [])

            if not existing_apps or not targets:
                continue

            # Get a target
            target_app = None
            for target_info in targets:
                if isinstance(target_info, dict):
                    target_app = target_info.get("app")
                else:
                    target_app = target_info

                if target_app and target_app in self.data_processor.app_to_idx:
                    break

            if not target_app:
                continue

            # Create subgraph
            features, adj, existing_indices = self.create_subgraph(existing_apps)
            target_idx = self.data_processor.app_to_idx[target_app]

            # Forward pass
            if scaler:
                with torch.cuda.amp.autocast():
                    logits = self.model(features, adj)  # [num_apps]

                    # Mask existing apps
                    logits[existing_indices] = -float("inf")

                    # Loss
                    target_tensor = torch.tensor(target_idx, device=device)
                    loss = F.cross_entropy(
                        logits.unsqueeze(0), target_tensor.unsqueeze(0)
                    )
            else:
                logits = self.model(features, adj)
                logits[existing_indices] = -float("inf")
                target_tensor = torch.tensor(target_idx, device=device)
                loss = F.cross_entropy(logits.unsqueeze(0), target_tensor.unsqueeze(0))

            # Backward
            self.optimizer.zero_grad()
            if scaler:
                scaler.scale(loss).backward()
                scaler.step(self.optimizer)
                scaler.update()
            else:
                loss.backward()
                self.optimizer.step()

            # Stats
            with torch.no_grad():
                probs = F.softmax(logits, dim=0)
                pred = torch.argmax(logits).item()
                correct = 1 if pred == target_idx else 0

                # Track confidences for visualization
                pred_confidence = probs[pred].item()
                target_confidence = probs[target_idx].item()
                prediction_confidences.append(pred_confidence)
                target_confidences.append(target_confidence)

            total_loss += loss.item()
            total_correct += correct
            total_samples += 1

            # Log individual sample metrics
            if total_samples % 20 == 0:  # Every 20 samples
                self.writer.add_scalar(
                    "Training/Sample_Loss", loss.item(), self.step_count
                )
                self.writer.add_scalar(
                    "Training/Prediction_Confidence", pred_confidence, self.step_count
                )
                self.writer.add_scalar(
                    "Training/Target_Confidence", target_confidence, self.step_count
                )
                self.step_count += 1

        if total_samples == 0:
            return 0, 0, {}

        # Calculate batch statistics
        avg_loss = total_loss / total_samples
        avg_acc = total_correct / total_samples

        # Create confidence distribution for tensorboard
        stats = {
            "avg_pred_confidence": (
                np.mean(prediction_confidences) if prediction_confidences else 0
            ),
            "avg_target_confidence": (
                np.mean(target_confidences) if target_confidences else 0
            ),
            "confidence_gap": (
                np.mean(prediction_confidences) - np.mean(target_confidences)
                if prediction_confidences and target_confidences
                else 0
            ),
        }

        return avg_loss, avg_acc, stats

    def validate(self, samples, epoch=0):
        """Validation with tensorboard logging - privileging SIs with 25-30 apps"""
        self.model.eval()

        correct = 0
        total = 0
        val_losses = []
        top5_correct = 0
        improvements = []  # Track interoperability improvements

        # Filter samples to only include SIs with 25-30 apps
        filtered_samples = []
        for sample in samples:
            existing_apps = sample.get("apps", [])
            if 25 <= len(existing_apps) <= 30:
                filtered_samples.append(sample)

        print(
            f"Validation: Using {len(filtered_samples)} SIs with 25-30 apps (from {len(samples)} total)"
        )

        with torch.no_grad():
            for sample in filtered_samples:  # Use all filtered validation samples
                existing_apps = sample.get("apps", [])
                targets = sample.get("training_targets", [])

                if not existing_apps or not targets:
                    continue

                # Get target
                target_app = None
                for target_info in targets:
                    if isinstance(target_info, dict):
                        target_app = target_info.get("app")
                    else:
                        target_app = target_info

                    if target_app and target_app in self.data_processor.app_to_idx:
                        break

                if not target_app:
                    continue

                # Create subgraph
                features, adj, existing_indices = self.create_subgraph(existing_apps)
                target_idx = self.data_processor.app_to_idx[target_app]

                # Forward
                logits = self.model(features, adj)
                logits_masked = logits.clone()
                logits_masked[existing_indices] = -float("inf")

                # Calculate validation loss
                target_tensor = torch.tensor(target_idx, device=device)
                val_loss = F.cross_entropy(
                    logits_masked.unsqueeze(0), target_tensor.unsqueeze(0)
                )
                val_losses.append(val_loss.item())

                # Top-1 accuracy
                pred = torch.argmax(logits_masked).item()
                if pred == target_idx:
                    correct += 1

                # Top-5 accuracy
                top5_preds = torch.topk(logits_masked, min(5, len(logits_masked)))[1]
                if target_idx in top5_preds:
                    top5_correct += 1

                # Calculate interoperability improvement for TensorBoard
                predicted_app_name = self.data_processor.app_names[pred]
                improvement = self.calculate_interoperability_improvement(
                    existing_apps, predicted_app_name
                )
                improvements.append(improvement)

                total += 1

                # Create visualization for first 3 samples every 5 epochs
                if total <= 3 and epoch % 5 == 0:
                    pred_confidence = F.softmax(logits_masked, dim=0)[pred].item()

                    self.visualize_si_prediction(
                        epoch=epoch,
                        sample_idx=total - 1,
                        existing_apps=existing_apps,
                        target_app=target_app,
                        predicted_app=predicted_app_name,
                        prediction_confidence=pred_confidence,
                    )

        if total == 0:
            return 0, {}

        accuracy = correct / total
        top5_accuracy = top5_correct / total
        avg_val_loss = np.mean(val_losses) if val_losses else 0

        # Calculate average improvement from collected improvement scores
        avg_improvement = np.mean(improvements) if improvements else 0

        # Log validation metrics in organized sections
        self.writer.add_scalar("Validation/Accuracy", accuracy, epoch)
        self.writer.add_scalar("Validation/Improvement", avg_improvement, epoch)

        return accuracy, {"top5_accuracy": top5_accuracy, "val_loss": avg_val_loss}

    def log_model_architecture(self, model, sample_input_features, sample_adj):
        """Log model architecture to tensorboard"""
        try:
            # Log model graph
            self.writer.add_graph(model, (sample_input_features, sample_adj))

            # Log model parameters histogram
            for name, param in model.named_parameters():
                self.writer.add_histogram(f"Parameters/{name}", param, 0)

            print("Model architecture logged to TensorBoard")
        except Exception as e:
            print(f"Could not log model graph: {e}")

    def log_epoch_metrics(self, epoch, train_loss, train_acc, val_acc, lr, stats):
        """Log epoch-level metrics organized by Training and Validation sections"""
        # Training section metrics
        self.writer.add_scalar("Training/Loss", train_loss, epoch)
        self.writer.add_scalar("Training/Accuracy", train_acc, epoch)

        # System metrics
        self.writer.add_scalar("System/Learning_Rate", lr, epoch)

        # Confidence metrics (additional training insights)
        if stats:
            self.writer.add_scalar(
                "Training/Avg_Prediction_Confidence",
                stats.get("avg_pred_confidence", 0),
                epoch,
            )
            self.writer.add_scalar(
                "Training/Avg_Target_Confidence",
                stats.get("avg_target_confidence", 0),
                epoch,
            )
            self.writer.add_scalar(
                "Training/Confidence_Gap", stats.get("confidence_gap", 0), epoch
            )

        # GPU memory usage
        if device.type == "cuda":
            memory_used = torch.cuda.memory_allocated() / 1e9  # GB
            memory_cached = torch.cuda.memory_reserved() / 1e9  # GB
            self.writer.add_scalar("System/GPU_Memory_Used_GB", memory_used, epoch)
            self.writer.add_scalar("System/GPU_Memory_Cached_GB", memory_cached, epoch)

    def calculate_interoperability_improvement(self, existing_apps, predicted_app):
        """Calculate interoperability improvement from adding predicted app to SI"""
        try:
            from interoperability_scoring import calculate_apps_interoperability_scores

            # Current SI interoperability
            current_si_df = self.data_processor.apps_df[
                self.data_processor.apps_df["nom_application"].isin(existing_apps)
            ]
            current_scores = calculate_apps_interoperability_scores(current_si_df)
            current_interop = current_scores.get("score_global", 0)

            # Enhanced SI interoperability (with predicted app)
            if predicted_app in self.data_processor.app_to_idx:
                enhanced_si_df = self.data_processor.apps_df[
                    self.data_processor.apps_df["nom_application"].isin(
                        existing_apps + [predicted_app]
                    )
                ]
                enhanced_scores = calculate_apps_interoperability_scores(enhanced_si_df)
                enhanced_interop = enhanced_scores.get("score_global", 0)
                improvement = enhanced_interop - current_interop
            else:
                improvement = 0

            return improvement
        except Exception as e:
            print(f"Error calculating improvement: {e}")
            return 0

    def calculate_app_similarity(self, app1, app2):
        """Calculate similarity between apps based on shared technologies/protocols"""
        try:
            row1 = self.data_processor.apps_df[
                self.data_processor.apps_df["nom_application"] == app1
            ].iloc[0]
            row2 = self.data_processor.apps_df[
                self.data_processor.apps_df["nom_application"] == app2
            ].iloc[0]

            similarity_score = 0

            # Check similar technologies
            tech1 = (
                str(row1.get("technologie", "")).split("|")
                if pd.notna(row1.get("technologie"))
                else []
            )
            tech2 = (
                str(row2.get("technologie", "")).split("|")
                if pd.notna(row2.get("technologie"))
                else []
            )
            tech_overlap = len(set(tech1) & set(tech2))
            if tech_overlap > 0:
                similarity_score += tech_overlap * 0.3

            # Check similar protocols
            prot1 = (
                str(row1.get("protocoles_supportes", "")).split("|")
                if pd.notna(row1.get("protocoles_supportes"))
                else []
            )
            prot2 = (
                str(row2.get("protocoles_supportes", "")).split("|")
                if pd.notna(row2.get("protocoles_supportes"))
                else []
            )
            prot_overlap = len(set(prot1) & set(prot2))
            if prot_overlap > 0:
                similarity_score += prot_overlap * 0.4

            # Check same domain
            if str(row1.get("domain", "")) == str(row2.get("domain", "")) and pd.notna(
                row1.get("domain")
            ):
                similarity_score += 0.3

            return similarity_score
        except:
            return 0

    def visualize_si_prediction(
        self,
        epoch,
        sample_idx,
        existing_apps,
        target_app,
        predicted_app,
        prediction_confidence,
    ):
        """Create clean professional SI visualization with domain-based coloring and interoperability metrics"""
        try:
            from interoperability_scoring import calculate_apps_interoperability_scores

            # Create subgraph
            features, adj, existing_indices = self.create_subgraph(existing_apps)

            # Get 2D embeddings
            if len(existing_apps) < 2:
                return  # Skip if too few nodes

            # Dynamic dimensionality reduction
            n_nodes = len(existing_apps)
            if n_nodes < 4:
                features_2d = np.random.randn(n_nodes, 2) * 2
                print(f"  Random layout for {n_nodes} nodes")
            else:
                perplexity = min(5, max(1, (n_nodes - 1) // 2))
                tsne = TSNE(
                    n_components=2,
                    random_state=epoch * 42 + sample_idx,
                    perplexity=perplexity,
                    n_iter=300,
                    learning_rate=200,
                )
                try:
                    features_2d = tsne.fit_transform(features.cpu().numpy())
                    print(f"  t-SNE layout for {n_nodes} nodes")
                except Exception as e:
                    from sklearn.decomposition import PCA

                    pca = PCA(n_components=2, random_state=epoch * 42 + sample_idx)
                    features_2d = pca.fit_transform(features.cpu().numpy())
                    print(f"  PCA layout for {n_nodes} nodes")

            # Calculate interoperability scores
            current_si_df = self.data_processor.apps_df[
                self.data_processor.apps_df["nom_application"].isin(existing_apps)
            ]
            current_scores = calculate_apps_interoperability_scores(current_si_df)
            current_interop = current_scores.get("score_global", 0)

            # Calculate improvement with predicted app
            if predicted_app in self.data_processor.app_to_idx:
                enhanced_si_df = self.data_processor.apps_df[
                    self.data_processor.apps_df["nom_application"].isin(
                        existing_apps + [predicted_app]
                    )
                ]
                enhanced_scores = calculate_apps_interoperability_scores(enhanced_si_df)
                enhanced_interop = enhanced_scores.get("score_global", 0)
                improvement = enhanced_interop - current_interop
            else:
                improvement = 0

            # CLEAN PROFESSIONAL SETUP
            plt.style.use("dark_background")
            fig, ax = plt.subplots(figsize=(14, 10), facecolor="#0a0a0a")
            ax.set_facecolor("#0a0a0a")

            # Create positions dictionary
            pos_dict = {i: features_2d[i] for i in range(len(existing_apps))}

            # Calculate margins for spacing
            all_x = [pos_dict[i][0] for i in range(len(existing_apps))]
            all_y = [pos_dict[i][1] for i in range(len(existing_apps))]
            x_margin = (max(all_x) - min(all_x)) * 0.15 if len(set(all_x)) > 1 else 2
            y_margin = (max(all_y) - min(all_y)) * 0.15 if len(set(all_y)) > 1 else 2

            # DRAW POTENTIAL LINKS (dashed red)
            for i, app1 in enumerate(existing_apps):
                for j, app2 in enumerate(existing_apps[i + 1 :], i + 1):
                    # Check if not already a severe link
                    if adj.cpu().numpy()[i, j] < 0.1:
                        similarity = self.calculate_app_similarity(app1, app2)
                        if similarity > 0.4:  # Threshold for potential links
                            ax.plot(
                                [pos_dict[i][0], pos_dict[j][0]],
                                [pos_dict[i][1], pos_dict[j][1]],
                                color="#ff4444",
                                alpha=min(similarity / 2, 0.7),
                                linewidth=similarity * 1.5,
                                linestyle="--",
                                zorder=1,
                            )

            # DRAW SEVERE LINKS (solid green)
            adj_np = adj.cpu().numpy()
            severe_links_drawn = False
            for i in range(len(existing_apps)):
                for j in range(i + 1, len(existing_apps)):
                    if adj_np[i, j] > 0.1:
                        ax.plot(
                            [pos_dict[i][0], pos_dict[j][0]],
                            [pos_dict[i][1], pos_dict[j][1]],
                            color="#00cc44",
                            alpha=min(adj_np[i, j], 0.9),
                            linewidth=adj_np[i, j] * 3,
                            linestyle="-",
                            zorder=2,
                        )
                        severe_links_drawn = True

            # DOMAIN-BASED NODE COLORS
            domain_colors = {
                "educational": "#1f77b4",  # Blue
                "business_enterprise": "#ff7f0e",  # Orange
                "technical_development": "#2ca02c",  # Green
                "library_research": "#d62728",  # Red
                "financial_admin": "#9467bd",  # Purple
                "mixed": "#8c564b",  # Brown
                "unknown": "#7f7f7f",  # Gray
            }

            # Get domain colors for existing apps
            node_colors = []
            for app in existing_apps:
                app_row = self.data_processor.apps_df[
                    self.data_processor.apps_df["nom_application"] == app
                ]
                if not app_row.empty:
                    domain = str(app_row.iloc[0].get("domain", "unknown")).lower()
                    node_colors.append(
                        domain_colors.get(domain, domain_colors["unknown"])
                    )
                else:
                    node_colors.append(domain_colors["unknown"])

            # DRAW EXISTING NODES (colored by domain)
            existing_x = [pos_dict[i][0] for i in range(len(existing_apps))]
            existing_y = [pos_dict[i][1] for i in range(len(existing_apps))]
            scatter = ax.scatter(
                existing_x,
                existing_y,
                c=node_colors,
                s=400,
                alpha=0.8,
                edgecolors="#ffffff",
                linewidth=2,
                marker="o",
                zorder=3,
            )

            # ESTIMATE AND DRAW PREDICTED APP (professional hexagon)
            pred_x, pred_y = np.mean(existing_x), np.mean(existing_y)
            if predicted_app in self.data_processor.app_to_idx:
                pred_idx = self.data_processor.app_to_idx[predicted_app]

                # Weighted position based on connections
                total_weight = 0
                pred_x, pred_y = 0, 0

                for i, app in enumerate(existing_apps):
                    if app in self.data_processor.app_to_idx:
                        app_idx = self.data_processor.app_to_idx[app]
                        severe_weight = self.data_processor.adj_matrix[
                            pred_idx, app_idx
                        ].item()
                        potential_weight = (
                            self.calculate_app_similarity(predicted_app, app) / 2
                        )

                        connection_weight = severe_weight + potential_weight
                        if connection_weight > 0:
                            pred_x += pos_dict[i][0] * connection_weight
                            pred_y += pos_dict[i][1] * connection_weight
                            total_weight += connection_weight

                if total_weight > 0:
                    pred_x /= total_weight
                    pred_y /= total_weight
                else:
                    pred_x = np.mean(existing_x) + np.random.normal(0, 0.3)
                    pred_y = np.mean(existing_y) + np.random.normal(0, 0.3)

            # Draw prediction as professional hexagon
            ax.scatter(
                [pred_x],
                [pred_y],
                c="#ffaa00",
                s=600,
                alpha=0.9,
                edgecolors="#ffffff",
                linewidth=3,
                marker="h",
                zorder=5,
            )

            # DRAW TARGET APP if different (green diamond)
            target_x, target_y = None, None
            if (
                target_app != predicted_app
                and target_app in self.data_processor.app_to_idx
            ):
                target_idx = self.data_processor.app_to_idx[target_app]

                # Weighted position for target
                total_weight = 0
                target_x, target_y = 0, 0

                for i, app in enumerate(existing_apps):
                    if app in self.data_processor.app_to_idx:
                        app_idx = self.data_processor.app_to_idx[app]
                        severe_weight = self.data_processor.adj_matrix[
                            target_idx, app_idx
                        ].item()
                        potential_weight = (
                            self.calculate_app_similarity(target_app, app) / 2
                        )

                        connection_weight = severe_weight + potential_weight
                        if connection_weight > 0:
                            target_x += pos_dict[i][0] * connection_weight
                            target_y += pos_dict[i][1] * connection_weight
                            total_weight += connection_weight

                if total_weight > 0:
                    target_x /= total_weight
                    target_y /= total_weight
                else:
                    target_x = np.mean(existing_x) + np.random.normal(0, 0.3)
                    target_y = np.mean(existing_y) + np.random.normal(0, 0.3)

                ax.scatter(
                    [target_x],
                    [target_y],
                    c="#00ff88",
                    s=500,
                    alpha=0.9,
                    edgecolors="#ffffff",
                    linewidth=3,
                    marker="D",
                    zorder=5,
                )

            # ADD CLEAN NODE LABELS
            for i, app_name in enumerate(existing_apps):
                display_name = app_name[:10] + "..." if len(app_name) > 10 else app_name
                ax.annotate(
                    display_name,
                    pos_dict[i],
                    xytext=(8, 8),
                    textcoords="offset points",
                    fontsize=9,
                    color="#ffffff",
                    fontweight="bold",
                    bbox=dict(
                        boxstyle="round,pad=0.3",
                        facecolor="#1a1a1a",
                        edgecolor="white",
                        alpha=0.9,
                        linewidth=1,
                    ),
                )

            # PROFESSIONAL STYLING
            ax.set_xlim(min(all_x) - x_margin, max(all_x) + x_margin)
            ax.set_ylim(min(all_y) - y_margin, max(all_y) + y_margin)

            # Clean title with key metrics
            correct_status = "CORRECT" if predicted_app == target_app else "INCORRECT"
            ax.set_title(
                f"SI Network Analysis - Epoch {epoch+1} - {correct_status}\n"
                f"SI Size: {n_nodes} apps | Interoperability: {current_interop:.2f}/5.0 | "
                f"Improvement: {improvement:+.2f}",
                fontsize=14,
                fontweight="bold",
                color="#ffffff",
                pad=20,
            )

            # CLEAN LEGEND SETUP
            # Main legend for nodes and predictions
            legend_elements = []

            # Add domain legend
            unique_domains = set()
            for app in existing_apps:
                app_row = self.data_processor.apps_df[
                    self.data_processor.apps_df["nom_application"] == app
                ]
                if not app_row.empty:
                    domain = str(app_row.iloc[0].get("domain", "unknown")).lower()
                    unique_domains.add(domain)

            for domain in sorted(unique_domains):
                if domain in domain_colors:
                    legend_elements.append(
                        plt.Line2D(
                            [0],
                            [0],
                            marker="o",
                            color="w",
                            markerfacecolor=domain_colors[domain],
                            markersize=10,
                            label=domain.replace("_", " ").title(),
                        )
                    )

            # Add prediction elements
            legend_elements.append(
                plt.Line2D(
                    [0],
                    [0],
                    marker="h",
                    color="w",
                    markerfacecolor="#ffaa00",
                    markersize=12,
                    label=f"Predicted: {predicted_app[:15]}",
                )
            )

            if target_x is not None:
                legend_elements.append(
                    plt.Line2D(
                        [0],
                        [0],
                        marker="D",
                        color="w",
                        markerfacecolor="#00ff88",
                        markersize=10,
                        label=f"Target: {target_app[:15]}",
                    )
                )

            # Create main legend
            legend1 = ax.legend(
                handles=legend_elements,
                loc="upper left",
                bbox_to_anchor=(1.02, 1),
                frameon=True,
                fancybox=True,
                shadow=True,
                facecolor="#1a1a1a",
                edgecolor="#ffffff",
                fontsize=9,
            )
            legend1.set_title("Applications", prop={"weight": "bold", "size": 10})
            legend1.get_title().set_color("#ffffff")
            for text in legend1.get_texts():
                text.set_color("#ffffff")

            # Links legend
            link_elements = []
            if severe_links_drawn:
                link_elements.append(
                    plt.Line2D(
                        [0], [0], color="#00cc44", linewidth=3, label="Links (green)"
                    )
                )
            link_elements.append(
                plt.Line2D(
                    [0],
                    [0],
                    color="#ff4444",
                    linewidth=2,
                    linestyle="--",
                    label="Potential Links (red)",
                )
            )

            if link_elements:
                legend2 = ax.legend(
                    handles=link_elements,
                    loc="upper left",
                    bbox_to_anchor=(1.02, 0.5),
                    frameon=True,
                    fancybox=True,
                    shadow=True,
                    facecolor="#1a1a1a",
                    edgecolor="#ffffff",
                    fontsize=9,
                )
                legend2.set_title("Connections", prop={"weight": "bold", "size": 10})
                legend2.get_title().set_color("#ffffff")
                for text in legend2.get_texts():
                    text.set_color("#ffffff")
                ax.add_artist(legend1)  # Add back the first legend

            # Clean grid and axes
            ax.grid(True, alpha=0.2, color="#444444", linestyle="-", linewidth=0.5)
            ax.set_xlabel("Feature Space Dimension 1", fontsize=11, color="#ffffff")
            ax.set_ylabel("Feature Space Dimension 2", fontsize=11, color="#ffffff")

            # Remove ticks for cleaner look
            ax.set_xticks([])
            ax.set_yticks([])

            # Clean border
            for spine in ax.spines.values():
                spine.set_color("#ffffff")
                spine.set_linewidth(1)

            # Save with high quality
            filename = f"{self.viz_folder}/epoch_{epoch+1:02d}_si_{sample_idx+1:03d}_interop_{current_interop:.2f}.png"
            plt.tight_layout()
            plt.savefig(
                filename,
                dpi=200,
                bbox_inches="tight",
                facecolor="#0a0a0a",
                edgecolor="none",
                transparent=False,
            )
            plt.close()

            # Log to tensorboard
            try:
                img = plt.imread(filename)
                if len(img.shape) == 3:
                    self.writer.add_image(
                        f"SI_Networks/Epoch_{epoch+1}_Sample_{sample_idx+1}",
                        img.transpose(2, 0, 1),
                        epoch,
                    )
            except Exception as e:
                print(f"Could not log image to tensorboard: {e}")

            print(
                f"  Created SI viz: {filename.split('/')[-1]} | Interop: {current_interop:.2f} | Improvement: {improvement:+.2f}"
            )

        except Exception as e:
            print(f"Warning: Could not create SI visualization: {e}")

    def close(self):
        """Close tensorboard writer"""
        self.writer.close()


def load_samples():
    """Load training samples"""
    with open("clean_data/si_samples/all_samples_with_targets.json", "r") as f:
        samples = json.load(f)

    print(f"Loaded {len(samples)} samples")
    return samples


def main():
    """Clean main training loop"""
    print("=== CLEAN GPU GCN TRAINING ===")

    # Load data
    data_processor = CleanDataProcessor()

    # Create model
    feature_dim = data_processor.features.shape[1]
    num_apps = len(data_processor.app_names)

    model = CleanGCNClassifier(feature_dim, num_apps, hidden_dim=256)

    print(f"Model params: {sum(p.numel() for p in model.parameters()):,}")

    # Load samples
    samples = load_samples()
    random.shuffle(samples)

    train_size = int(0.8 * len(samples))
    train_samples = samples[:train_size]
    val_samples = samples[train_size:]

    print(f"Train: {len(train_samples)}, Val: {len(val_samples)}")

    # Create trainer
    trainer = CleanTrainer(model, data_processor)

    # Log model architecture (sample input)
    sample_features = data_processor.features[:5]  # First 5 nodes
    sample_adj = data_processor.adj_matrix[:5, :5]  # 5x5 adjacency
    trainer.log_model_architecture(model, sample_features, sample_adj)

    print(f"\n🔥 TensorBoard: Run 'tensorboard --logdir=runs' to view training!")
    print(f"🔥 Then open: http://localhost:6006")

    # Training loop
    best_acc = 0
    batch_size = 128  # Process samples in batches

    for epoch in range(100):
        # Check for early stopping
        if trainer.patience_counter >= trainer.early_stop_patience:
            print(f"🛑 Early stopping after {epoch} epochs (no improvement for {trainer.early_stop_patience} epochs)")
            break
        epoch_start = time.time()
        print(f"\nEpoch {epoch+1}/20")

        # Training
        total_loss = 0
        total_acc = 0
        num_batches = 0
        all_stats = {
            "avg_pred_confidence": [],
            "avg_target_confidence": [],
            "confidence_gap": [],
        }

        # Process in batches (NOT vectorized batches - just chunks of samples)
        for i in range(0, len(train_samples), batch_size):
            batch = train_samples[i : i + batch_size]
            loss, acc, stats = trainer.train_step(batch)

            if loss > 0:  # Valid batch
                total_loss += loss
                total_acc += acc
                num_batches += 1

                # Aggregate stats
                for key in all_stats:
                    if key in stats and stats[key] is not None:
                        all_stats[key].append(stats[key])

        avg_loss = total_loss / max(num_batches, 1)
        avg_acc = total_acc / max(num_batches, 1)

        # Average the statistics
        epoch_stats = {}
        for key in all_stats:
            if all_stats[key]:
                epoch_stats[key] = np.mean(all_stats[key])

        # Validation
        val_acc, val_stats = trainer.validate(val_samples, epoch)

        # Current learning rate
        current_lr = trainer.optimizer.param_groups[0]["lr"]

        # Log everything to tensorboard
        trainer.log_epoch_metrics(
            epoch, avg_loss, avg_acc, val_acc, current_lr, epoch_stats
        )

        epoch_time = time.time() - epoch_start

        print(f"Loss: {avg_loss:.4f}, Train Acc: {avg_acc:.4f}, Val Acc: {val_acc:.4f}")
        print(
            f"Top-5 Val Acc: {val_stats.get('top5_accuracy', 0):.4f}, Time: {epoch_time:.2f}s"
        )
        if epoch_stats.get("confidence_gap"):
            print(f"Confidence Gap: {epoch_stats['confidence_gap']:.4f}")

        # Save best and update early stopping
        if val_acc > best_acc:
            best_acc = val_acc
            trainer.best_val_acc = val_acc
            trainer.patience_counter = 0  # Reset patience counter
            torch.save(
                {
                    "model_state_dict": model.state_dict(),
                    "optimizer_state_dict": trainer.optimizer.state_dict(),
                    "epoch": epoch,
                    "accuracy": val_acc,
                    "loss": avg_loss,
                },
                "best_clean_gcn.pth",
            )
            print(f"🎯 New best: {val_acc:.4f}")
        else:
            trainer.patience_counter += 1
            print(f"⏳ No improvement for {trainer.patience_counter}/{trainer.early_stop_patience} epochs")

        trainer.scheduler.step(val_acc)

        # Log parameter histograms every 5 epochs
        if (epoch + 1) % 5 == 0:
            for name, param in model.named_parameters():
                trainer.writer.add_histogram(f"Parameters/{name}", param, epoch)

    # Close tensorboard writer
    trainer.close()

    print(f"\n✅ Training completed!")
    print(f"🏆 Best accuracy: {best_acc:.4f}")
    print(f"📊 View results: tensorboard --logdir=runs")


if __name__ == "__main__":
    main()
