"""
Inference module for Graph-Based Link Prediction
Takes SI as DataFrames (apps and links) and returns link prediction recommendations
"""

import pandas as pd
import numpy as np
from typing import Dict, List, Tuple, Optional
import json
from graph_link_predictor import GraphLinkPredictor
from interoperability_scoring import calculate_apps_interoperability_scores


def predict_si_links(
    si_apps_df: pd.DataFrame,
    si_links_df: pd.DataFrame,
    full_apps_df: pd.DataFrame,
    full_links_df: pd.DataFrame,
    trained_predictor: Optional[GraphLinkPredictor] = None,
    max_predictions: int = 10,
    min_similarity: float = 0.3,
    optimization_mode: str = "balanced"
) -> Dict:
    """
    Predict optimal links to add to an SI for improved interoperability
    
    Args:
        si_apps_df: DataFrame containing SI applications
        si_links_df: DataFrame containing existing SI links
        full_apps_df: Full applications dataset for context
        full_links_df: Full links dataset for training
        trained_predictor: Pre-trained link predictor (if None, will train new one)
        max_predictions: Maximum number of link predictions to return
        min_similarity: Minimum similarity threshold for predictions
        optimization_mode: 'quality' (fewer, better links) | 'quantity' (more links) | 'balanced'
        
    Returns:
        Dict containing link predictions and analysis
    """
    
    # Validate inputs
    if si_apps_df.empty:
        return {"error": "Empty SI applications DataFrame"}
    
    if "nom_application" not in si_apps_df.columns:
        return {"error": "SI apps DataFrame missing 'nom_application' column"}
    
    si_app_names = si_apps_df["nom_application"].tolist()
    
    # Initialize or use provided predictor
    if trained_predictor is None or not trained_predictor.is_trained:
        print("Training new link predictor...")
        predictor = GraphLinkPredictor(embedding_dim=64, walk_length=30, num_walks=200)
        
        try:
            # Load full dataset and train
            predictor.apps_df = full_apps_df
            predictor.links_df = full_links_df
            predictor.build_graph()
            predictor.train_embeddings()
        except Exception as e:
            return {"error": f"Training failed: {str(e)}"}
    else:
        predictor = trained_predictor
    
    # Adjust parameters based on optimization mode
    if optimization_mode == "quality":
        min_similarity = max(0.5, min_similarity)
        max_predictions = min(5, max_predictions)
    elif optimization_mode == "quantity":
        min_similarity = max(0.2, min_similarity - 0.1)
        max_predictions = min(15, max_predictions + 5)
    # balanced mode uses provided parameters
    
    # Calculate baseline interoperability scores
    baseline_scores = calculate_apps_interoperability_scores(si_apps_df)
    baseline_global = baseline_scores.get("score_global", 0)
    
    # Get link predictions
    try:
        predicted_links = predictor.predict_links_for_si(
            si_app_names, max_links=max_predictions, min_similarity=min_similarity
        )
    except Exception as e:
        return {"error": f"Link prediction failed: {str(e)}"}
    
    # Evaluate link impact
    impact_analysis = predictor.evaluate_link_impact(si_app_names, predicted_links, full_apps_df)
    
    # Analyze current SI network structure
    network_analysis = _analyze_current_si_network(si_apps_df, si_links_df)
    
    # Generate optimization recommendations
    optimization_recommendations = _generate_optimization_recommendations(
        predicted_links, impact_analysis, network_analysis, baseline_global
    )
    
    # Create comprehensive results
    results = {
        "si_metadata": {
            "total_apps": len(si_apps_df),
            "current_links": len(si_links_df),
            "app_names": si_app_names,
            "baseline_interoperability_score": baseline_global,
            "baseline_dimensions": baseline_scores.get("dimensions", {}),
            "optimization_mode": optimization_mode
        },
        "link_predictions": {
            "total_predictions": len(predicted_links),
            "prediction_threshold": min_similarity,
            "predicted_links": predicted_links,
            "top_recommendations": predicted_links[:min(3, len(predicted_links))],
            "average_similarity": (
                round(np.mean([link["similarity_score"] for link in predicted_links]), 3)
                if predicted_links else 0
            )
        },
        "impact_analysis": impact_analysis,
        "network_analysis": network_analysis,
        "optimization_recommendations": optimization_recommendations,
        "implementation_priority": _rank_links_by_priority(predicted_links, impact_analysis),
        "cost_benefit_analysis": _analyze_cost_benefits(predicted_links, impact_analysis)
    }
    
    return results


def _analyze_current_si_network(si_apps_df: pd.DataFrame, si_links_df: pd.DataFrame) -> Dict:
    """
    Analyze the current network structure of the SI
    """
    network_stats = {
        "connectivity": {},
        "network_metrics": {},
        "topology_insights": []
    }
    
    if not si_links_df.empty and "source" in si_links_df.columns and "target" in si_links_df.columns:
        # Calculate basic connectivity metrics
        app_names = si_apps_df["nom_application"].tolist()
        
        # Count connections per app
        source_counts = si_links_df["source"].value_counts()
        target_counts = si_links_df["target"].value_counts()
        
        for app in app_names:
            out_degree = source_counts.get(app, 0)
            in_degree = target_counts.get(app, 0)
            total_degree = out_degree + in_degree
            
            network_stats["connectivity"][app] = {
                "in_degree": int(in_degree),
                "out_degree": int(out_degree),
                "total_degree": int(total_degree)
            }
        
        # Calculate network-level metrics
        total_possible_links = len(app_names) * (len(app_names) - 1) // 2
        current_links = len(si_links_df)
        density = current_links / total_possible_links if total_possible_links > 0 else 0
        
        avg_degree = np.mean([conn["total_degree"] for conn in network_stats["connectivity"].values()])
        
        network_stats["network_metrics"] = {
            "current_links": current_links,
            "possible_links": total_possible_links,
            "network_density": round(density, 3),
            "average_degree": round(avg_degree, 2),
            "connectivity_gaps": total_possible_links - current_links
        }
        
        # Topology insights
        isolated_apps = [app for app, conn in network_stats["connectivity"].items() if conn["total_degree"] == 0]
        hub_apps = [app for app, conn in network_stats["connectivity"].items() if conn["total_degree"] >= 3]
        
        if isolated_apps:
            network_stats["topology_insights"].append(f"Found {len(isolated_apps)} isolated apps")
        if hub_apps:
            network_stats["topology_insights"].append(f"Found {len(hub_apps)} hub apps with 3+ connections")
        if density < 0.3:
            network_stats["topology_insights"].append("Network is sparsely connected - good candidate for link prediction")
    
    return network_stats


def _generate_optimization_recommendations(
    predicted_links: List[Dict], 
    impact_analysis: Dict, 
    network_analysis: Dict,
    baseline_score: float
) -> List[str]:
    """
    Generate actionable optimization recommendations
    """
    recommendations = []
    
    if not predicted_links:
        recommendations.append("No suitable link candidates found with current similarity threshold")
        recommendations.append("Consider lowering similarity threshold or expanding app feature compatibility")
        return recommendations
    
    # Score-based recommendations
    if baseline_score < 3.0:
        recommendations.append(f"🚨 Low interoperability score ({baseline_score:.2f}/5.0) - prioritize high-impact links")
    elif baseline_score >= 4.0:
        recommendations.append(f"✅ Good baseline score ({baseline_score:.2f}/5.0) - focus on fine-tuning with best links only")
    
    # Link quantity recommendations
    high_similarity_links = [link for link in predicted_links if link["similarity_score"] > 0.6]
    if high_similarity_links:
        recommendations.append(f"🎯 Implement {len(high_similarity_links)} high-confidence links first (similarity > 0.6)")
    
    # Network structure recommendations
    network_metrics = network_analysis.get("network_metrics", {})
    density = network_metrics.get("network_density", 0)
    
    if density < 0.2:
        recommendations.append("🌐 Network is very sparse - consider implementing multiple predicted links simultaneously")
    elif density > 0.7:
        recommendations.append("🌐 Network is well-connected - be selective with additional links")
    
    # Impact-based recommendations
    if "recommended_links" in impact_analysis and impact_analysis["recommended_links"]:
        best_impact = max(impact_analysis["recommended_links"], key=lambda x: x["estimated_improvement"])
        recommendations.append(
            f"💡 Priority link: {best_impact['source']} ↔ {best_impact['target']} "
            f"(+{best_impact['estimated_improvement']:.3f} improvement)"
        )
    
    return recommendations


def _rank_links_by_priority(predicted_links: List[Dict], impact_analysis: Dict) -> List[Dict]:
    """
    Rank predicted links by implementation priority
    """
    if not predicted_links:
        return []
    
    # Combine similarity score with estimated impact
    for link in predicted_links:
        similarity = link["similarity_score"]
        
        # Find corresponding impact data
        impact_score = 0
        for impact_link in impact_analysis.get("best_links", []):
            if (impact_link["source"] == link["source"] and impact_link["target"] == link["target"]) or \
               (impact_link["source"] == link["target"] and impact_link["target"] == link["source"]):
                impact_score = impact_link["estimated_improvement"]
                break
        
        # Calculate priority score (weighted combination)
        priority_score = (similarity * 0.6) + (impact_score * 10 * 0.4)  # Scale impact to 0-1 range
        
        link["priority_score"] = round(priority_score, 3)
        link["priority_rank"] = 0  # Will be set after sorting
    
    # Sort by priority score
    sorted_links = sorted(predicted_links, key=lambda x: x["priority_score"], reverse=True)
    
    # Add rank
    for i, link in enumerate(sorted_links):
        link["priority_rank"] = i + 1
    
    return sorted_links


def _analyze_cost_benefits(predicted_links: List[Dict], impact_analysis: Dict) -> Dict:
    """
    Analyze cost-benefit for implementing predicted links
    """
    if not predicted_links:
        return {"total_links": 0, "implementation_cost": 0, "expected_benefit": 0}
    
    # Simple cost model: assume each link costs 1 unit to implement
    cost_per_link = 1.0
    total_cost = len(predicted_links) * cost_per_link
    
    # Benefit calculation
    total_benefit = impact_analysis.get("total_estimated_improvement", 0)
    
    # ROI calculation
    roi = (total_benefit / total_cost) if total_cost > 0 else 0
    
    # Recommended implementation phases
    high_value_links = [link for link in predicted_links if link["similarity_score"] > 0.5]
    
    return {
        "total_links": len(predicted_links),
        "implementation_cost": total_cost,
        "expected_benefit": round(total_benefit, 3),
        "roi": round(roi, 3),
        "recommended_phase_1": len(high_value_links),
        "recommended_phase_2": len(predicted_links) - len(high_value_links),
        "break_even_threshold": round(total_cost / len(predicted_links), 3) if predicted_links else 0
    }


def test_si_link_prediction(
    test_apps_df: pd.DataFrame,
    test_links_df: pd.DataFrame,
    full_apps_df: pd.DataFrame,
    full_links_df: pd.DataFrame,
    si_name: str = "Test_SI"
) -> Dict:
    """
    Test link prediction on a given SI and log results
    
    Args:
        test_apps_df: DataFrame with test SI applications
        test_links_df: DataFrame with test SI links
        full_apps_df: Full applications dataset
        full_links_df: Full links dataset
        si_name: Name identifier for the test SI
        
    Returns:
        Dict containing prediction results
    """
    
    # Run link prediction
    results = predict_si_links(
        test_apps_df, test_links_df, full_apps_df, full_links_df,
        max_predictions=8, min_similarity=0.4, optimization_mode="balanced"
    )
    
    # Check for errors
    if "error" in results:
        print(f"❌ ERROR: {results['error']}")
        return results
    
    # Extract key metrics
    metadata = results["si_metadata"]
    predictions = results["link_predictions"]
    recommendations = results["optimization_recommendations"]
    cost_benefit = results["cost_benefit_analysis"]
    
    # Log results
    print(f"\n=== {si_name} ===")
    print(f"📊 SI: {metadata['total_apps']} apps, {metadata['current_links']} existing links")
    print(f"📈 Baseline Score: {metadata['baseline_interoperability_score']:.2f}/5.0")
    print(f"🔗 Predictions: {predictions['total_predictions']} potential links")
    
    if predictions["predicted_links"]:
        print("🎯 Top Predictions:")
        for i, link in enumerate(predictions["top_recommendations"]):
            print(f"  {i+1}. {link['source']} ↔ {link['target']} (sim: {link['similarity_score']:.3f})")
        
        print(f"💰 Cost-Benefit: {cost_benefit['expected_benefit']:.3f} benefit / {cost_benefit['implementation_cost']:.0f} cost (ROI: {cost_benefit['roi']:.2f})")
        
        print("💡 Key Recommendations:")
        for rec in recommendations[:3]:
            print(f"   • {rec}")
    else:
        print("   No suitable predictions found")
    
    print()
    return results


def create_sample_si_for_link_testing(
    full_apps_df: pd.DataFrame, 
    full_links_df: pd.DataFrame,
    app_names: List[str]
) -> Tuple[pd.DataFrame, pd.DataFrame]:
    """
    Create sample SI DataFrames for link prediction testing
    
    Args:
        full_apps_df: Full applications dataset
        full_links_df: Full links dataset
        app_names: List of application names to include in SI
        
    Returns:
        Tuple of (si_apps_df, si_links_df)
    """
    
    # Create SI apps dataframe
    si_apps_df = full_apps_df[full_apps_df["nom_application"].isin(app_names)].copy()
    
    # Extract existing links between these apps
    si_links_df = full_links_df[
        (full_links_df["source"].isin(app_names)) & 
        (full_links_df["target"].isin(app_names))
    ].copy()
    
    return si_apps_df, si_links_df


if __name__ == "__main__":
    # Example usage and testing
    print("SI LINK PREDICTION INFERENCE MODULE")
    print("=" * 50)
    
    try:
        # Load datasets
        full_apps_df = pd.read_csv("clean_data/apps_with_domains.csv")
        full_links_df = pd.read_csv("clean_data/links.csv")
        print(f"Loaded {len(full_apps_df)} applications and {len(full_links_df)} links")
        
        # Test on sample SIs
        import random
        random.seed(42)
        
        all_apps = full_apps_df["nom_application"].tolist()
        
        # Test 1: Small SI (8 apps)
        small_si_apps = random.sample(all_apps, 8)
        si_apps_df, si_links_df = create_sample_si_for_link_testing(full_apps_df, full_links_df, small_si_apps)
        test_si_link_prediction(si_apps_df, si_links_df, full_apps_df, full_links_df, "Small_SI_8")
        
        # Test 2: Medium SI (15 apps)
        medium_si_apps = random.sample(all_apps, 15)
        si_apps_df, si_links_df = create_sample_si_for_link_testing(full_apps_df, full_links_df, medium_si_apps)
        test_si_link_prediction(si_apps_df, si_links_df, full_apps_df, full_links_df, "Medium_SI_15")
        
        # Test 3: Large SI (25 apps)
        large_si_apps = random.sample(all_apps, 25)
        si_apps_df, si_links_df = create_sample_si_for_link_testing(full_apps_df, full_links_df, large_si_apps)
        test_si_link_prediction(si_apps_df, si_links_df, full_apps_df, full_links_df, "Large_SI_25")
        
        # Test 4: Domain-focused SI (educational apps)
        edu_apps = full_apps_df[full_apps_df["mood"] == "educational"]["nom_application"].tolist()
        if len(edu_apps) >= 12:
            edu_si_apps = random.sample(edu_apps, 12)
            si_apps_df, si_links_df = create_sample_si_for_link_testing(full_apps_df, full_links_df, edu_si_apps)
            test_si_link_prediction(si_apps_df, si_links_df, full_apps_df, full_links_df, "Educational_SI_12")
        
        print("✅ Link prediction testing completed!")
        
    except FileNotFoundError:
        print("❌ Data files not found. Please ensure clean_data/ CSV files exist.")
    except Exception as e:
        print(f"❌ Error during testing: {e}")