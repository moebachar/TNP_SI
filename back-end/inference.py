"""
GCN Inference System for SI Recommendations
Production-ready inference with unseen app handling
"""

import pandas as pd
import numpy as np
import torch
import torch.nn.functional as F
import json
import warnings
from train_clean_gpu import SimpleNodeEncoder, SimpleGCN, CleanGCNClassifier, CleanDataProcessor

warnings.filterwarnings("ignore")

# GPU setup
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")


class GCNInferenceEngine:
    """Production inference engine for GCN model"""
    
    def __init__(self, model_path="best_clean_gcn.pth"):
        print(f"🔧 Initializing GCN Inference Engine...")
        print(f"📱 Device: {device}")
        
        # Use the same data processor from training
        self.data_processor = CleanDataProcessor()
        
        # Store the encoders for production use
        self._fit_encoders()
        
        # Load trained model
        self.model = self._load_model(model_path)
        
        print(f"✅ Inference engine ready!")
    
    def _fit_encoders(self):
        """Fit encoders on reference training data and store them"""
        print("🔧 Fitting feature encoders...")
        
        from sklearn.preprocessing import MultiLabelBinarizer, OneHotEncoder
        
        self.data_processor.encoders = {}
        
        # Multi-hot encoders
        multi_cols = ["technologie", "protocoles_supportes", "formats_donnees_supportes"]
        for col in multi_cols:
            feature_lists = []
            for val in self.data_processor.apps_df[col].fillna(""):
                if val and str(val) != "nan":
                    items = [x.strip() for x in str(val).split("|") if x.strip()]
                    feature_lists.append(items)
                else:
                    feature_lists.append([])
            
            mlb = MultiLabelBinarizer()
            mlb.fit(feature_lists)
            self.data_processor.encoders[col] = mlb
            print(f"  {col}: {len(mlb.classes_)} unique values")
        
        # One-hot encoders
        onehot_cols = ["environnement", "type_application"]
        for col in onehot_cols:
            if col in self.data_processor.apps_df.columns:
                try:
                    encoder = OneHotEncoder(sparse_output=False, handle_unknown="ignore")
                except:
                    encoder = OneHotEncoder(sparse=False, handle_unknown="ignore")
                
                encoder.fit(self.data_processor.apps_df[[col]].fillna("Unknown"))
                self.data_processor.encoders[col] = encoder
                print(f"  {col}: {len(encoder.categories_[0])} categories")
    
    def _load_model(self, model_path):
        """Load the trained GCN model"""
        print(f"📥 Loading model from {model_path}...")
        
        checkpoint = torch.load(model_path, map_location=device)
        
        # Get dimensions from data processor
        feature_dim = self.data_processor.features.shape[1]
        num_apps = len(self.data_processor.app_names)
        
        model = CleanGCNClassifier(feature_dim, num_apps, hidden_dim=256)
        model.load_state_dict(checkpoint["model_state_dict"])
        model.to(device)
        model.eval()
        
        print(f"📊 Model loaded: {feature_dim} features → {num_apps} apps")
        print(f"🎯 Training accuracy: {checkpoint.get('accuracy', 'N/A')}")
        
        return model
    
    def _encode_si_apps(self, si_apps_df):
        """
        Encode apps from SI using the same encoding as training
        All apps are treated equally regardless of known/unknown status
        """
        print(f"🔧 Encoding {len(si_apps_df)} SI apps...")
        
        # Use the same feature encoding as training
        feature_parts = []
        
        # Multi-hot features
        multi_cols = ["technologie", "protocoles_supportes", "formats_donnees_supportes"]
        for col in multi_cols:
            feature_lists = []
            for val in si_apps_df[col].fillna(""):
                if val and str(val) != "nan":
                    items = [x.strip() for x in str(val).split("|") if x.strip()]
                    feature_lists.append(items)
                else:
                    feature_lists.append([])
            
            # Use the fitted encoder from training data
            multi_hot = self.data_processor.encoders[col].transform(feature_lists)
            feature_parts.append(multi_hot.astype(np.float32))
        
        # One-hot features
        onehot_cols = ["environnement", "type_application"]
        for col in onehot_cols:
            if col in self.data_processor.encoders:
                onehot = self.data_processor.encoders[col].transform(si_apps_df[[col]].fillna("Unknown"))
                feature_parts.append(onehot.astype(np.float32))
        
        # Combine features
        features = np.hstack(feature_parts)
        return torch.FloatTensor(features).to(device)
    
    def _create_si_adjacency(self, si_apps_df, si_links_df):
        """Create adjacency matrix for the SI"""
        num_si_apps = len(si_apps_df)
        si_adj = torch.zeros(num_si_apps, num_si_apps).to(device)
        
        # Create app name to index mapping for SI
        si_app_names = si_apps_df["nom_application"].tolist()
        si_name_to_idx = {name: idx for idx, name in enumerate(si_app_names)}
        
        # Add self-loops
        for i in range(num_si_apps):
            si_adj[i, i] = 1.0
        
        # Add links from si_links_df
        for _, link in si_links_df.iterrows():
            src_name = link["source"]
            tgt_name = link["target"]
            weight = link.get("weight", 1.0)
            
            if src_name in si_name_to_idx and tgt_name in si_name_to_idx:
                src_idx = si_name_to_idx[src_name]
                tgt_idx = si_name_to_idx[tgt_name]
                si_adj[src_idx, tgt_idx] = weight
                si_adj[tgt_idx, src_idx] = weight  # Symmetric
        
        # Normalize adjacency matrix
        row_sums = si_adj.sum(dim=1, keepdim=True)
        row_sums = torch.clamp(row_sums, min=1e-8)
        si_adj = si_adj / row_sums
        
        return si_adj
    
    def predict_next_app(self, si_apps_df, si_links_df, top_k=5):
        """
        Predict next app for SI given apps and links dataframes
        
        Args:
            si_apps_df: DataFrame with SI applications (same format as training data)
            si_links_df: DataFrame with SI links (columns: source, target, weight)
            top_k: Number of top recommendations to return
            
        Returns:
            List of tuples: [(app_name, confidence_score), ...]
        """
        print(f"🔮 Predicting next app for SI with {len(si_apps_df)} apps, {len(si_links_df)} links...")
        
        with torch.no_grad():
            # Encode SI apps using same method as training
            si_features = self._encode_si_apps(si_apps_df)
            
            # Create SI adjacency matrix
            si_adj = self._create_si_adjacency(si_apps_df, si_links_df)
            
            # Forward pass
            logits = self.model(si_features, si_adj)
            
            # Get SI app names for masking
            si_app_names = set(si_apps_df["nom_application"].tolist())
            
            # Mask existing SI apps from predictions
            logits_masked = logits.clone()
            for app_name in si_app_names:
                if app_name in self.data_processor.app_to_idx:
                    app_idx = self.data_processor.app_to_idx[app_name]
                    if app_idx < len(logits_masked):
                        logits_masked[app_idx] = -float("inf")
            
            # Get probabilities
            probs = F.softmax(logits_masked, dim=0)
            
            # Get top-k predictions
            top_probs, top_indices = torch.topk(probs, min(top_k, len(probs)))
            
            recommendations = []
            for prob, idx in zip(top_probs.cpu().numpy(), top_indices.cpu().numpy()):
                app_name = self.data_processor.app_names[idx]
                recommendations.append((app_name, float(prob)))
            
            print(f"✅ Generated {len(recommendations)} recommendations")
            return recommendations


def test_inference_with_large_sis():
    """Test inference system with SIs having 25-45 apps"""
    print("\n" + "="*60)
    print("🧪 TESTING INFERENCE SYSTEM - LARGE SIS (25-45 apps)")
    print("="*60)
    
    # Initialize inference engine
    inference_engine = GCNInferenceEngine()
    
    # Load test samples
    with open("clean_data/si_samples/all_samples_with_targets.json", "r") as f:
        all_samples = json.load(f)
    
    # Filter for large SIs (25-45 apps)
    large_samples = []
    for sample in all_samples:
        apps = sample.get("apps", [])
        if 25 <= len(apps) <= 45:
            large_samples.append(sample)
    
    print(f"🔍 Found {len(large_samples)} large SIs (25-45 apps) out of {len(all_samples)} total samples")
    
    # Take first 10 for testing
    test_samples = large_samples[:10]
    
    # Load reference data
    reference_apps_df = pd.read_csv("clean_data/apps_with_domains.csv")
    reference_links_df = pd.read_csv("clean_data/links.csv")
    
    correct_predictions = 0
    total_predictions = 0
    
    print(f"\n🔍 Testing on {len(test_samples)} large SIs...")
    
    for i, sample in enumerate(test_samples):
        print(f"\n--- Sample {i+1}/{len(test_samples)} ---")
        
        # Get SI apps
        si_app_names = sample.get("apps", [])
        targets = sample.get("training_targets", [])
        
        if not si_app_names or not targets:
            print("❌ Skipping sample: missing apps or targets")
            continue
        
        # Create SI apps dataframe - only use known apps for testing
        si_apps_df = reference_apps_df[
            reference_apps_df["nom_application"].isin(si_app_names)
        ].copy()
        
        # Check coverage
        known_apps = set(si_apps_df["nom_application"].tolist())
        unseen_apps = set(si_app_names) - known_apps
        
        if unseen_apps:
            print(f"📝 Skipping {len(unseen_apps)} unseen apps: {list(unseen_apps)[:3]}...")
        
        # Create SI links dataframe
        si_links_df = reference_links_df[
            (reference_links_df["source"].isin(si_app_names)) &
            (reference_links_df["target"].isin(si_app_names))
        ].copy()
        
        if len(si_apps_df) < 10:  # Skip if too few known apps
            print(f"❌ Skipping: only {len(si_apps_df)} known apps")
            continue
        
        print(f"📊 SI: {len(si_apps_df)} known apps, {len(si_links_df)} links")
        print(f"🎯 Expected targets: {targets[:3]}...")
        
        # Make prediction
        try:
            recommendations = inference_engine.predict_next_app(
                si_apps_df, si_links_df, top_k=5
            )
            
            if recommendations:
                print("🔮 Top predictions:")
                for j, (app_name, confidence) in enumerate(recommendations[:3]):
                    print(f"  {j+1}. {app_name} ({confidence:.3f})")
                
                # Check if any target is in top-3 predictions
                top_3_apps = [rec[0] for rec in recommendations[:3]]
                target_found = False
                for target in targets:
                    if isinstance(target, dict):
                        target_app = target.get("app", target)
                    else:
                        target_app = target
                    
                    if target_app in top_3_apps:
                        print(f"✅ Target '{target_app}' found in top-3!")
                        correct_predictions += 1
                        target_found = True
                        break
                
                if not target_found:
                    print("❌ No targets found in top-3")
                
                total_predictions += 1
            else:
                print("❌ No predictions generated")
                
        except Exception as e:
            print(f"❌ Error during prediction: {e}")
            import traceback
            traceback.print_exc()
    
    # Final results
    print(f"\n{'='*60}")
    print(f"🏆 FINAL RESULTS - LARGE SIS")
    print(f"{'='*60}")
    if total_predictions > 0:
        accuracy = correct_predictions / total_predictions
        print(f"✅ Accuracy (target in top-3): {accuracy:.3f} ({correct_predictions}/{total_predictions})")
    else:
        print("❌ No valid predictions made")
    print(f"{'='*60}")


def demo_prediction():
    """Demo prediction with a custom large SI"""
    print("\n" + "="*60)
    print("🚀 DEMO PREDICTION - LARGE SI")
    print("="*60)
    
    # Initialize inference engine
    inference_engine = GCNInferenceEngine()
    
    # Load a real large SI from samples
    with open("clean_data/si_samples/all_samples_with_targets.json", "r") as f:
        all_samples = json.load(f)
    
    # Find a large SI
    large_sample = None
    for sample in all_samples:
        if 25 <= len(sample.get("apps", [])) <= 35:
            large_sample = sample
            break
    
    if large_sample:
        si_app_names = large_sample["apps"]
        targets = large_sample.get("training_targets", [])
        
        print(f"📊 Demo SI: {len(si_app_names)} apps")
        print(f"🏫 Sample apps: {', '.join(si_app_names[:5])}{'...' if len(si_app_names) > 5 else ''}")
        print(f"🎯 Expected targets: {targets[:3]}")
        
        # Load reference data
        reference_apps_df = pd.read_csv("clean_data/apps_with_domains.csv")
        reference_links_df = pd.read_csv("clean_data/links.csv")
        
        # Create SI dataframes
        si_apps_df = reference_apps_df[
            reference_apps_df["nom_application"].isin(si_app_names)
        ].copy()
        
        si_links_df = reference_links_df[
            (reference_links_df["source"].isin(si_app_names)) &
            (reference_links_df["target"].isin(si_app_names))
        ].copy()
        
        # Make prediction
        recommendations = inference_engine.predict_next_app(si_apps_df, si_links_df, top_k=10)
        
        print(f"\n🔮 TOP 10 RECOMMENDATIONS:")
        print("-" * 50)
        for i, (app_name, confidence) in enumerate(recommendations):
            marker = "🎯" if app_name in targets else "  "
            print(f"{marker}{i+1:2d}. {app_name:<30} ({confidence:.4f})")
        print("-" * 50)
        
        # Check if targets are in recommendations
        rec_apps = [rec[0] for rec in recommendations]
        found_targets = [t for t in targets if t in rec_apps]
        if found_targets:
            print(f"✅ Found {len(found_targets)} targets in top-10: {found_targets}")
        else:
            print("❌ No targets found in top-10")
    else:
        print("❌ No large SI found for demo")


if __name__ == "__main__":
    # Run demo prediction
    demo_prediction()
    
    # Run systematic tests
    test_inference_with_large_sis()