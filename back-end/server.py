"""
Simple Flask API Server for Compliance Pipeline
Provides REST endpoints to access application and link datasets
"""

from flask import Flask, jsonify, request, send_file
from flask_cors import CORS
import pandas as pd
import numpy as np
import logging
from pathlib import Path
import traceback
import json
import io
from datetime import datetime
import base64

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def clean_data_for_json(data):
    """Clean data to be JSON serializable by handling NaN and numpy types"""
    if isinstance(data, dict):
        return {k: clean_data_for_json(v) for k, v in data.items()}
    elif isinstance(data, list):
        return [clean_data_for_json(item) for item in data]
    elif pd.isna(data) or (isinstance(data, float) and np.isnan(data)):
        return None
    elif isinstance(data, (np.bool_, bool)):
        return bool(data)
    elif isinstance(data, np.integer):
        return int(data)
    elif isinstance(data, np.floating):
        return float(data)
    elif isinstance(data, np.ndarray):
        return data.tolist()
    elif isinstance(data, pd.Timestamp):
        return data.isoformat()
    else:
        return data

app = Flask(__name__)

# Enable CORS for all routes
CORS(app, origins=['http://localhost:3000'])

# Global variables to store datasets
apps_df = None
links_df = None
predictor = None


def load_datasets():
    """Load the CSV datasets into memory"""
    global apps_df, links_df

    try:
        # Load applications dataset (use clean_data version for compatibility)
        apps_path = Path("clean_data/apps_with_domains.csv")
        if apps_path.exists():
            apps_df = pd.read_csv(apps_path)
            logger.info(f"Loaded {len(apps_df)} applications")
        else:
            # Fallback to legacy path
            apps_path = Path("applications_cleaned.csv")
            if apps_path.exists():
                apps_df = pd.read_csv(apps_path)
                logger.info(f"Loaded {len(apps_df)} applications (legacy)")
            else:
                logger.error("Neither clean_data/apps_with_domains.csv nor applications_cleaned.csv found")
                return False

        # Load links dataset (use clean_data version for compatibility)
        links_path = Path("clean_data/links.csv")
        if links_path.exists():
            links_df = pd.read_csv(links_path)
            logger.info(f"Loaded {len(links_df)} links")
        else:
            # Fallback to legacy path
            links_path = Path("links_cleaned_with_weights.csv")
            if links_path.exists():
                links_df = pd.read_csv(links_path)
                logger.info(f"Loaded {len(links_df)} links (legacy)")
            else:
                logger.error("Neither clean_data/links.csv nor links_cleaned_with_weights.csv found")
                return False

        return True

    except Exception as e:
        logger.error(f"Error loading datasets: {e}")
        return False


def load_predictor():
    """Load the GCN inference engine"""
    global predictor

    try:
        from inference import GCNInferenceEngine
        predictor = GCNInferenceEngine()
        logger.info("GCN predictor loaded successfully")
        return True
    except Exception as e:
        logger.error(f"Error loading predictor: {e}")
        return False


@app.route("/health", methods=["GET"])
def health():
    """
    DOCKER HEALTH CHECK ENDPOINT
    ============================

    Simplified health check for Docker monitoring
    """
    try:
        # Basic checks
        status = {
            "status": "healthy",
            "service": "TNP SI API",
            "datasets_loaded": apps_df is not None and links_df is not None,
            "predictor_loaded": predictor is not None,
            "timestamp": pd.Timestamp.now().isoformat()
        }

        if apps_df is not None:
            status["apps_count"] = len(apps_df)
        if links_df is not None:
            status["links_count"] = len(links_df)

        return jsonify(status), 200
    except Exception as e:
        return jsonify({
            "status": "unhealthy",
            "error": str(e),
            "timestamp": pd.Timestamp.now().isoformat()
        }), 500


@app.route("/", methods=["GET"])
def home():
    """
    FRONTEND API DOCUMENTATION - HEALTH CHECK ENDPOINT
    =================================================
    
    METHOD: GET
    URL: /
    DESCRIPTION: Health check and service information endpoint
    
    INPUT:
    - No parameters required
    - No request body
    
    PROCESSING:
    - Returns server status and available endpoints
    - Checks if GCN predictor is loaded
    - Lists all available API endpoints
    
    OUTPUT FORMAT: JSON
    RESPONSE STRUCTURE:
    {
        "status": "running" (string),
        "service": "Compliance Pipeline API" (string),
        "version": "1.0.0" (string),
        "predictor_loaded": true/false (boolean),
        "endpoints": [
            "List of available endpoints with descriptions" (array of strings)
        ]
    }
    
    HTTP STATUS CODES:
    - 200: Success
    
    EXAMPLE RESPONSE:
    {
        "status": "running",
        "service": "Compliance Pipeline API",
        "version": "1.0.0",
        "predictor_loaded": true,
        "endpoints": [
            "/datasets - Get apps and links datasets",
            "/apps - Get applications only",
            ...
        ]
    }
    """
    return jsonify(
        {
            "status": "running",
            "service": "Compliance Pipeline API",
            "version": "1.0.0",
            "predictor_loaded": predictor is not None,
            "endpoints": [
                "/datasets - Get apps and links datasets",
                "/apps - Get applications only",
                "/links - Get links only",
                "/predict - Predict new applications using GCN model (supports both dynamic SI data and legacy app names)",
                "/anomaly - Detect anomalies in SI applications and provide optimization recommendations",
                "/links/predict - Predict optimal links to add to an SI for improved interoperability",
                "/compliance - Generate comprehensive compliance audit report for RGPD, PSSI, and RGAA regulations",
                "/api/app-categories - Get unique categorical values for application forms",
                "/interoperability/score - Calculate interoperability score for a given SI",
                "/generate-report - Generate comprehensive interoperability PDF report with all analyses",
            ],
        }
    )


@app.route("/datasets", methods=["GET"])
def get_datasets():
    """
    FRONTEND API DOCUMENTATION - GET DATASETS ENDPOINT
    =================================================
    
    METHOD: GET
    URL: /datasets
    DESCRIPTION: Retrieve complete datasets (applications and links)
    
    INPUT:
    - No parameters required
    - No request body
    
    PROCESSING:
    - Loads both applications and links datasets
    - Converts DataFrames to JSON format
    - Returns counts and metadata
    
    OUTPUT FORMAT: JSON
    RESPONSE STRUCTURE:
    {
        "status": "success" (string),
        "data": {
            "applications": {
                "count": 1234 (integer),
                "data": [
                    {
                        "nom_application": "App Name" (string),
                        "technologie": "PHP|MySQL" (string),
                        "type_application": "Web|LMS" (string),
                        "environnement": "Production" (string),
                        "protocoles_supportes": "HTTP|HTTPS" (string),
                        "formats_donnees_supportes": "JSON|XML" (string),
                        ... (additional app fields)
                    }
                ] (array of objects)
            },
            "links": {
                "count": 567 (integer),
                "data": [
                    {
                        "source": "App1" (string),
                        "target": "App2" (string),
                        "weight": 0.8 (float)
                    }
                ] (array of objects)
            }
        },
        "summary": {
            "total_applications": 1234 (integer),
            "total_links": 567 (integer),
            "timestamp": "2023-12-01T10:00:00" (ISO datetime string)
        }
    }
    
    ERROR RESPONSES:
    {
        "error": "Datasets not loaded" (string),
        "message": "Server needs to be restarted to load datasets" (string)
    }
    
    HTTP STATUS CODES:
    - 200: Success
    - 500: Server error (datasets not loaded)
    """
    try:
        if apps_df is None or links_df is None:
            return (
                jsonify(
                    {
                        "error": "Datasets not loaded",
                        "message": "Server needs to be restarted to load datasets",
                    }
                ),
                500,
            )

        # Convert DataFrames to JSON-serializable format, handling NaN values
        apps_data = clean_data_for_json(apps_df.fillna('').to_dict("records"))
        links_data = clean_data_for_json(links_df.fillna('').to_dict("records"))

        return jsonify(
            {
                "status": "success",
                "data": {
                    "applications": {"count": len(apps_data), "data": apps_data},
                    "links": {"count": len(links_data), "data": links_data},
                },
                "summary": {
                    "total_applications": len(apps_data),
                    "total_links": len(links_data),
                    "timestamp": pd.Timestamp.now().isoformat(),
                },
            }
        )

    except Exception as e:
        logger.error(f"Error returning datasets: {e}")
        return jsonify({"error": "Internal server error", "message": str(e)}), 500


@app.route("/apps", methods=["GET"])
def get_apps():
    """
    FRONTEND API DOCUMENTATION - GET APPLICATIONS ENDPOINT
    =====================================================
    
    METHOD: GET
    URL: /apps
    DESCRIPTION: Retrieve applications dataset only
    
    INPUT:
    - No parameters required
    - No request body
    
    PROCESSING:
    - Returns applications dataset with metadata
    - Includes column information
    
    OUTPUT FORMAT: JSON
    RESPONSE STRUCTURE:
    {
        "status": "success" (string),
        "data": {
            "applications": [
                {
                    "nom_application": "Moodle" (string),
                    "technologie": "PHP|MySQL" (string),
                    "type_application": "LMS" (string),
                    "architecture": "Web" (string),
                    "base_donnees": "MySQL" (string),
                    "environnement": "Production" (string),
                    "secteur_utilisation": "Education" (string),
                    "protocoles_supportes": "HTTP|HTTPS|LDAP" (string),
                    "formats_donnees_supportes": "HTML|JSON|XML" (string),
                    "integration_capabilities": "Web Services|API" (string),
                    "license_type": "Open Source" (string),
                    "target_users": "Students, Teachers" (string),
                    ... (additional fields)
                }
            ] (array of objects),
            "count": 1234 (integer),
            "columns": ["nom_application", "technologie", ...] (array of strings)
        }
    }
    
    HTTP STATUS CODES:
    - 200: Success
    - 500: Applications dataset not loaded
    """
    try:
        if apps_df is None:
            return jsonify({"error": "Applications dataset not loaded"}), 500

        apps_data = clean_data_for_json(apps_df.fillna('').to_dict("records"))

        return jsonify(
            {
                "status": "success",
                "data": {
                    "applications": apps_data,
                    "count": len(apps_data),
                    "columns": list(apps_df.columns),
                },
            }
        )

    except Exception as e:
        logger.error(f"Error returning applications: {e}")
        return jsonify({"error": "Internal server error", "message": str(e)}), 500


@app.route("/links", methods=["GET"])
def get_links():
    """
    FRONTEND API DOCUMENTATION - GET LINKS ENDPOINT
    ===============================================
    
    METHOD: GET
    URL: /links
    DESCRIPTION: Retrieve links dataset only
    
    INPUT:
    - No parameters required
    - No request body
    
    PROCESSING:
    - Returns links dataset with metadata
    - Includes column information
    
    OUTPUT FORMAT: JSON
    RESPONSE STRUCTURE:
    {
        "status": "success" (string),
        "data": {
            "links": [
                {
                    "source": "Moodle" (string),
                    "target": "LDAP" (string),
                    "weight": 0.8 (float)
                }
            ] (array of objects),
            "count": 567 (integer),
            "columns": ["source", "target", "weight"] (array of strings)
        }
    }
    
    HTTP STATUS CODES:
    - 200: Success
    - 500: Links dataset not loaded
    """
    try:
        if links_df is None:
            return jsonify({"error": "Links dataset not loaded"}), 500

        links_data = clean_data_for_json(links_df.fillna('').to_dict("records"))

        return jsonify(
            {
                "status": "success",
                "data": {
                    "links": links_data,
                    "count": len(links_data),
                    "columns": list(links_df.columns),
                },
            }
        )

    except Exception as e:
        logger.error(f"Error returning links: {e}")
        return jsonify({"error": "Internal server error", "message": str(e)}), 500


@app.route("/predict", methods=["POST"])
def predict_applications():
    """
    FRONTEND API DOCUMENTATION - PREDICT APPLICATIONS ENDPOINT
    =========================================================
    
    METHOD: POST
    URL: /predict
    DESCRIPTION: Predict next applications for a given System of Information (SI) using GCN model
    
    INPUT FORMAT: JSON
    REQUEST BODY STRUCTURE:
    {
        "apps": [
            {
                "nom_application": "Moodle" (string, required),
                "technologie": "PHP|MySQL" (string, required),
                "type_application": "LMS" (string, required),
                "environnement": "Production" (string, required),
                "protocoles_supportes": "HTTP|HTTPS|LDAP" (string, required),
                "formats_donnees_supportes": "HTML|JSON|XML" (string, required),
                ... (additional fields as needed)
            }
        ] (array of objects, required, minimum 1),
        "links": [
            {
                "source": "Moodle" (string, required),
                "target": "LDAP" (string, required),
                "weight": 0.8 (float, required, range 0-1)
            }
        ] (array of objects, optional),
        "top_k": 5 (integer, optional, default: 5, maximum recommended applications to return)
    }
    
    PROCESSING:
    - Converts SI data to internal DataFrame format
    - Uses Graph Convolutional Network (GCN) model for prediction
    - Analyzes existing applications and connections
    - Predicts most compatible applications to add
    - Returns confidence scores for recommendations
    
    OUTPUT FORMAT: JSON
    SUCCESS RESPONSE STRUCTURE:
    {
        "status": "success" (string),
        "si_info": {
            "num_apps": 3 (integer),
            "num_links": 2 (integer),
            "app_names": ["Moodle", "LDAP", "Apache"] (array of strings)
        },
        "predictions": [
            {
                "application": "PostgreSQL" (string),
                "confidence": 0.85 (float, range 0-1),
                "confidence_percentage": "85.00%" (string)
            }
        ] (array of objects, sorted by confidence descending),
        "top_k": 5 (integer, requested number of predictions)
    }
    
    ERROR RESPONSES:
    {
        "error": "Invalid input" (string),
        "message": "SI must contain at least one application" (string)
    }
    OR
    {
        "error": "Predictor not available" (string),
        "message": "GCN model not loaded" (string)
    }
    
    HTTP STATUS CODES:
    - 200: Success
    - 400: Bad request (invalid input data)
    - 500: Server error (prediction failed)
    - 503: Service unavailable (predictor not loaded)
    
    EXAMPLE REQUEST:
    {
        "apps": [
            {
                "nom_application": "Moodle",
                "technologie": "PHP|MySQL",
                "type_application": "LMS",
                "environnement": "Production",
                "protocoles_supportes": "HTTP|HTTPS|LDAP",
                "formats_donnees_supportes": "HTML|JSON|XML|SCORM"
            }
        ],
        "links": [],
        "top_k": 3
    }
    
    EXAMPLE RESPONSE:
    {
        "status": "success",
        "si_info": {
            "num_apps": 1,
            "num_links": 0,
            "app_names": ["Moodle"]
        },
        "predictions": [
            {
                "application": "Apache",
                "confidence": 0.92,
                "confidence_percentage": "92.00%"
            },
            {
                "application": "MySQL",
                "confidence": 0.87,
                "confidence_percentage": "87.00%"
            }
        ],
        "top_k": 3
    }
    """
    try:
        if predictor is None:
            return jsonify({
                "error": "Predictor not available",
                "message": "GCN model not loaded"
            }), 503
        
        # Get request data
        data = request.get_json()
        if not data:
            return jsonify({
                "error": "Invalid input", 
                "message": "Request body must contain JSON data"
            }), 400
        
        # Extract SI data
        si_apps = data.get("apps", [])
        si_links = data.get("links", [])
        top_k = data.get("top_k", 5)
        
        if not si_apps:
            return jsonify({
                "error": "Invalid input",
                "message": "SI must contain at least one application"
            }), 400
        
        # Convert to DataFrames for predictor
        import pandas as pd
        
        # Create SI apps DataFrame
        si_apps_df = pd.DataFrame(si_apps)
        
        # Create SI links DataFrame 
        si_links_df = pd.DataFrame(si_links) if si_links else pd.DataFrame(columns=["source", "target", "weight"])
        
        # Make prediction
        recommendations = predictor.predict_next_app(si_apps_df, si_links_df, top_k=top_k)
        
        # Format response
        predictions = []
        for app_name, confidence in recommendations:
            predictions.append({
                "application": app_name,
                "confidence": confidence,
                "confidence_percentage": f"{confidence * 100:.2f}%"
            })
        print(predictions)
        
        return jsonify({
            "status": "success",
            "si_info": {
                "num_apps": len(si_apps),
                "num_links": len(si_links),
                "app_names": [app.get("nom_application", "Unknown") for app in si_apps]
            },
            "predictions": predictions,
            "top_k": top_k
        })
        
    except Exception as e:
        logger.error(f"Error in prediction: {e}")
        logger.error(traceback.format_exc())
        return jsonify({
            "error": "Prediction failed",
            "message": str(e)
        }), 500


@app.route("/anomaly", methods=["POST"])
def detect_anomalies():
    """
    FRONTEND API DOCUMENTATION - ANOMALY DETECTION ENDPOINT
    ======================================================
    
    METHOD: POST
    URL: /anomaly
    DESCRIPTION: Detect anomalous applications in a System of Information (SI) and provide optimization recommendations
    
    INPUT FORMAT: JSON
    REQUEST BODY STRUCTURE:
    {
        "apps": [
            {
                "nom_application": "Moodle" (string, required),
                "type_application": "LMS|Web" (string, required),
                "technologie": "PHP|MySQL" (string, required),
                "architecture": "Modulaire" (string, optional),
                "base_donnees": "MySQL" (string, optional),
                "environnement": "Production" (string, required),
                "description_complete": "Learning Management System" (string, optional),
                "fonctionnalites_principales": "Course management" (string, optional),
                "secteur_utilisation": "Education" (string, optional),
                "protocoles_supportes": "HTTP|HTTPS|LDAP" (string, required),
                "formats_donnees_supportes": "HTML|JSON|XML" (string, required),
                "integration_capabilities": "Web Services|API" (string, optional),
                "license_type": "Open Source" (string, optional),
                "target_users": "Students, Teachers" (string, optional),
                "sous_domaine": "Education" (string, optional),
                "fonction": "LMS" (string, optional),
                "mood": "educational" (string, optional - values: educational, business_enterprise, technical_development, library_research)
            }
        ] (array of objects, required, minimum 1),
        "links": [
            {
                "source": "Moodle" (string, required),
                "target": "LDAP" (string, required),
                "weight": 0.8 (float, required, range 0-1)
            }
        ] (array of objects, optional)
    }
    
    PROCESSING:
    - Analyzes applications using Isolation Forest algorithm
    - Calculates interoperability scores for the SI
    - Identifies applications that don't fit the SI pattern
    - Evaluates impact of removing anomalous applications
    - Provides optimization recommendations
    
    OUTPUT FORMAT: JSON
    SUCCESS RESPONSE STRUCTURE:
    {
        "status": "success" (string),
        "si_info": {
            "num_apps": 3 (integer),
            "num_links": 2 (integer),
            "app_names": ["Moodle", "LDAP", "Photoshop"] (array of strings),
            "baseline_score": 3.45 (float, range 0-5, interoperability score),
            "baseline_dimensions": {
                "technologie_score": 4.2 (float),
                "protocoles_score": 3.8 (float),
                "formats_score": 3.1 (float),
                ... (additional dimension scores)
            }
        },
        "anomaly_summary": {
            "anomalous_apps_count": 1 (integer),
            "anomaly_rate": 0.33 (float, range 0-1),
            "anomaly_rate_percentage": "33.3%" (string)
        },
        "performance_assessment": {
            "overall_rating": "Good" (string - values: Excellent, Good, Fair, Poor),
            "coherence_level": "High" (string - values: High, Medium, Low),
            "improvement_potential": "Medium" (string - values: High, Medium, Low)
        },
        "anomalous_applications": [
            {
                "name": "Photoshop" (string),
                "anomaly_score": -0.45 (float, negative = more anomalous),
                "removal_impact": 0.25 (float, positive = improvement),
                "removal_impact_percentage": "+25.0%" (string),
                "is_beneficial_removal": true (boolean)
            }
        ] (array of objects, sorted by anomaly score),
        "optimization_recommendations": [
            {
                "name": "Photoshop" (string),
                "removal_impact": 0.25 (float),
                "improvement_percentage": "+25.0%" (string),
                "priority": "High" (string - values: High, Medium, Low)
            }
        ] (array of objects, apps recommended for removal),
        "network_analysis": {
            "connectivity_metrics": {...} (object),
            "topology_insights": [...] (array)
        },
        "recommendations": [
            "Remove Photoshop to improve SI coherence" (string)
        ] (array of strings)
    }
    
    HTTP STATUS CODES:
    - 200: Success
    - 400: Bad request (invalid input data)
    - 500: Server error (anomaly detection failed)
    
    EXAMPLE REQUEST:
    {
        "apps": [
            {
                "nom_application": "Moodle",
                "type_application": "LMS|Web",
                "technologie": "PHP|MySQL",
                "environnement": "Production",
                "secteur_utilisation": "Education",
                "protocoles_supportes": "HTTP|HTTPS|LDAP",
                "formats_donnees_supportes": "HTML|JSON|XML|SCORM",
                "mood": "educational"
            },
            {
                "nom_application": "Photoshop",
                "type_application": "Graphics",
                "technologie": "C++",
                "environnement": "Desktop",
                "secteur_utilisation": "Creative industries",
                "protocoles_supportes": "HTTP",
                "formats_donnees_supportes": "PSD|JPG|PNG",
                "mood": "business_enterprise"
            }
        ],
        "links": []
    }
    """
    try:
        # Get request data
        data = request.get_json()
        if not data:
            return jsonify({
                "error": "Invalid input", 
                "message": "Request body must contain JSON data"
            }), 400
        
        # Extract SI data
        si_apps = data.get("apps", [])
        si_links = data.get("links", [])
        
        if not si_apps:
            return jsonify({
                "error": "Invalid input",
                "message": "SI must contain at least one application"
            }), 400
        
        # Convert to DataFrames for anomaly detector
        import pandas as pd
        from inference_anomaly import detect_si_anomalies
        
        # Create SI apps DataFrame
        si_apps_df = pd.DataFrame(si_apps)
        
        # Create SI links DataFrame 
        si_links_df = pd.DataFrame(si_links) if si_links else pd.DataFrame(columns=["source", "target", "weight"])
        
        # Load full apps dataset for context
        full_apps_df = apps_df if apps_df is not None else pd.read_csv("clean_data/apps_with_domains.csv")
        
        # Perform anomaly detection
        anomaly_results = detect_si_anomalies(si_apps_df, si_links_df, full_apps_df)
        
        # Check for errors in anomaly detection
        if "error" in anomaly_results:
            return jsonify({
                "error": "Anomaly detection failed",
                "message": anomaly_results["error"]
            }), 500
        
        # Clean the raw anomaly results first to handle numpy types
        logger.info("Cleaning raw anomaly results...")
        anomaly_results = clean_data_for_json(anomaly_results)
        
        # Format response for API
        response = {
            "status": "success",
            "si_info": {
                "num_apps": len(si_apps),
                "num_links": len(si_links),
                "app_names": [app.get("nom_application", "Unknown") for app in si_apps],
                "baseline_score": anomaly_results["si_metadata"]["baseline_interoperability_score"],
                "baseline_dimensions": anomaly_results["si_metadata"]["baseline_dimensions"]
            },
            "anomaly_summary": {
                "anomalous_apps_count": anomaly_results["anomaly_analysis"]["anomalous_apps_count"],
                "anomaly_rate": anomaly_results["anomaly_analysis"]["anomaly_rate"],
                "anomaly_rate_percentage": f"{anomaly_results['anomaly_analysis']['anomaly_rate'] * 100:.1f}%"
            },
            "performance_assessment": anomaly_results["performance_assessment"],
            "anomalous_applications": [
                {
                    "name": app["app_name"],
                    "anomaly_score": app["anomaly_score"],
                    "removal_impact": app["removal_impact"],
                    "removal_impact_percentage": f"{app['removal_impact'] * 100:+.1f}%",
                    "is_beneficial_removal": app["removal_impact"] > 0.1
                }
                for app in anomaly_results["anomaly_analysis"]["most_anomalous_apps"]
            ],
            "optimization_recommendations": [
                {
                    "name": app["app_name"],
                    "removal_impact": app["removal_impact"],
                    "improvement_percentage": f"{app['removal_impact'] * 100:+.1f}%",
                    "priority": "High" if app["removal_impact"] > 0.3 else "Medium" if app["removal_impact"] > 0.1 else "Low"
                }
                for app in anomaly_results["anomaly_analysis"]["best_removal_candidates"]
            ],
            "network_analysis": anomaly_results.get("network_analysis", {}),
            "recommendations": anomaly_results.get("recommendations", [])
        }
        
        # Clean the response for JSON serialization (handles numpy types)
        logger.info("Cleaning response data for JSON serialization...")
        try:
            clean_response = clean_data_for_json(response)
            logger.info("Response cleaned successfully")
            return jsonify(clean_response)
        except Exception as clean_error:
            logger.error(f"Error cleaning response: {clean_error}")
            # Try to identify the problematic data
            import json
            try:
                json.dumps(response)
            except TypeError as json_error:
                logger.error(f"JSON serialization error before cleaning: {json_error}")
            raise clean_error
        
    except Exception as e:
        logger.error(f"Error in anomaly detection: {e}")
        logger.error(traceback.format_exc())
        return jsonify({
            "error": "Anomaly detection failed",
            "message": str(e)
        }), 500


@app.route("/links/predict", methods=["POST"])
def predict_links():
    """
    FRONTEND API DOCUMENTATION - LINK PREDICTION ENDPOINT
    ====================================================
    
    METHOD: POST
    URL: /links/predict
    DESCRIPTION: Predict optimal links to add to a System of Information (SI) for improved interoperability using Node2Vec embeddings
    
    INPUT FORMAT: JSON
    REQUEST BODY STRUCTURE:
    {
        "apps": [
            {
                "nom_application": "Moodle" (string, required),
                "type_application": "LMS|Web" (string, required),
                "technologie": "PHP|MySQL" (string, required),
                "architecture": "Modulaire" (string, optional),
                "base_donnees": "MySQL" (string, optional),
                "environnement": "Production" (string, required),
                "secteur_utilisation": "Education" (string, optional),
                "protocoles_supportes": "HTTP|HTTPS|LDAP" (string, required),
                "formats_donnees_supportes": "HTML|JSON|XML" (string, required),
                "integration_capabilities": "Web Services|API" (string, optional),
                "license_type": "Open Source" (string, optional),
                "target_users": "Students, Teachers" (string, optional),
                "sous_domaine": "Education" (string, optional),
                "fonction": "LMS" (string, optional),
                "mood": "educational" (string, optional)
            }
        ] (array of objects, required, minimum 1),
        "links": [
            {
                "source": "Moodle" (string, required),
                "target": "LDAP" (string, required),
                "weight": 0.8 (float, required, range 0-1)
            }
        ] (array of objects, optional, current links in the SI),
        "max_predictions": 10 (integer, optional, default: 10, maximum links to predict),
        "min_similarity": 0.3 (float, optional, default: 0.3, range 0-1, minimum similarity threshold),
        "optimization_mode": "balanced" (string, optional, default: "balanced", values: "quality", "quantity", "balanced")
    }
    
    PROCESSING:
    - Trains Node2Vec embeddings on reference dataset
    - Calculates cosine similarities between applications
    - Identifies high-potential missing links
    - Evaluates network topology and connectivity
    - Prioritizes links based on interoperability improvement
    - Provides cost-benefit analysis
    
    OUTPUT FORMAT: JSON
    SUCCESS RESPONSE STRUCTURE:
    {
        "status": "success" (string),
        "si_info": {
            "num_apps": 3 (integer),
            "current_links": 2 (integer),
            "app_names": ["Moodle", "LDAP", "Apache"] (array of strings),
            "baseline_score": 3.45 (float, range 0-5, current interoperability score),
            "baseline_dimensions": {
                "technologie_score": 4.2 (float),
                "protocoles_score": 3.8 (float),
                ... (additional dimension scores)
            },
            "optimization_mode": "balanced" (string)
        },
        "link_predictions": {
            "total_predictions": 5 (integer, number of links predicted),
            "prediction_threshold": 0.3 (float, similarity threshold used),
            "average_similarity": 0.65 (float, average similarity of predicted links),
            "predicted_links": [
                {
                    "source": "Moodle" (string),
                    "target": "Apache" (string),
                    "similarity_score": 0.85 (float, cosine similarity),
                    "confidence_percentage": "85.0%" (string),
                    "priority_score": 0.78 (float, implementation priority),
                    "priority_rank": 1 (integer, rank among predictions)
                }
            ] (array of objects, all predicted links),
            "top_recommendations": [
                {
                    "source": "Moodle" (string),
                    "target": "Apache" (string),
                    "similarity_score": 0.85 (float),
                    "confidence_percentage": "85.0%" (string)
                }
            ] (array of objects, top 3-5 recommendations)
        },
        "network_analysis": {
            "current_connectivity": {
                "connected_components": 1 (integer),
                "average_clustering": 0.33 (float),
                "path_efficiency": 0.67 (float)
            },
            "network_metrics": {
                "network_density": 0.25 (float, range 0-1),
                "diameter": 3 (integer, longest shortest path),
                "average_path_length": 2.1 (float)
            },
            "topology_insights": [
                "Network has low density - more connections recommended" (string)
            ] (array of strings)
        },
        "optimization_recommendations": [
            "Implement high-priority links first for maximum impact" (string)
        ] (array of strings),
        "implementation_priority": [
            {
                "rank": 1 (integer),
                "source": "Moodle" (string),
                "target": "Apache" (string),
                "priority_score": 0.78 (float),
                "similarity_score": 0.85 (float),
                "recommendation": "High Priority" (string)
            }
        ] (array of objects, top 5 links by implementation priority),
        "cost_benefit_analysis": {
            "total_links": 5 (integer, total predicted links),
            "expected_benefit": 0.45 (float, estimated interoperability improvement),
            "roi": 2.3 (float, return on investment ratio),
            "recommended_phase_1": 2 (integer, links to implement first),
            "recommended_phase_2": 3 (integer, links for second phase),
            "implementation_strategy": "Implement 2 high-value links first, then consider 3 additional links" (string)
        },
        "debug_info": {
            "debug_zero_predictions": true (boolean, present only if no predictions found),
            "total_apps_in_reference": 1234 (integer),
            "si_apps_found_in_reference": 2 (integer),
            "threshold_used": 0.3 (float),
            "optimization_mode_used": "balanced" (string)
        } (object, optional, only present for debugging zero predictions)
    }
    
    HTTP STATUS CODES:
    - 200: Success
    - 400: Bad request (invalid input data)
    - 500: Server error (link prediction failed)
    
    OPTIMIZATION MODES:
    - "quality": Higher similarity threshold, fewer but better links
    - "quantity": Lower threshold, more potential links
    - "balanced": Balanced approach between quality and quantity
    
    EXAMPLE REQUEST:
    {
        "apps": [
            {
                "nom_application": "MOODLE",
                "type_application": "LMS|Web",
                "technologie": "PHP|MySQL",
                "environnement": "Production",
                "secteur_utilisation": "Education",
                "protocoles_supportes": "HTTP|HTTPS|LDAP",
                "formats_donnees_supportes": "HTML|JSON|XML|SCORM",
                "mood": "educational"
            },
            {
                "nom_application": "Jenkins",
                "type_application": "CI/CD|Web",
                "technologie": "Java|JavaScript",
                "environnement": "Production",
                "secteur_utilisation": "Software development",
                "protocoles_supportes": "HTTP|SSH",
                "formats_donnees_supportes": "JSON|XML",
                "mood": "technical_development"
            }
        ],
        "links": [
            {
                "source": "MOODLE",
                "target": "Jenkins",
                "weight": 0.6
            }
        ],
        "max_predictions": 8,
        "min_similarity": 0.1,
        "optimization_mode": "quantity"
    }
    """
    try:
        # Get request data
        data = request.get_json()
        if not data:
            return jsonify({
                "error": "Invalid input", 
                "message": "Request body must contain JSON data"
            }), 400
        
        # Extract SI data
        si_apps = data.get("apps", [])
        si_links = data.get("links", [])
        max_predictions = data.get("max_predictions", 10)
        min_similarity = data.get("min_similarity", 0.3)
        optimization_mode = data.get("optimization_mode", "balanced")  # quality, quantity, balanced
        
        if not si_apps:
            return jsonify({
                "error": "Invalid input",
                "message": "SI must contain at least one application"
            }), 400
        
        # Validate optimization mode
        valid_modes = ["quality", "quantity", "balanced"]
        if optimization_mode not in valid_modes:
            optimization_mode = "balanced"
        
        # Convert to DataFrames for link predictor
        import pandas as pd
        from inference_link_predictor import predict_si_links
        
        # Create SI apps DataFrame
        si_apps_df = pd.DataFrame(si_apps)
        
        # Create SI links DataFrame 
        si_links_df = pd.DataFrame(si_links) if si_links else pd.DataFrame(columns=["source", "target", "weight"])
        
        # Load full datasets for context
        full_apps_df = apps_df if apps_df is not None else pd.read_csv("clean_data/apps_with_domains.csv")
        full_links_df = links_df if links_df is not None else pd.read_csv("clean_data/links.csv")
        
        # Perform link prediction
        link_results = predict_si_links(
            si_apps_df, si_links_df, full_apps_df, full_links_df,
            trained_predictor=None,  # Will train new predictor
            max_predictions=max_predictions,
            min_similarity=min_similarity,
            optimization_mode=optimization_mode
        )
        
        # Check for errors in link prediction
        if "error" in link_results:
            return jsonify({
                "error": "Link prediction failed",
                "message": link_results["error"]
            }), 500
        
        # Add debug info for zero predictions
        debug_info = {}
        if link_results.get("link_predictions", {}).get("total_predictions", 0) == 0:
            debug_info = {
                "debug_zero_predictions": True,
                "total_apps_in_reference": len(full_apps_df),
                "si_apps_found_in_reference": len([app for app in si_apps if app.get("nom_application") in full_apps_df["nom_application"].values]),
                "threshold_used": min_similarity,
                "optimization_mode_used": optimization_mode
            }
        
        # Format response for API
        response = {
            "status": "success",
            "si_info": {
                "num_apps": len(si_apps),
                "current_links": len(si_links),
                "app_names": [app.get("nom_application", "Unknown") for app in si_apps],
                "baseline_score": float(link_results.get("si_metadata", {}).get("baseline_interoperability_score", 0)),
                "baseline_dimensions": link_results.get("si_metadata", {}).get("baseline_dimensions", {}),
                "optimization_mode": optimization_mode
            },
            "link_predictions": {
                "total_predictions": int(link_results.get("link_predictions", {}).get("total_predictions", 0)),
                "prediction_threshold": float(link_results.get("link_predictions", {}).get("prediction_threshold", 0.3)),
                "average_similarity": float(link_results.get("link_predictions", {}).get("average_similarity", 0)),
                "predicted_links": [
                    {
                        "source": link.get("source", "Unknown"),
                        "target": link.get("target", "Unknown"),
                        "similarity_score": float(link.get("similarity_score", 0)),
                        "confidence_percentage": f"{float(link.get('similarity_score', 0)) * 100:.1f}%",
                        "priority_score": float(link.get("priority_score", 0)),
                        "priority_rank": int(link.get("priority_rank", 0))
                    }
                    for link in link_results.get("link_predictions", {}).get("predicted_links", [])
                ],
                "top_recommendations": [
                    {
                        "source": link.get("source", "Unknown"),
                        "target": link.get("target", "Unknown"),
                        "similarity_score": float(link.get("similarity_score", 0)),
                        "confidence_percentage": f"{float(link.get('similarity_score', 0)) * 100:.1f}%"
                    }
                    for link in link_results.get("link_predictions", {}).get("top_recommendations", [])
                ]
            },
            "network_analysis": {
                "current_connectivity": link_results.get("network_analysis", {}).get("connectivity", {}),
                "network_metrics": link_results.get("network_analysis", {}).get("network_metrics", {}),
                "topology_insights": link_results.get("network_analysis", {}).get("topology_insights", [])
            },
            "optimization_recommendations": link_results.get("optimization_recommendations", []),
            "implementation_priority": [
                {
                    "rank": int(link.get("priority_rank", i+1)),
                    "source": link.get("source", "Unknown"),
                    "target": link.get("target", "Unknown"),
                    "priority_score": float(link.get("priority_score", 0)),
                    "similarity_score": float(link.get("similarity_score", 0)),
                    "recommendation": "High Priority" if float(link.get("priority_score", 0)) > 0.6 else "Medium Priority" if float(link.get("priority_score", 0)) > 0.4 else "Low Priority"
                }
                for i, link in enumerate(link_results.get("implementation_priority", [])[:5])  # Top 5
            ],
            "cost_benefit_analysis": {
                "total_links": int(link_results["cost_benefit_analysis"].get("total_links", 0)),
                "expected_benefit": float(link_results["cost_benefit_analysis"].get("expected_benefit", 0)),
                "roi": float(link_results["cost_benefit_analysis"].get("roi", 0)),
                "recommended_phase_1": int(link_results["cost_benefit_analysis"].get("recommended_phase_1", 0)),
                "recommended_phase_2": int(link_results["cost_benefit_analysis"].get("recommended_phase_2", 0)),
                "implementation_strategy": (
                    f"Implement {int(link_results['cost_benefit_analysis'].get('recommended_phase_1', 0))} high-value links first, "
                    f"then consider {int(link_results['cost_benefit_analysis'].get('recommended_phase_2', 0))} additional links"
                )
            }
        }
        
        # Add debug info if present
        if debug_info:
            response["debug_info"] = debug_info
        
        return jsonify(response)
        
    except Exception as e:
        logger.error(f"Error in link prediction: {e}")
        logger.error(traceback.format_exc())
        return jsonify({
            "error": "Link prediction failed",
            "message": str(e)
        }), 500


@app.route("/compliance", methods=["POST"])
def generate_compliance_report():
    """
    FRONTEND API DOCUMENTATION - COMPLIANCE REPORT ENDPOINT
    ======================================================
    
    METHOD: POST
    URL: /compliance
    DESCRIPTION: Generate comprehensive compliance audit report for French regulations (RGPD, PSSI, RGAA) using AI-powered analysis
    
    INPUT FORMAT: JSON
    REQUEST BODY STRUCTURE:
    {
        "apps": [
            {
                "nom_application": "Moodle" (string, required),
                "type_application": "LMS" (string, required),
                "fonction": "Plateforme pédagogique" (string, required),
                "technologie": "PHP|MySQL" (string, required),
                "architecture": "Web" (string, optional),
                "base_donnees": "MySQL" (string, optional),
                "environnement": "Production" (string, required),
                "secteur_utilisation": "Education" (string, required),
                "target_users": "Étudiants, Enseignants" (string, required),
                "license_type": "Open Source" (string, optional),
                "protocoles_supportes": "HTTP|HTTPS|LDAP" (string, required),
                "formats_donnees_supportes": "HTML|JSON|XML|SCORM" (string, required),
                "integration_capabilities": "Web Services|API" (string, optional),
                "donnees_personnelles": true (boolean, required - handles personal data?),
                "niveau_criticite": "Medium" (string, required - values: Low, Medium, High, Critical),
                "niveau_conformite_rgaa": "AA" (string, required - values: A, AA, AAA, NC, NA),
                "localisation_donnees": "EU" (string, required - values: EU, Mixte, Hors-EU),
                "date_derniere_revision": "2023-12-01" (string, required - ISO date format)
            }
        ] (array of objects, required, minimum 1),
        "links": [
            {
                "source_app": "Moodle" (string, required),
                "target_app": "LDAP" (string, required),
                "pattern_integration": "LDAP Auth" (string, required),
                "mode_communication": "Synchrone" (string, required - values: Synchrone, Asynchrone),
                "protocole_transport": "LDAP" (string, required),
                "format_donnees": "LDIF" (string, required),
                "criticite_liaison": "Medium" (string, required - values: Low, Medium, High, Critical),
                "authentification": "LDAP" (string, required),
                "chiffrement": "TLS" (string, required - values: None, TLS, SSL, End-to-End),
                "donnees_sensibles": false (boolean, required),
                "supervision_active": true (boolean, required),
                "weight": 0.8 (float, required, range 0-1)
            }
        ] (array of objects, optional, integration links),
        "regulations": ["RGPD", "PSSI", "RGAA"] (array of strings, optional, default: all three),
        "use_api": false (boolean, optional, default: false, use API models vs local models),
        "api_config": {
            "provider": "openai" (string, required if use_api=true, values: "openai", "anthropic"),
            "api_key": "sk-proj-..." (string, required if use_api=true),
            "chat_model": "gpt-4o-mini" (string, optional),
            "embedding_model": "text-embedding-3-small" (string, optional),
            "openai_api_key": "sk-proj-..." (string, required for embeddings if provider="anthropic")
        } (object, optional, required if use_api=true)
    }
    
    PROCESSING:
    - Analyzes SI against 24 compliance questions across 3 French regulations
    - Uses RAG (Retrieval-Augmented Generation) with regulation documents
    - Processes RGPD (8 questions), PSSI (8 questions), RGAA (8 questions)
    - Generates structured markdown report with findings and recommendations
    - Can use local Ollama models or cloud APIs (OpenAI/Anthropic)
    - Processing time: 2-15 minutes depending on complexity and model type
    
    OUTPUT FORMAT: JSON
    SUCCESS RESPONSE STRUCTURE:
    {
        "status": "success" (string),
        "si_info": {
            "num_apps": 3 (integer),
            "num_links": 2 (integer),
            "app_names": ["Moodle", "LDAP", "SIFAC"] (array of strings),
            "regulations_analyzed": ["RGPD", "PSSI", "RGAA"] (array of strings)
        },
        "report": {
            "format": "markdown" (string),
            "content": "# Rapport de Conformité\\n\\n## Résumé Exécutif\\n..." (string, full markdown report),
            "metadata": {
                "questions_processed": 24 (integer),
                "model_type": "API" (string, values: "API", "Local"),
                "generation_timestamp": "2023-12-01T10:00:00" (ISO datetime string)
            }
        },
        "summary": {
            "total_regulations": 3 (integer),
            "report_sections": 15 (integer, number of ## sections in report),
            "estimated_read_time_minutes": 8 (integer, based on ~200 words per minute)
        }
    }
    
    REGULATIONS COVERED:
    - RGPD (General Data Protection Regulation): Personal data protection, consent, data transfers
    - PSSI (Security Policy): Information security, access control, incident management
    - RGAA (Digital Accessibility): Web accessibility, interface design, assistive technologies
    
    REPORT STRUCTURE:
    - Executive Summary
    - Regulation-specific sections (RGPD, PSSI, RGAA)
    - Detailed findings for each question
    - Risk assessment and priority recommendations
    - Implementation roadmap
    - Compliance monitoring guidelines
    
    HTTP STATUS CODES:
    - 200: Success (report generated)
    - 400: Bad request (invalid input data)
    - 500: Server error (analysis failed)
    
    TIMEOUT EXPECTATIONS:
    - Local models: 5-10 minutes
    - API models: 2-8 minutes
    - Complex SIs (5+ apps): May take up to 15 minutes
    
    EXAMPLE REQUEST (LOCAL MODELS):
    {
        "apps": [
            {
                "nom_application": "Moodle",
                "type_application": "LMS",
                "fonction": "Plateforme pédagogique",
                "technologie": "PHP|MySQL",
                "environnement": "Production",
                "secteur_utilisation": "Education",
                "target_users": "Étudiants, Enseignants",
                "license_type": "Open Source",
                "protocoles_supportes": "HTTP|HTTPS|LDAP",
                "formats_donnees_supportes": "HTML|JSON|XML|SCORM",
                "donnees_personnelles": true,
                "niveau_criticite": "Medium",
                "niveau_conformite_rgaa": "AA",
                "localisation_donnees": "EU",
                "date_derniere_revision": "2023-12-01"
            }
        ],
        "links": [],
        "regulations": ["RGPD", "PSSI", "RGAA"],
        "use_api": false
    }
    
    EXAMPLE REQUEST (OPENAI API):
    {
        "apps": [...],
        "links": [...],
        "regulations": ["RGPD", "PSSI", "RGAA"],
        "use_api": true,
        "api_config": {
            "provider": "openai",
            "api_key": "sk-proj-...",
            "chat_model": "gpt-4o-mini",
            "embedding_model": "text-embedding-3-small"
        }
    }
    
    EXAMPLE RESPONSE:
    {
        "status": "success",
        "si_info": {
            "num_apps": 1,
            "num_links": 0,
            "app_names": ["Moodle"],
            "regulations_analyzed": ["RGPD", "PSSI", "RGAA"]
        },
        "report": {
            "format": "markdown",
            "content": "# Rapport de Conformité Réglementaire\\n\\n## Résumé Exécutif\\n\\nCe rapport présente l'analyse de conformité du système d'information...",
            "metadata": {
                "questions_processed": 24,
                "model_type": "Local",
                "generation_timestamp": "2023-12-01T14:30:00"
            }
        },
        "summary": {
            "total_regulations": 3,
            "report_sections": 12,
            "estimated_read_time_minutes": 6
        }
    }
    """
    try:
        # Get request data
        data = request.get_json()
        if not data:
            return jsonify({
                "error": "Invalid input", 
                "message": "Request body must contain JSON data"
            }), 400
        
        # Extract SI data
        si_apps = data.get("apps", [])
        si_links = data.get("links", [])
        regulations = data.get("regulations", ["RGPD", "PSSI", "RGAA"])
        use_api = data.get("use_api", False)
        api_config = data.get("api_config", {})
        
        if not si_apps:
            return jsonify({
                "error": "Invalid input",
                "message": "SI must contain at least one application"
            }), 400
        
        # Convert to DataFrames for compliance advisor
        import pandas as pd
        from structured_compliance_advisor import StructuredComplianceAdvisor
        
        # Create SI apps DataFrame
        si_apps_df = pd.DataFrame(si_apps)
        
        # Create SI links DataFrame 
        si_links_df = pd.DataFrame(si_links) if si_links else pd.DataFrame(columns=["source_app", "target_app", "weight"])
        
        # Default OpenAI API configuration for compliance reports
        default_api_config = {
            "provider": "openai",
            "api_key": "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",
            "chat_model": "gpt-4o-mini",
            "embedding_model": "text-embedding-3-small"
        }
        
        # Use OpenAI API by default, allow override from request
        final_use_api = use_api if 'use_api' in data else True
        final_api_config = {**default_api_config, **(api_config if api_config else {})}
        
        # Initialize compliance advisor
        advisor = StructuredComplianceAdvisor(
            use_api=final_use_api,
            api_config=final_api_config
        )
        
        # Setup and load vector database
        if not advisor.setup_models():
            raise Exception("Failed to setup models")
        
        if not advisor.load_vector_db():
            raise Exception("Failed to load vector database")
        
        # Generate structured compliance report (returns dict instead of markdown)
        structured_report = advisor.generate_full_report(si_apps_df, si_links_df, regulations)
        
        # Format response with structured report
        response = {
            "status": "success",
            "si_info": {
                "num_apps": len(si_apps),
                "num_links": len(si_links),
                "app_names": [app.get("nom_application", "Unknown") for app in si_apps],
                "regulations_analyzed": regulations
            },
            "report": {
                "format": "structured",
                "content": structured_report,
                "metadata": {
                    "questions_processed": len(advisor.question_responses) if hasattr(advisor, 'question_responses') else 0,
                    "model_type": "API" if final_use_api else "Local",
                    "api_provider": final_api_config.get("provider", "openai") if final_use_api else "N/A",
                    "generation_timestamp": pd.Timestamp.now().isoformat()
                }
            },
            "summary": {
                "total_regulations": len(regulations),
                "report_sections": len(structured_report.get("sections", {})),
                "estimated_read_time_minutes": 10  # Fixed estimate for structured report
            }
        }
        
        # Clean the response for JSON serialization (handles numpy types)
        clean_response = clean_data_for_json(response)
        
        return jsonify(clean_response)
        
    except Exception as e:
        logger.error(f"Error in compliance report generation: {e}")
        logger.error(traceback.format_exc())
        return jsonify({
            "error": "Compliance analysis failed",
            "message": str(e)
        }), 500


@app.route("/api/app-categories", methods=["GET"])
def get_app_categories():
    """
    FRONTEND API DOCUMENTATION - APPLICATION CATEGORIES ENDPOINT
    ===========================================================
    
    METHOD: GET
    URL: /app-categories
    DESCRIPTION: Extract unique categorical values from reference applications for form dropdowns
    
    INPUT:
    - No parameters required
    - No request body
    
    PROCESSING:
    - Loads reference applications dataset
    - Extracts unique values from categorical columns
    - Multi-categorical columns (pipe-separated): technologie, protocoles_supportes, formats_donnees_supportes
    - Single-categorical columns: environnement, type_application
    
    OUTPUT FORMAT: JSON
    SUCCESS RESPONSE STRUCTURE:
    {
        "success": true (boolean),
        "data": {
            "technologie": ["Java", "PHP", "Python", ...] (array of strings),
            "protocoles_supportes": ["HTTP", "HTTPS", "LDAP", ...] (array of strings),
            "formats_donnees_supportes": ["JSON", "XML", "CSV", ...] (array of strings),
            "environnement": ["On-premise", "Cloud", "Hybrid", ...] (array of strings),
            "type_application": ["ERP", "LMS", "Portal", ...] (array of strings)
        },
        "message": "Found categories for 5 fields" (string)
    }
    
    ERROR RESPONSES:
    {
        "success": false (boolean),
        "data": {},
        "message": "Applications dataset not loaded" (string)
    }
    
    HTTP STATUS CODES:
    - 200: Success
    - 500: Server error (dataset not loaded)
    """
    try:
        if apps_df is None:
            return jsonify({
                "success": False,
                "data": {},
                "message": "Applications dataset not loaded"
            }), 500
        
        logger.info("Extracting unique categorical values from applications dataset...")
        
        unique_values = {}
        
        # Multi-categorical columns (pipe-separated values)
        multi_cols = ["technologie", "protocoles_supportes", "formats_donnees_supportes"]
        for col in multi_cols:
            if col in apps_df.columns:
                all_values = set()
                for value in apps_df[col].fillna("").tolist():
                    if value and str(value) != "nan":
                        # Split by | and clean each value
                        items = [x.strip() for x in str(value).split("|") if x.strip()]
                        all_values.update(items)
                
                # Sort alphabetically and remove empty values
                unique_values[col] = sorted([v for v in all_values if v])
                logger.info(f"  {col}: {len(unique_values[col])} unique values")
        
        # Single categorical columns (but need to split pipe-separated values)
        single_cols = ["environnement", "type_application"]
        for col in single_cols:
            if col in apps_df.columns:
                all_values = set()
                for value in apps_df[col].fillna("").tolist():
                    if value and str(value) != "nan":
                        # Split by | and clean each value (same as multi-categorical)
                        items = [x.strip() for x in str(value).split("|") if x.strip()]
                        all_values.update(items)
                
                # Sort alphabetically and remove empty values
                unique_values[col] = sorted([v for v in all_values if v])
                logger.info(f"  {col}: {len(unique_values[col])} unique values")
        
        return jsonify({
            "success": True,
            "data": unique_values,
            "message": f"Found categories for {len(unique_values)} fields"
        })
        
    except Exception as e:
        logger.error(f"Error extracting categories: {e}")
        return jsonify({
            "success": False,
            "data": {},
            "message": f"Failed to extract categories: {str(e)}"
        }), 500


@app.route("/interoperability/score", methods=["POST"])
def calculate_interoperability_score():
    """
    FRONTEND API DOCUMENTATION - INTEROPERABILITY SCORE ENDPOINT
    ===========================================================
    
    METHOD: POST
    URL: /interoperability/score
    DESCRIPTION: Calculate interoperability score for a given SI (System Information)
    
    INPUT:
    REQUEST BODY (JSON):
    {
        "applications": [
            {
                "nom_application": "App1" (string),
                "technologie": "Java" (string),
                "protocoles_supportes": "HTTP|HTTPS" (string),
                "formats_donnees_supportes": "JSON|XML" (string),
                ... (other application fields)
            }
        ] (array, required),
        "links": [
            {
                "source": "App1" (string),
                "target": "App2" (string), 
                "weight": 0.8 (float)
            }
        ] (array, optional),
        "config": {
            "alpha1": 0.35 (float, optional),
            "alpha2": 0.40 (float, optional),
            ... (scoring configuration parameters)
        } (object, optional)
    }
    
    PROCESSING:
    - Converts SI applications to DataFrame format
    - Uses interoperability_scoring.py to calculate scores
    - Returns comprehensive scoring metrics and recommendations
    
    OUTPUT FORMAT: JSON
    SUCCESS RESPONSE STRUCTURE:
    {
        "status": "success" (string),
        "data": {
            "score_global": 3.45 (float, 0-5 scale),
            "score_global_normalized": 0.69 (float, 0-1 scale),
            "dimensions": {
                "technique": 3.2 (float),
                "organisationnelle": 3.8 (float),
                "semantique": 3.1 (float),
                "legale": 3.9 (float)
            },
            "parametres": {
                "P1_formats_standards": 75.5 (float),
                "P2_documentation": 68.2 (float),
                ... (detailed parameters)
            },
            "metriques": {
                "M1_technical": 0.642 (float),
                "M2_organizational": 0.756 (float),
                ... (calculated metrics)
            },
            "insights": {
                "most_common_technology": "Java" (string),
                "modernization_rate": 45.5 (float),
                ... (key insights)
            },
            "recommendations": [
                "Consider adopting more standard data formats",
                "Improve application documentation coverage",
                ... (actionable recommendations)
            ],
            "meta": {
                "total_apps": 12 (integer),
                "calculation_method": "apps_only" (string)
            }
        }
    }
    
    ERROR RESPONSES:
    {
        "status": "error" (string),
        "message": "Applications data is required" (string)
    }
    
    HTTP STATUS CODES:
    - 200: Success
    - 400: Bad request (missing/invalid data)
    - 500: Server error
    """
    try:
        # Import the scoring function
        from interoperability_scoring import calculate_apps_interoperability_scores
        
        # Get request data
        request_data = request.get_json()
        
        if not request_data:
            return jsonify({
                "status": "error",
                "message": "No data provided in request body"
            }), 400
        
        # Extract applications (required)
        applications = request_data.get("applications", [])
        if not applications:
            return jsonify({
                "status": "error", 
                "message": "Applications data is required"
            }), 400
        
        # Extract links (optional)
        links = request_data.get("links", [])
        
        # Extract config (optional)
        config = request_data.get("config", None)
        
        logger.info(f"Calculating interoperability score for SI with {len(applications)} applications")
        
        # Convert applications to DataFrame
        apps_df = pd.DataFrame(applications)
        
        # Calculate interoperability scores using apps-only method
        result = calculate_apps_interoperability_scores(apps_df, config)
        
        # Check for calculation errors
        if "error" in result:
            return jsonify({
                "status": "error",
                "message": result["error"]
            }), 400
        
        # Clean the result for JSON serialization
        clean_result = clean_data_for_json(result)
        
        logger.info(f"Interoperability score calculated successfully: {clean_result.get('score_global', 'N/A')}/5.0")
        
        return jsonify({
            "status": "success",
            "data": clean_result
        })
        
    except ImportError as e:
        logger.error(f"Failed to import interoperability_scoring: {e}")
        return jsonify({
            "status": "error",
            "message": "Interoperability scoring module not available"
        }), 500
        
    except Exception as e:
        logger.error(f"Error calculating interoperability score: {e}")
        logger.error(traceback.format_exc())
        return jsonify({
            "status": "error",
            "message": f"Failed to calculate interoperability score: {str(e)}"
        }), 500


@app.route("/generate-report", methods=["POST"])
def generate_interoperability_report():
    """
    FRONTEND API DOCUMENTATION - GENERATE INTEROPERABILITY REPORT ENDPOINT
    ======================================================================
    
    METHOD: POST
    URL: /generate-report
    DESCRIPTION: Generate comprehensive PDF interoperability report combining all analyses with embedded screenshots
    
    INPUT:
    {
        "diagram": {...},
        "applicationPredictions": {...},
        "linkPredictions": {...}, 
        "anomalyResults": {...},
        "screenshots": {
            "appPrediction": "data:image/png;base64,...",
            "linkPrediction": "data:image/png;base64,...",
            "anomalyDetection": "data:image/png;base64,..."
        }
    }
    
    OUTPUT:
    - PDF file download with TNP green theme and Space Grotesk font
    """
    try:
        # Get request data
        data = request.get_json()
        if not data:
            return jsonify({
                "error": "Invalid input", 
                "message": "Request body must contain JSON data"
            }), 400
        
        # Extract components
        diagram = data.get("diagram")
        app_predictions = data.get("applicationPredictions") 
        link_predictions = data.get("linkPredictions")
        anomaly_results = data.get("anomalyResults")
        screenshots = data.get("screenshots", {})
        
        # Validate required data
        if not all([diagram, app_predictions, link_predictions, anomaly_results]):
            return jsonify({
                "error": "Missing required data",
                "message": "All analyses (applications, links, anomalies) must be completed"
            }), 400
        
        logger.info("Generating PDF interoperability report with TNP green theme...")
        
        # Import Improved PDF generator (with error handling)
        try:
            from improved_pdf_generator import ImprovedTNPReportGenerator
            logger.info("ImprovedTNPReportGenerator imported successfully")
        except ImportError as e:
            logger.error(f"Failed to import ImprovedTNPReportGenerator: {e}")
            return jsonify({
                "error": "PDF generator import failed",
                "message": f"ImprovedTNPReportGenerator import error: {str(e)}"
            }), 500
        
        # Create report generator
        try:
            generator = ImprovedTNPReportGenerator()
            logger.info("PDF generator instance created successfully")
        except Exception as e:
            logger.error(f"Failed to create PDF generator: {e}")
            return jsonify({
                "error": "PDF generator creation failed",
                "message": str(e)
            }), 500
        
        # Generate PDF
        pdf_buffer = generator.generate_comprehensive_report(
            diagram=diagram,
            app_predictions=app_predictions,
            link_predictions=link_predictions,
            anomaly_results=anomaly_results,
            screenshots=screenshots
        )
        
        if not pdf_buffer:
            raise Exception("Failed to generate PDF report")
        
        logger.info("PDF report generated successfully")
        
        # Return PDF file
        filename = f"TNP_SI_Rapport_Interoperabilite_{datetime.now().strftime('%Y-%m-%d_%H-%M')}.pdf"
        
        return send_file(
            pdf_buffer,
            as_attachment=True,
            download_name=filename,
            mimetype='application/pdf'
        )
        
    except Exception as e:
        logger.error(f"Error generating PDF report: {e}")
        logger.error(traceback.format_exc())
        return jsonify({
            "error": "PDF report generation failed",
            "message": str(e)
        }), 500


@app.errorhandler(404)
def not_found(error):
    """Handle 404 errors"""
    return (
        jsonify(
            {"error": "Not found", "message": "The requested endpoint does not exist"}
        ),
        404,
    )


if __name__ == "__main__":
    # Load datasets and predictor on startup
    logger.info("Starting Compliance Pipeline API Server...")

    if load_datasets():
        logger.info("Datasets loaded successfully")

        # Try to load predictor (optional - server can run without it)
        if load_predictor():
            logger.info("GCN predictor loaded successfully")
        else:
            logger.warning(
                "GCN predictor failed to load - /predict endpoint will not be available"
            )

        logger.info(f"Server starting on http://localhost:5000")

        # Run Flask development server
        app.run(host="0.0.0.0", port=5000, debug=True)
    else:
        logger.error("Failed to load datasets. Server cannot start.")
