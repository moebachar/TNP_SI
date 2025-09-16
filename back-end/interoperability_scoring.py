"""
Standalone Interoperability Scoring Function
Calculates interoperability scores for applications dataframe without requiring links data
"""

import pandas as pd
import numpy as np
from typing import Dict, Optional

def calculate_apps_interoperability_scores(apps_df: pd.DataFrame, config: Optional[Dict] = None) -> Dict:
    """
    Calculate interoperability scores based solely on applications dataframe
    
    Args:
        apps_df: DataFrame containing application data
        config: Optional configuration for scoring weights
    
    Returns:
        Dict containing calculated scores and metrics
    """
    
    # Default configuration
    if config is None:
        config = {
            # Technical weights
            "alpha1": 0.35,  # Data standardization
            "alpha2": 0.40,  # Architecture standardization  
            "alpha3": 0.25,  # Technology homogeneity
            # Organizational weights
            "beta1": 0.5,    # Domain alignment
            "beta2": 0.5,    # Functional coherence
            # Semantic weights
            "gamma1": 0.6,   # Data model consistency
            "gamma2": 0.4,   # Nomenclature standardization
            # Legal/Compliance weights
            "delta1": 0.7,   # License compatibility
            "delta2": 0.3,   # Security compliance
            # Final dimension weights
            "w1": 0.30,      # Technical
            "w2": 0.30,      # Organizational
            "w3": 0.25,      # Semantic
            "w4": 0.15,      # Legal/Compliance
            # Default scores for missing data
            "default_governance_score": 3.0,
            "default_semantic_score": 3.0,
            "default_legal_score": 3.5,
        }
    
    n_apps = len(apps_df)
    if n_apps == 0:
        return {"error": "Empty applications dataframe"}
    
    results = {
        "parametres": {},
        "metriques": {},
        "dimensions": {},
        "meta": {
            "total_apps": n_apps,
            "calculation_method": "apps_only"
        }
    }
    
    # ===== TECHNICAL METRICS =====
    
    # P1: Standard data formats adoption rate
    standard_formats = ["JSON", "XML", "CSV", "REST", "HTTP"]
    apps_with_standard_formats = 0
    
    for _, app in apps_df.iterrows():
        formats = str(app.get("formats_donnees_supportes", "")).upper()
        protocols = str(app.get("protocoles_supportes", "")).upper()  
        combined_formats = formats + " " + protocols
        
        if any(fmt in combined_formats for fmt in standard_formats):
            apps_with_standard_formats += 1
    
    P1 = (apps_with_standard_formats / n_apps) * 100
    results["parametres"]["P1_formats_standards"] = round(P1, 2)
    
    # P2: Documentation completeness rate
    documentation_fields = ["description_complete", "fonction", "type_application"]
    total_doc_fields = len(documentation_fields) * n_apps
    documented_fields = 0
    
    for field in documentation_fields:
        if field in apps_df.columns:
            documented_fields += apps_df[field].notna().sum()
    
    P2 = (documented_fields / total_doc_fields) * 100 if total_doc_fields > 0 else 0
    results["parametres"]["P2_documentation"] = round(P2, 2)
    
    # P3: Technology reusability rate
    tech_counts = apps_df["technologie"].fillna("Unknown").value_counts()
    shared_tech_apps = sum(count for count in tech_counts if count > 1)
    P3 = (shared_tech_apps / n_apps) * 100
    results["parametres"]["P3_tech_reuse"] = round(P3, 2)
    
    # P4: Architecture homogeneity
    arch_counts = apps_df["architecture"].fillna("Unknown").value_counts()
    if len(arch_counts) > 0:
        # Normalize architecture homogeneity (higher = more homogeneous)
        max_arch_ratio = arch_counts.iloc[0] / n_apps
        P4 = max_arch_ratio * 100
    else:
        P4 = 0
    results["parametres"]["P4_arch_homogeneity"] = round(P4, 2)
    
    # P5: Modern architecture adoption rate
    modern_archs = ["SOA", "MICROSERVICES", "API", "REST", "CLOUD"]
    modern_arch_count = 0
    
    for _, app in apps_df.iterrows():
        arch = str(app.get("architecture", "")).upper()
        tech = str(app.get("technologie", "")).upper()
        combined = arch + " " + tech
        
        if any(ma in combined for ma in modern_archs):
            modern_arch_count += 1
    
    P5 = (modern_arch_count / n_apps) * 100
    results["parametres"]["P5_modern_arch"] = round(P5, 2)
    
    # P6: Protocol standardization
    standard_protocols = ["HTTP", "HTTPS", "REST", "SOAP", "TCP", "KAFKA"]
    standardized_protocol_apps = 0
    
    for _, app in apps_df.iterrows():
        protocols = str(app.get("protocoles_supportes", "")).upper()
        if any(prot in protocols for prot in standard_protocols):
            standardized_protocol_apps += 1
    
    P6 = (standardized_protocol_apps / n_apps) * 100
    results["parametres"]["P6_protocol_standards"] = round(P6, 2)
    
    # P7: Database technology diversity (lower = better interoperability)
    db_counts = apps_df["base_donnees"].fillna("Unknown").value_counts()
    db_diversity_index = len(db_counts) / n_apps  # Normalized diversity
    P7 = max(0, (1 - db_diversity_index) * 100)  # Invert: less diversity = better
    results["parametres"]["P7_db_standardization"] = round(P7, 2)
    
    # P8: Domain coherence within applications (if domain column exists)
    if "domain" in apps_df.columns:
        domain_counts = apps_df["domain"].fillna("Unknown").value_counts()
        if len(domain_counts) > 0:
            # Calculate domain distribution entropy (lower = more coherent)
            domain_probs = domain_counts / n_apps
            entropy = -sum(p * np.log2(p) for p in domain_probs if p > 0)
            max_entropy = np.log2(len(domain_counts))
            P8 = max(0, (1 - entropy/max_entropy) * 100) if max_entropy > 0 else 100
        else:
            P8 = 0
    else:
        # Use a fallback based on sector/function if domain not available
        if "secteur_utilisation" in apps_df.columns:
            sector_counts = apps_df["secteur_utilisation"].fillna("Unknown").value_counts()
            if len(sector_counts) > 0:
                sector_probs = sector_counts / n_apps
                entropy = -sum(p * np.log2(p) for p in sector_probs if p > 0)
                max_entropy = np.log2(len(sector_counts))
                P8 = max(0, (1 - entropy/max_entropy) * 100) if max_entropy > 0 else 100
            else:
                P8 = 50  # Default moderate coherence
        else:
            P8 = 50  # Default moderate coherence when no domain info available
    
    results["parametres"]["P8_domain_coherence"] = round(P8, 2)
    
    # ===== CALCULATED METRICS =====
    
    # M1: Technical standardization score
    M1 = (config["alpha1"] * P1 + config["alpha2"] * (P4 + P5)/2 + config["alpha3"] * P3) / 100
    results["metriques"]["M1_technical"] = round(M1, 3)
    
    # M2: Organizational coherence score  
    M2 = (config["beta1"] * P8 + config["beta2"] * P2) / 100
    results["metriques"]["M2_organizational"] = round(M2, 3)
    
    # M3: Semantic consistency score (based on available data)
    # Use documentation quality and naming consistency as proxy
    naming_consistency = P2  # Documentation as proxy for naming consistency
    data_model_consistency = P7  # DB standardization as proxy
    M3 = (config["gamma1"] * data_model_consistency + config["gamma2"] * naming_consistency) / 100
    results["metriques"]["M3_semantic"] = round(M3, 3)
    
    # M4: Legal/Compliance score (simplified - based on license info if available)
    if "license_type" in apps_df.columns:
        license_counts = apps_df["license_type"].fillna("Unknown").value_counts()
        # Assume open source licenses are better for interoperability
        open_licenses = ["MIT", "APACHE", "GPL", "BSD", "OPEN"]
        open_license_apps = 0
        
        for _, app in apps_df.iterrows():
            license_info = str(app.get("license_type", "")).upper()
            if any(ol in license_info for ol in open_licenses):
                open_license_apps += 1
        
        license_score = (open_license_apps / n_apps) * 100
        M4 = (config["delta1"] * license_score + config["delta2"] * P6) / 100
    else:
        M4 = config["default_legal_score"] / 5.0  # Normalized default
    
    results["metriques"]["M4_legal_compliance"] = round(M4, 3)
    
    # ===== DIMENSIONAL SCORES =====
    
    results["dimensions"]["technique"] = round(M1 * 5, 2)  # Scale to 0-5
    results["dimensions"]["organisationnelle"] = round(M2 * 5, 2)
    results["dimensions"]["semantique"] = round(M3 * 5, 2) 
    results["dimensions"]["legale"] = round(M4 * 5, 2)
    
    # ===== GLOBAL SCORE =====
    
    score_global = (
        config["w1"] * M1 + 
        config["w2"] * M2 + 
        config["w3"] * M3 + 
        config["w4"] * M4
    )
    
    results["score_global"] = round(score_global * 5, 2)  # Scale to 0-5
    results["score_global_normalized"] = round(score_global, 3)  # Keep 0-1 version
    
    # ===== ADDITIONAL INSIGHTS =====
    
    results["insights"] = {
        "most_common_technology": tech_counts.index[0] if len(tech_counts) > 0 else "Unknown",
        "most_common_architecture": arch_counts.index[0] if len(arch_counts) > 0 else "Unknown",
        "technology_diversity": len(tech_counts),
        "architecture_diversity": len(arch_counts),
        "modernization_rate": round(P5, 1),
        "standardization_rate": round((P1 + P6) / 2, 1),
        "documentation_coverage": round(P2, 1)
    }
    
    # ===== RECOMMENDATIONS =====
    
    recommendations = []
    
    if P1 < 50:
        recommendations.append("Consider adopting more standard data formats (JSON, XML, REST)")
    if P2 < 70:
        recommendations.append("Improve application documentation coverage")
    if P3 < 30:
        recommendations.append("Promote technology reuse across applications") 
    if P5 < 40:
        recommendations.append("Modernize architecture patterns (SOA, Microservices, APIs)")
    if P6 < 60:
        recommendations.append("Standardize communication protocols")
    if P7 < 50:
        recommendations.append("Consolidate database technologies")
    if P8 < 70:
        recommendations.append("Improve domain organization and coherence")
    
    results["recommendations"] = recommendations
    
    return results


def analyze_interoperability_trends(apps_df: pd.DataFrame, group_by: str = "domain") -> Dict:
    """
    Analyze interoperability trends grouped by a specific field
    
    Args:
        apps_df: Applications dataframe
        group_by: Field to group analysis by (domain, architecture, technologie, etc.)
    
    Returns:
        Dict with trend analysis by group
    """
    
    if group_by not in apps_df.columns:
        return {"error": f"Column '{group_by}' not found in dataframe"}
    
    trends = {}
    
    for group_value in apps_df[group_by].fillna("Unknown").unique():
        group_df = apps_df[apps_df[group_by].fillna("Unknown") == group_value]
        group_scores = calculate_apps_interoperability_scores(group_df)
        
        trends[str(group_value)] = {
            "app_count": len(group_df),
            "global_score": group_scores.get("score_global", 0),
            "technical_score": group_scores.get("dimensions", {}).get("technique", 0),
            "organizational_score": group_scores.get("dimensions", {}).get("organisationnelle", 0),
            "top_recommendations": group_scores.get("recommendations", [])[:3]
        }
    
    # Sort by global score
    trends = dict(sorted(trends.items(), key=lambda x: x[1]["global_score"], reverse=True))
    
    return {
        "trends_by_" + group_by: trends,
        "summary": {
            "best_performing": list(trends.keys())[0] if trends else "None",
            "worst_performing": list(trends.keys())[-1] if trends else "None", 
            "average_score": round(np.mean([t["global_score"] for t in trends.values()]), 2) if trends else 0
        }
    }


def compare_app_subsets(apps_df: pd.DataFrame, subset1_names: list, subset2_names: list) -> Dict:
    """
    Compare interoperability scores between two app subsets
    
    Args:
        apps_df: Full applications dataframe
        subset1_names: List of app names for first subset
        subset2_names: List of app names for second subset
    
    Returns:
        Dict with comparison results
    """
    
    subset1_df = apps_df[apps_df["nom_application"].isin(subset1_names)]
    subset2_df = apps_df[apps_df["nom_application"].isin(subset2_names)]
    
    scores1 = calculate_apps_interoperability_scores(subset1_df)
    scores2 = calculate_apps_interoperability_scores(subset2_df)
    
    return {
        "subset1": {
            "app_count": len(subset1_df),
            "scores": scores1
        },
        "subset2": {
            "app_count": len(subset2_df), 
            "scores": scores2
        },
        "comparison": {
            "global_score_diff": scores1.get("score_global", 0) - scores2.get("score_global", 0),
            "technical_diff": scores1.get("dimensions", {}).get("technique", 0) - scores2.get("dimensions", {}).get("technique", 0),
            "organizational_diff": scores1.get("dimensions", {}).get("organisationnelle", 0) - scores2.get("dimensions", {}).get("organisationnelle", 0),
            "winner": "subset1" if scores1.get("score_global", 0) > scores2.get("score_global", 0) else "subset2"
        }
    }


# Example usage and testing
if __name__ == "__main__":
    # Load sample data
    try:
        apps_df = pd.read_csv("clean_data/apps_with_domains.csv")
        
        print("🔍 INTEROPERABILITY ANALYSIS")
        print("=" * 50)
        
        # Calculate overall scores
        results = calculate_apps_interoperability_scores(apps_df)
        
        print(f"📊 Global Score: {results['score_global']}/5.0")
        print(f"🔧 Technical: {results['dimensions']['technique']}/5.0")
        print(f"🏢 Organizational: {results['dimensions']['organisationnelle']}/5.0") 
        print(f"📝 Semantic: {results['dimensions']['semantique']}/5.0")
        print(f"⚖️  Legal: {results['dimensions']['legale']}/5.0")
        
        print(f"\n💡 Key Insights:")
        for key, value in results['insights'].items():
            print(f"   • {key}: {value}")
            
        print(f"\n🎯 Recommendations:")
        for i, rec in enumerate(results['recommendations'], 1):
            print(f"   {i}. {rec}")
        
        # Analyze trends by domain
        print(f"\n🌐 DOMAIN ANALYSIS")
        print("-" * 30)
        domain_trends = analyze_interoperability_trends(apps_df, "domain")
        
        for domain, metrics in domain_trends["trends_by_domain"].items():
            print(f"{domain}: {metrics['global_score']}/5.0 ({metrics['app_count']} apps)")
            
    except FileNotFoundError:
        print("⚠️  Sample data not found. Please ensure apps CSV file exists.")
    except Exception as e:
        print(f"❌ Error: {e}")