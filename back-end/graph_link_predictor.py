"""
Graph-Based Link Prediction using Node2Vec + Cosine Similarity
Predicts minimum potential links to add to SI systems for improved interoperability
"""

import pandas as pd
import numpy as np
import networkx as nx
from node2vec import Node2Vec
from sklearn.metrics.pairwise import cosine_similarity
from typing import Dict, List, Tuple, Optional
import json
import random
from interoperability_scoring import calculate_apps_interoperability_scores

class GraphLinkPredictor:
    """
    Graph-based link predictor using Node2Vec embeddings and cosine similarity
    """
    
    def __init__(self, embedding_dim: int = 64, walk_length: int = 30, num_walks: int = 200, workers: int = 4):
        """
        Initialize the link predictor
        
        Args:
            embedding_dim: Dimension of node embeddings
            walk_length: Length of random walks for Node2Vec
            num_walks: Number of random walks per node
            workers: Number of parallel workers
        """
        self.embedding_dim = embedding_dim
        self.walk_length = walk_length
        self.num_walks = num_walks
        self.workers = workers
        self.graph = None
        self.node2vec_model = None
        self.embeddings = None
        self.app_to_idx = {}
        self.idx_to_app = {}
        self.is_trained = False
        
    def load_data(self, apps_path: str, links_path: str):
        """
        Load applications and links data
        
        Args:
            apps_path: Path to applications CSV
            links_path: Path to links CSV
        """
        self.apps_df = pd.read_csv(apps_path)
        self.links_df = pd.read_csv(links_path)
        
        print(f"Loaded {len(self.apps_df)} applications and {len(self.links_df)} links")
        
    def build_graph(self):
        """
        Build NetworkX graph from apps and links data
        """
        self.graph = nx.Graph()
        
        # Add all apps as nodes
        app_names = self.apps_df['nom_application'].tolist()
        self.graph.add_nodes_from(app_names)
        
        # Add links as edges with weights
        for _, link in self.links_df.iterrows():
            source = link['source']
            target = link['target']
            weight = link['weight']
            
            if source in app_names and target in app_names:
                self.graph.add_edge(source, target, weight=weight)
        
        # Create app mappings
        self.app_to_idx = {app: idx for idx, app in enumerate(app_names)}
        self.idx_to_app = {idx: app for app, idx in self.app_to_idx.items()}
        
        print(f"Built graph with {len(self.graph.nodes)} nodes and {len(self.graph.edges)} edges")
        
    def train_embeddings(self):
        """
        Train Node2Vec embeddings on the graph
        """
        print("Training Node2Vec embeddings...")
        
        # Initialize Node2Vec
        node2vec = Node2Vec(
            self.graph, 
            dimensions=self.embedding_dim,
            walk_length=self.walk_length,
            num_walks=self.num_walks,
            workers=self.workers
        )
        
        # Train the model
        self.node2vec_model = node2vec.fit(window=10, min_count=1)
        
        # Extract embeddings
        self.embeddings = {}
        for app in self.graph.nodes():
            self.embeddings[app] = self.node2vec_model.wv[app]
        
        self.is_trained = True
        print("Node2Vec training completed!")
        
    def get_embedding_matrix(self, app_list: List[str]) -> np.ndarray:
        """
        Get embedding matrix for a list of apps
        
        Args:
            app_list: List of application names
            
        Returns:
            Matrix of embeddings (n_apps x embedding_dim)
        """
        embeddings_matrix = []
        for app in app_list:
            if app in self.embeddings:
                embeddings_matrix.append(self.embeddings[app])
            else:
                # Use zero vector for apps not in training data
                embeddings_matrix.append(np.zeros(self.embedding_dim))
        
        return np.array(embeddings_matrix)
    
    def predict_links_for_si(self, si_apps: List[str], max_links: int = 10, 
                            min_similarity: float = 0.3) -> List[Dict]:
        """
        Predict potential links for a given SI
        
        Args:
            si_apps: List of application names in the SI
            max_links: Maximum number of links to predict
            min_similarity: Minimum cosine similarity threshold
            
        Returns:
            List of predicted links with similarity scores
        """
        if not self.is_trained:
            raise ValueError("Model must be trained first!")
        
        # Filter to apps that exist in embeddings
        valid_apps = [app for app in si_apps if app in self.embeddings]
        if len(valid_apps) < 2:
            return []
        
        # Get embeddings for SI apps
        embeddings_matrix = self.get_embedding_matrix(valid_apps)
        
        # Calculate cosine similarities
        similarities = cosine_similarity(embeddings_matrix)
        
        # Find potential links (non-existing edges with high similarity)
        predicted_links = []
        existing_edges = set()
        
        # Get existing edges in the SI subgraph
        si_subgraph = self.graph.subgraph(valid_apps)
        for edge in si_subgraph.edges():
            existing_edges.add((edge[0], edge[1]))
            existing_edges.add((edge[1], edge[0]))  # Undirected
        
        # Find high-similarity pairs that aren't already connected
        for i, app1 in enumerate(valid_apps):
            for j, app2 in enumerate(valid_apps):
                if i < j and (app1, app2) not in existing_edges:
                    similarity = similarities[i][j]
                    if similarity >= min_similarity:
                        predicted_links.append({
                            'source': app1,
                            'target': app2,
                            'predicted_weight': round(similarity, 3),
                            'similarity_score': round(similarity, 3)
                        })
        
        # Sort by similarity and return top predictions
        predicted_links.sort(key=lambda x: x['similarity_score'], reverse=True)
        return predicted_links[:max_links]
    
    def evaluate_link_impact(self, si_apps: List[str], predicted_links: List[Dict], 
                           full_apps_df: pd.DataFrame) -> Dict:
        """
        Evaluate the impact of predicted links on interoperability scores
        
        Args:
            si_apps: List of SI application names
            predicted_links: List of predicted links
            full_apps_df: Full applications dataframe for scoring
            
        Returns:
            Evaluation results with interoperability improvements
        """
        si_df = full_apps_df[full_apps_df['nom_application'].isin(si_apps)]
        
        if len(si_df) == 0:
            return {"error": "No apps found in the dataframe"}
        
        # Calculate baseline interoperability score
        baseline_scores = calculate_apps_interoperability_scores(si_df)
        baseline_global = baseline_scores.get('score_global', 0)
        
        # Simulate adding each predicted link and measure improvement
        link_evaluations = []
        
        for link in predicted_links:
            # For now, we simulate the impact based on similarity score
            # In a real scenario, you'd add the link to your graph and recalculate
            estimated_improvement = link['similarity_score'] * 0.1  # Simple heuristic
            
            link_evaluations.append({
                'source': link['source'],
                'target': link['target'],
                'similarity_score': link['similarity_score'],
                'estimated_improvement': round(estimated_improvement, 3),
                'cost_benefit_ratio': round(estimated_improvement / 1.0, 3)  # Assume cost = 1 per link
            })
        
        # Sort by estimated improvement
        link_evaluations.sort(key=lambda x: x['estimated_improvement'], reverse=True)
        
        return {
            'baseline_score': baseline_global,
            'total_predicted_links': len(predicted_links),
            'best_links': link_evaluations[:5],  # Top 5 most impactful
            'total_estimated_improvement': sum(link['estimated_improvement'] for link in link_evaluations),
            'recommended_links': [link for link in link_evaluations if link['estimated_improvement'] > 0.05]
        }


def create_sample_si_from_data(apps_df: pd.DataFrame, si_size: int = 15, 
                               strategy: str = 'random') -> List[str]:
    """
    Create sample SI from the applications data
    
    Args:
        apps_df: Applications dataframe
        si_size: Number of apps in SI
        strategy: Selection strategy ('random', 'domain_focused', 'tech_focused')
        
    Returns:
        List of application names for the SI
    """
    all_apps = apps_df['nom_application'].tolist()
    
    if strategy == 'random':
        return random.sample(all_apps, min(si_size, len(all_apps)))
    
    elif strategy == 'domain_focused':
        # Focus on educational domain
        edu_apps = apps_df[apps_df['mood'] == 'educational']['nom_application'].tolist()
        other_apps = [app for app in all_apps if app not in edu_apps]
        
        target_edu = min(si_size // 2, len(edu_apps))
        target_other = si_size - target_edu
        
        selected = random.sample(edu_apps, target_edu) if edu_apps else []
        if target_other > 0 and other_apps:
            selected.extend(random.sample(other_apps, min(target_other, len(other_apps))))
        
        return selected[:si_size]
    
    elif strategy == 'tech_focused':
        # Focus on Java applications
        java_apps = apps_df[apps_df['technologie'].str.contains('Java', case=False, na=False)]['nom_application'].tolist()
        other_apps = [app for app in all_apps if app not in java_apps]
        
        target_java = min(si_size // 2, len(java_apps))
        target_other = si_size - target_java
        
        selected = random.sample(java_apps, target_java) if java_apps else []
        if target_other > 0 and other_apps:
            selected.extend(random.sample(other_apps, min(target_other, len(other_apps))))
        
        return selected[:si_size]
    
    return random.sample(all_apps, min(si_size, len(all_apps)))


def test_link_prediction(apps_path: str, links_path: str, num_test_sis: int = 5):
    """
    Test the link prediction algorithm on sample SIs
    
    Args:
        apps_path: Path to applications CSV
        links_path: Path to links CSV  
        num_test_sis: Number of test SIs to generate
    """
    print("🔗 GRAPH-BASED LINK PREDICTION TESTING")
    print("=" * 60)
    
    # Initialize predictor
    predictor = GraphLinkPredictor(embedding_dim=64, walk_length=30, num_walks=200)
    
    # Load data and build graph
    predictor.load_data(apps_path, links_path)
    predictor.build_graph()
    
    # Train embeddings
    predictor.train_embeddings()
    
    print(f"\n🧪 Testing on {num_test_sis} sample SIs...")
    print("-" * 60)
    
    # Test different strategies
    strategies = ['random', 'domain_focused', 'tech_focused']
    
    for i in range(num_test_sis):
        strategy = strategies[i % len(strategies)]
        
        # Create sample SI
        si_apps = create_sample_si_from_data(predictor.apps_df, si_size=12, strategy=strategy)
        
        print(f"\n📍 Test SI #{i+1} ({strategy}) - {len(si_apps)} apps")
        print(f"Apps: {', '.join(si_apps[:5])}{'...' if len(si_apps) > 5 else ''}")
        
        # Predict links
        predicted_links = predictor.predict_links_for_si(
            si_apps, max_links=8, min_similarity=0.4
        )
        
        print(f"🔍 Predicted {len(predicted_links)} potential links:")
        
        if predicted_links:
            # Show top 3 predictions
            for j, link in enumerate(predicted_links[:3]):
                print(f"  {j+1}. {link['source']} ↔ {link['target']} (sim: {link['similarity_score']:.3f})")
            
            # Evaluate impact
            impact = predictor.evaluate_link_impact(si_apps, predicted_links, predictor.apps_df)
            
            if 'error' not in impact:
                print(f"📊 Baseline Score: {impact['baseline_score']:.2f}/5.0")
                print(f"💡 Est. Improvement: +{impact['total_estimated_improvement']:.3f}")
                print(f"🎯 Recommended Links: {len(impact['recommended_links'])}")
                
                if impact['best_links']:
                    best = impact['best_links'][0]
                    print(f"🏆 Best Link: {best['source']} ↔ {best['target']} (+{best['estimated_improvement']:.3f})")
        else:
            print("  No suitable links found with current similarity threshold")
        
        print()
    
    print("✅ Testing completed!")


if __name__ == "__main__":
    # Test the algorithm
    try:
        test_link_prediction(
            apps_path="clean_data/apps_with_domains.csv",
            links_path="clean_data/links.csv",
            num_test_sis=6
        )
    except FileNotFoundError as e:
        print(f"❌ Error: Required data files not found - {e}")
        print("Please ensure clean_data/apps_with_domains.csv and clean_data/links.csv exist")
    except Exception as e:
        print(f"❌ Error during testing: {e}")