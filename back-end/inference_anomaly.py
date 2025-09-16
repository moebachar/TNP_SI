"""
Inference module for SI Anomaly Detection
Takes SI as DataFrames (apps and links) and returns anomaly analysis
"""

import pandas as pd
import numpy as np
import json
from typing import Dict, List, Optional, Tuple
from si_anomaly_detector import SIAnomalyDetector
from interoperability_scoring import calculate_apps_interoperability_scores


def detect_si_anomalies(
    si_apps_df: pd.DataFrame,
    si_links_df: pd.DataFrame,
    full_apps_df: pd.DataFrame,
    trained_detector: Optional[SIAnomalyDetector] = None,
) -> Dict:
    """
    Detect anomalies in an SI given as DataFrames

    Args:
        si_apps_df: DataFrame containing SI applications
        si_links_df: DataFrame containing SI links/connections
        full_apps_df: Full applications dataset for context
        trained_detector: Pre-trained anomaly detector (if None, will train a new one)

    Returns:
        Dict containing anomaly analysis results
    """

    # Validate inputs
    if si_apps_df.empty:
        return {"error": "Empty SI applications DataFrame"}

    if "nom_application" not in si_apps_df.columns:
        return {"error": "SI apps DataFrame missing 'nom_application' column"}

    si_app_names = si_apps_df["nom_application"].tolist()

    # Train detector if not provided
    if trained_detector is None or not trained_detector.is_trained:
        print("Training new anomaly detector...")
        detector = SIAnomalyDetector()

        # Use sample training data (in production, you'd use your pre-defined training set)
        try:
            with open(
                "clean_data/si_samples/all_samples_with_targets.json",
                "r",
                encoding="utf-8",
            ) as f:
                training_samples = json.load(f)[:50]  # Use subset for quick training
            detector.train_on_successful_sis(training_samples, full_apps_df)
        except FileNotFoundError:
            return {
                "error": "Training data not found. Please provide a trained detector."
            }
    else:
        detector = trained_detector

    # Calculate baseline interoperability scores
    baseline_scores = calculate_apps_interoperability_scores(si_apps_df)
    baseline_global = baseline_scores.get("score_global", 0)

    # Perform anomaly detection
    try:
        anomaly_results = detector.detect_anomalies(si_app_names, full_apps_df)
    except Exception as e:
        return {"error": f"Anomaly detection failed: {str(e)}"}

    # Enhance results with SI-specific information
    enhanced_results = {
        "si_metadata": {
            "total_apps": len(si_apps_df),
            "total_links": len(si_links_df),
            "app_names": si_app_names,
            "baseline_interoperability_score": baseline_global,
            "baseline_dimensions": baseline_scores.get("dimensions", {}),
        },
        "anomaly_analysis": {
            "anomalous_apps_count": anomaly_results["si_analysis"][
                "anomalous_apps_count"
            ],
            "beneficial_removals_count": anomaly_results["si_analysis"][
                "beneficial_removals_count"
            ],
            "anomaly_rate": anomaly_results["si_analysis"]["anomalous_apps_count"]
            / len(si_apps_df),
            "app_rankings": anomaly_results["app_analysis"],
            "most_anomalous_apps": [
                app for app in anomaly_results["app_analysis"] if app["is_anomaly"]
            ][
                :5
            ],  # Top 5 most anomalous
            "best_removal_candidates": [
                app
                for app in anomaly_results["app_analysis"]
                if app["removal_impact"] > 0.1
            ][
                :3
            ],  # Top 3 beneficial removals
        },
        "recommendations": anomaly_results.get("recommendations", []),
        "network_analysis": _analyze_si_network(
            si_apps_df, si_links_df, anomaly_results
        ),
        "performance_assessment": _assess_si_performance(
            baseline_global,
            anomaly_results["si_analysis"]["anomalous_apps_count"] / len(si_apps_df),
            len(si_apps_df),
        ),
    }

    return enhanced_results


def _analyze_si_network(
    si_apps_df: pd.DataFrame, si_links_df: pd.DataFrame, anomaly_results: Dict
) -> Dict:
    """
    Analyze the network structure of the SI in relation to anomalies
    """
    network_analysis = {"connectivity": {}, "anomalous_connections": []}

    if (
        not si_links_df.empty
        and "source" in si_links_df.columns
        and "target" in si_links_df.columns
    ):
        # Calculate connectivity metrics
        app_names = si_apps_df["nom_application"].tolist()

        # Count connections per app
        source_counts = si_links_df["source"].value_counts()
        target_counts = si_links_df["target"].value_counts()

        connectivity = {}
        for app in app_names:
            out_degree = source_counts.get(app, 0)
            in_degree = target_counts.get(app, 0)
            total_degree = out_degree + in_degree
            connectivity[app] = {
                "in_degree": int(in_degree),
                "out_degree": int(out_degree),
                "total_degree": int(total_degree),
            }

        network_analysis["connectivity"] = connectivity

        # Identify anomalous apps with high connectivity (potential hubs)
        anomalous_apps = [
            app["app_name"]
            for app in anomaly_results["app_analysis"]
            if app["is_anomaly"]
        ]

        for app in anomalous_apps:
            if app in connectivity and connectivity[app]["total_degree"] > 0:
                network_analysis["anomalous_connections"].append(
                    {
                        "app": app,
                        "connections": connectivity[app]["total_degree"],
                        "type": (
                            "anomalous_hub"
                            if connectivity[app]["total_degree"] >= 3
                            else "anomalous_connected"
                        ),
                    }
                )

    return network_analysis


def _assess_si_performance(
    baseline_score: float, anomaly_rate: float, si_size: int
) -> Dict:
    """
    Assess overall SI performance based on multiple factors
    """
    # Performance scoring
    score_rating = (
        "Excellent"
        if baseline_score >= 4.0
        else (
            "Good"
            if baseline_score >= 3.5
            else "Fair" if baseline_score >= 2.5 else "Poor"
        )
    )

    anomaly_rating = (
        "Excellent"
        if anomaly_rate < 0.1
        else "Good" if anomaly_rate < 0.2 else "Fair" if anomaly_rate < 0.35 else "Poor"
    )

    size_rating = "Large" if si_size >= 30 else "Medium" if si_size >= 10 else "Small"

    # Overall assessment
    if baseline_score >= 3.5 and anomaly_rate < 0.2:
        overall_rating = "Excellent"
        recommendation = "SI is well-optimized for interoperability"
    elif baseline_score >= 3.0 and anomaly_rate < 0.3:
        overall_rating = "Good"
        recommendation = (
            "SI has good interoperability with minor optimization opportunities"
        )
    elif baseline_score >= 2.5 or anomaly_rate < 0.4:
        overall_rating = "Fair"
        recommendation = "SI needs optimization - consider removing anomalous apps"
    else:
        overall_rating = "Poor"
        recommendation = (
            "SI requires significant restructuring for better interoperability"
        )

    return {
        "overall_rating": overall_rating,
        "baseline_score_rating": score_rating,
        "anomaly_rate_rating": anomaly_rating,
        "size_category": size_rating,
        "recommendation": recommendation,
        "metrics": {
            "baseline_score": round(baseline_score, 3),
            "anomaly_rate": round(anomaly_rate, 3),
            "si_size": si_size,
        },
    }


def test_si_inference(
    test_apps_df: pd.DataFrame,
    test_links_df: pd.DataFrame,
    full_apps_df: pd.DataFrame,
    si_name: str = "Test_SI",
) -> Dict:
    """
    Test the SI anomaly detection inference on a given SI and log simple results

    Args:
        test_apps_df: DataFrame with test SI applications
        test_links_df: DataFrame with test SI links
        full_apps_df: Full applications dataset
        si_name: Name identifier for the test SI

    Returns:
        Dict containing inference results
    """

    # Run inference
    results = detect_si_anomalies(test_apps_df, test_links_df, full_apps_df)

    # Check for errors
    if "error" in results:
        print(f"ERROR: {results['error']}")
        return results

    # Simple log output
    metadata = results["si_metadata"]
    anomaly = results["anomaly_analysis"]
    performance = results["performance_assessment"]

    most_anomalous = (
        anomaly["most_anomalous_apps"][0]["app_name"]
        if anomaly["most_anomalous_apps"]
        else "None"
    )
    best_removal = (
        f"{anomaly['best_removal_candidates'][0]['app_name']} (+{anomaly['best_removal_candidates'][0]['removal_impact']:.3f})"
        if anomaly["best_removal_candidates"]
        else "None"
    )

    # Format output to show all anomalous apps and their metrics
    print(f"\n=== {si_name} ===")
    print(f"Apps: {metadata['total_apps']}, Score: {metadata['baseline_interoperability_score']:.2f}/5.0")
    print(f"Anomalies: {anomaly['anomalous_apps_count']}/{metadata['total_apps']} ({anomaly['anomaly_rate']:.1%})")
    print(f"Rating: {performance['overall_rating']}")
    
    if anomaly['most_anomalous_apps']:
        print("Anomalous Apps:")
        for app in anomaly['most_anomalous_apps']:
            print(f"  - {app['app_name']}: score={app['anomaly_score']:.3f}, impact={app['removal_impact']:+.3f}")
    
    if anomaly['best_removal_candidates']:
        print("Best Removals:")
        for app in anomaly['best_removal_candidates']:
            print(f"  - {app['app_name']}: +{app['removal_impact']:.3f}")
    
    print()

    return results


def create_sample_si_for_testing(
    full_apps_df: pd.DataFrame, app_names: List[str]
) -> Tuple[pd.DataFrame, pd.DataFrame]:
    """
    Create sample SI DataFrames for testing

    Args:
        full_apps_df: Full applications dataset
        app_names: List of application names to include in SI

    Returns:
        Tuple of (si_apps_df, si_links_df)
    """

    # Create SI apps dataframe
    si_apps_df = full_apps_df[full_apps_df["nom_application"].isin(app_names)].copy()

    # Create sample links (simplified - in real scenario, you'd have actual link data)
    links_data = []
    for i, source_app in enumerate(app_names[:-1]):
        target_app = app_names[i + 1]
        links_data.append(
            {
                "id": i + 1,
                "source": source_app,
                "target": target_app,
                "weight": np.random.uniform(0.3, 0.8),  # Random weight for demo
            }
        )

    si_links_df = pd.DataFrame(links_data)

    return si_apps_df, si_links_df


if __name__ == "__main__":
    # Example usage and testing
    print("SI ANOMALY INFERENCE MODULE")
    print("=" * 50)

    try:
        # Load full apps dataset
        full_apps_df = pd.read_csv("clean_data/apps_with_domains.csv")
        print(f"Loaded {len(full_apps_df)} applications")

        # Create large SI samples for testing (25-35 apps)
        import random

        random.seed(42)

        all_app_names = full_apps_df["nom_application"].tolist()

        # Test 1: 25 apps - mixed domains
        large_si_25 = random.sample(all_app_names, 25)
        si_apps_df_25, si_links_df_25 = create_sample_si_for_testing(
            full_apps_df, large_si_25
        )
        test_si_inference(si_apps_df_25, si_links_df_25, full_apps_df, "Large_Mixed_25")

        # Test 2: 30 apps - educational focus
        edu_apps = full_apps_df[full_apps_df["sous_domaine"] == "Scolarite"][
            "nom_application"
        ].tolist()
        other_apps = [app for app in all_app_names if app not in edu_apps]
        edu_focused_30 = (
            edu_apps[:18] + random.sample(other_apps, 12)
            if len(edu_apps) >= 18
            else random.sample(all_app_names, 30)
        )
        si_apps_df_30, si_links_df_30 = create_sample_si_for_testing(
            full_apps_df, edu_focused_30
        )
        test_si_inference(
            si_apps_df_30, si_links_df_30, full_apps_df, "Educational_Focus_30"
        )

        # Test 3: 35 apps - technology focused (Java)
        java_apps = full_apps_df[
            full_apps_df["technologie"].str.contains("Java", case=False, na=False)
        ]["nom_application"].tolist()
        other_apps = [app for app in all_app_names if app not in java_apps]
        java_focused_35 = (
            java_apps[:20] + random.sample(other_apps, 15)
            if len(java_apps) >= 20
            else random.sample(all_app_names, 35)
        )
        si_apps_df_35, si_links_df_35 = create_sample_si_for_testing(
            full_apps_df, java_focused_35
        )
        test_si_inference(si_apps_df_35, si_links_df_35, full_apps_df, "Java_Focus_35")

        # Test 4: 32 apps - worst case (completely random)
        random_32 = random.sample(all_app_names, 32)
        si_apps_df_32, si_links_df_32 = create_sample_si_for_testing(
            full_apps_df, random_32
        )
        test_si_inference(
            si_apps_df_32, si_links_df_32, full_apps_df, "Random_Worst_32"
        )

        print("Large SI testing completed!")

    except FileNotFoundError:
        print(
            "Data files not found. Please ensure clean_data/apps_with_domains.csv exists."
        )
    except Exception as e:
        print(f"Error during testing: {e}")
