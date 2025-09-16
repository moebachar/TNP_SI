"""
SI Anomaly Detector using Isolation Forest
Identifies problematic applications that hurt SI interoperability scores
"""

import pandas as pd
import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA
import json
import pickle
from typing import Dict, List, Tuple, Optional
import warnings
warnings.filterwarnings('ignore')

from interoperability_scoring import calculate_apps_interoperability_scores


class SIAnomalyDetector:
    """
    Detects anomalous applications in Systems of Information (SI) that hurt interoperability
    """
    
    def __init__(self, contamination_rate: float = 0.15, random_state: int = 42):
        """
        Initialize the anomaly detector
        
        Args:
            contamination_rate: Expected proportion of anomalies (0.1-0.2 recommended)
            random_state: Random seed for reproducibility
        """
        self.contamination_rate = contamination_rate
        self.random_state = random_state
        self.isolation_forest = IsolationForest(
            contamination=contamination_rate,
            random_state=random_state,
            n_estimators=100
        )
        self.scaler = StandardScaler()
        self.feature_names = []
        self.is_trained = False
        
    def extract_app_features_in_si_context(self, si_apps: List[str], apps_df: pd.DataFrame) -> np.ndarray:
        """
        Extract features for each app considering its SI context
        
        Args:
            si_apps: List of application names in the SI
            apps_df: Full applications dataframe
            
        Returns:
            Feature matrix where each row represents an app in SI context
        """
        si_df = apps_df[apps_df['nom_application'].isin(si_apps)]
        
        if len(si_df) == 0:
            return np.array([])
            
        # Calculate SI-level interoperability parameters
        si_scores = calculate_apps_interoperability_scores(si_df)
        si_params = si_scores.get('parametres', {})
        
        features_list = []
        
        for _, app in si_df.iterrows():
            app_features = []
            
            # 1. App's contribution to standard formats (P1)
            standard_formats = ["JSON", "XML", "CSV", "REST", "HTTP"]
            formats = str(app.get("formats_donnees_supportes", "")).upper()
            protocols = str(app.get("protocoles_supportes", "")).upper()
            combined = formats + " " + protocols
            formats_score = sum(1 for fmt in standard_formats if fmt in combined) / len(standard_formats)
            app_features.append(formats_score)
            
            # 2. App's documentation completeness
            doc_fields = ["description_complete", "fonction", "type_application"]
            doc_score = sum(1 for field in doc_fields if pd.notna(app.get(field, None))) / len(doc_fields)
            app_features.append(doc_score)
            
            # 3. Technology alignment with SI
            app_tech = str(app.get("technologie", "")).upper()
            si_techs = si_df["technologie"].fillna("Unknown").str.upper()
            tech_alignment = (si_techs == app_tech.split()[0] if app_tech else "").sum() / len(si_df)
            app_features.append(tech_alignment)
            
            # 4. Architecture alignment with SI
            app_arch = str(app.get("architecture", "")).upper()
            si_archs = si_df["architecture"].fillna("Unknown").str.upper()
            arch_alignment = (si_archs == app_arch).sum() / len(si_df)
            app_features.append(arch_alignment)
            
            # 5. Modern architecture adoption
            modern_archs = ["SOA", "MICROSERVICES", "API", "REST", "CLOUD"]
            tech_combined = app_tech + " " + app_arch
            modern_score = sum(1 for ma in modern_archs if ma in tech_combined) / len(modern_archs)
            app_features.append(modern_score)
            
            # 6. Protocol standardization
            standard_protocols = ["HTTP", "HTTPS", "REST", "SOAP", "TCP"]
            protocol_score = sum(1 for prot in standard_protocols if prot in protocols) / len(standard_protocols)
            app_features.append(protocol_score)
            
            # 7. Database alignment with SI
            app_db = str(app.get("base_donnees", "")).upper()
            si_dbs = si_df["base_donnees"].fillna("Unknown").str.upper()
            db_alignment = (si_dbs.str.contains(app_db.split()[0] if app_db else "", na=False)).sum() / len(si_df)
            app_features.append(db_alignment)
            
            # 8. Domain coherence
            app_domain = str(app.get("sous_domaine", "")).lower()
            si_domains = si_df["sous_domaine"].fillna("unknown").str.lower()
            domain_alignment = (si_domains == app_domain).sum() / len(si_df)
            app_features.append(domain_alignment)
            
            # 9. SI-level context features
            app_features.append(si_params.get('P1_formats_standards', 0) / 100.0)
            app_features.append(si_params.get('P4_arch_homogeneity', 0) / 100.0)
            app_features.append(si_params.get('P5_modern_arch', 0) / 100.0)
            app_features.append(si_scores.get('score_global', 0) / 5.0)
            
            features_list.append(app_features)
        
        # Store feature names for interpretation
        if not self.feature_names:
            self.feature_names = [
                'formats_adoption', 'documentation_completeness', 'tech_alignment',
                'arch_alignment', 'modern_arch_score', 'protocol_standards',
                'db_alignment', 'domain_coherence', 'si_formats_global',
                'si_arch_homogeneity', 'si_modern_adoption', 'si_global_score'
            ]
        
        return np.array(features_list)
    
    def train_on_successful_sis(self, successful_sis: List[Dict], apps_df: pd.DataFrame):
        """
        Train the anomaly detector on successful SI configurations
        
        Args:
            successful_sis: List of SI configurations with high scores
            apps_df: Full applications dataframe
        """
        print(f"Training anomaly detector on {len(successful_sis)} successful SIs...")
        
        all_features = []
        
        for si in successful_sis:
            si_apps = si.get('apps', [])
            if len(si_apps) >= 2:  # Minimum SI size
                features = self.extract_app_features_in_si_context(si_apps, apps_df)
                if features.size > 0:
                    all_features.extend(features)
        
        if not all_features:
            raise ValueError("No valid training features extracted")
        
        training_matrix = np.array(all_features)
        print(f"Training matrix shape: {training_matrix.shape}")
        
        # Scale features
        training_scaled = self.scaler.fit_transform(training_matrix)
        
        # Train isolation forest
        self.isolation_forest.fit(training_scaled)
        self.is_trained = True
        
        print("Anomaly detector trained successfully!")
        
    def detect_anomalies(self, si_apps: List[str], apps_df: pd.DataFrame) -> Dict:
        """
        Detect anomalous apps in the given SI
        
        Args:
            si_apps: List of application names in the SI
            apps_df: Full applications dataframe
            
        Returns:
            Dictionary with anomaly analysis results
        """
        if not self.is_trained:
            raise ValueError("Model must be trained first!")
        
        # Extract features for the SI
        features = self.extract_app_features_in_si_context(si_apps, apps_df)
        if features.size == 0:
            return {"error": "No valid features extracted for SI"}
        
        # Scale features
        features_scaled = self.scaler.transform(features)
        
        # Get anomaly scores and predictions
        anomaly_scores = self.isolation_forest.decision_function(features_scaled)
        anomaly_labels = self.isolation_forest.predict(features_scaled)
        
        # Calculate current SI score
        si_df = apps_df[apps_df['nom_application'].isin(si_apps)]
        current_scores = calculate_apps_interoperability_scores(si_df)
        current_global_score = current_scores.get('score_global', 0)
        
        # Analyze each app
        app_analysis = []
        si_apps_in_df = si_df['nom_application'].tolist()
        
        for i, (app_name, score, label) in enumerate(zip(si_apps_in_df, anomaly_scores, anomaly_labels)):
            
            # Simulate removal impact
            remaining_apps = [a for a in si_apps_in_df if a != app_name]
            if remaining_apps:
                remaining_df = apps_df[apps_df['nom_application'].isin(remaining_apps)]
                remaining_scores = calculate_apps_interoperability_scores(remaining_df)
                removal_impact = remaining_scores.get('score_global', 0) - current_global_score
            else:
                removal_impact = 0
            
            # Feature importance for anomaly
            feature_contributions = {}
            if len(self.feature_names) == len(features[i]):
                for feat_name, feat_value in zip(self.feature_names, features[i]):
                    feature_contributions[feat_name] = round(feat_value, 3)
            
            app_analysis.append({
                'app_name': app_name,
                'anomaly_score': round(float(score), 3),
                'is_anomaly': bool(label == -1),
                'anomaly_rank': 0,  # Will be filled later
                'removal_impact': round(removal_impact, 3),
                'feature_contributions': feature_contributions
            })
        
        # Sort by anomaly score (lower = more anomalous)
        app_analysis.sort(key=lambda x: x['anomaly_score'])
        
        # Add ranking
        for i, app in enumerate(app_analysis):
            app['anomaly_rank'] = i + 1
        
        # Generate recommendations
        anomalous_apps = [app for app in app_analysis if app['is_anomaly']]
        beneficial_removals = [app for app in app_analysis if app['removal_impact'] > 0.1]
        
        recommendations = []
        if anomalous_apps:
            recommendations.append(f"🚨 Found {len(anomalous_apps)} anomalous apps")
        if beneficial_removals:
            best_removal = max(beneficial_removals, key=lambda x: x['removal_impact'])
            recommendations.append(f"💡 Removing '{best_removal['app_name']}' could improve score by {best_removal['removal_impact']:.3f}")
        
        results = {
            'si_analysis': {
                'current_global_score': round(current_global_score, 3),
                'total_apps': len(si_apps_in_df),
                'anomalous_apps_count': len(anomalous_apps),
                'beneficial_removals_count': len(beneficial_removals)
            },
            'app_analysis': app_analysis,
            'anomalous_apps': anomalous_apps,
            'recommendations': recommendations,
            'feature_names': self.feature_names
        }
        
        return results
    
    def save_model(self, filepath: str):
        """Save trained model to file"""
        if not self.is_trained:
            raise ValueError("Model must be trained first!")
        
        model_data = {
            'isolation_forest': self.isolation_forest,
            'scaler': self.scaler,
            'feature_names': self.feature_names,
            'contamination_rate': self.contamination_rate,
            'random_state': self.random_state
        }
        
        with open(filepath, 'wb') as f:
            pickle.dump(model_data, f)
        print(f"💾 Model saved to {filepath}")
    
    def load_model(self, filepath: str):
        """Load trained model from file"""
        with open(filepath, 'rb') as f:
            model_data = pickle.load(f)
        
        self.isolation_forest = model_data['isolation_forest']
        self.scaler = model_data['scaler']
        self.feature_names = model_data['feature_names']
        self.contamination_rate = model_data['contamination_rate']
        self.random_state = model_data['random_state']
        self.is_trained = True
        print(f"📂 Model loaded from {filepath}")


def prepare_training_data(si_samples_path: str, score_threshold: float = 3.5) -> List[Dict]:
    """
    Prepare training data from SI samples with high interoperability scores
    
    Args:
        si_samples_path: Path to SI samples JSON file
        score_threshold: Minimum score to consider as "successful"
        
    Returns:
        List of successful SI configurations
    """
    with open(si_samples_path, 'r', encoding='utf-8') as f:
        all_samples = json.load(f)
    
    # Filter for successful SIs (this would normally require pre-calculated scores)
    # For now, we'll use domain coherence and size as proxies for success
    successful_sis = []
    
    for sample in all_samples:
        # Use heuristics to identify "successful" patterns
        apps = sample.get('apps', [])
        domain = sample.get('domain', '')
        pattern = sample.get('pattern', '')
        
        # Criteria for "successful" SI:
        # 1. Same domain (good coherence)
        # 2. Reasonable size (3-10 apps)
        # 3. Specific beneficial patterns
        
        is_successful = (
            len(apps) >= 3 and len(apps) <= 10 and
            domain in ['educational', 'business_enterprise', 'financial_admin'] and
            pattern in ['hub', 'mesh', 'hierarchical']
        )
        
        if is_successful:
            successful_sis.append(sample)
    
    print(f"Found {len(successful_sis)} successful SIs out of {len(all_samples)} total samples")
    return successful_sis


if __name__ == "__main__":
    # Quick test
    print("🧪 SI Anomaly Detector - Quick Test")
    print("=" * 50)
    
    # This would be run from the test file
    print("✅ Module loaded successfully!")
    print("💡 Use test_si_anomaly_detector.py for full testing")