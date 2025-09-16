"""
Test Client for Compliance Pipeline API Server
Simulates frontend requests to test all API endpoints
"""

import requests
import json
import time
from typing import Dict, Any, List, Optional


class CompliancePipelineAPITester:
    """Test client for the Compliance Pipeline API"""

    def __init__(self, base_url: str = "http://localhost:5000"):
        self.base_url = base_url
        self.session = requests.Session()
        self.session.headers.update(
            {"Content-Type": "application/json", "Accept": "application/json"}
        )

    def test_health_check(self) -> Dict[str, Any]:
        """Test the health check endpoint (GET /)"""
        print("🔍 Testing health check endpoint...")

        try:
            response = self.session.get(f"{self.base_url}/")
            response.raise_for_status()

            data = response.json()
            print(f"✅ Health check successful")
            print(f"   Status: {data.get('status')}")
            print(f"   Service: {data.get('service')}")
            print(f"   Version: {data.get('version')}")
            print(f"   Predictor loaded: {data.get('predictor_loaded')}")
            print(f"   Available endpoints: {len(data.get('endpoints', []))}")

            return data

        except requests.exceptions.RequestException as e:
            print(f"❌ Health check failed: {e}")
            return {"error": str(e)}

    def test_get_datasets(self) -> Dict[str, Any]:
        """Test the datasets endpoint (GET /datasets)"""
        print("\n🔍 Testing datasets endpoint...")

        try:
            response = self.session.get(f"{self.base_url}/datasets")
            response.raise_for_status()

            data = response.json()
            print(f"✅ Datasets retrieved successfully")
            print(f"   Applications count: {data['data']['applications']['count']}")
            print(f"   Links count: {data['data']['links']['count']}")
            print(f"   Timestamp: {data['summary']['timestamp']}")

            return data

        except requests.exceptions.RequestException as e:
            print(f"❌ Datasets retrieval failed: {e}")
            return {"error": str(e)}

    def test_get_apps(self) -> Dict[str, Any]:
        """Test the applications endpoint (GET /apps)"""
        print("\n🔍 Testing applications endpoint...")

        try:
            response = self.session.get(f"{self.base_url}/apps")
            response.raise_for_status()

            data = response.json()
            print(f"✅ Applications retrieved successfully")
            print(f"   Count: {data['data']['count']}")
            print(f"   Columns: {len(data['data']['columns'])}")

            # Show first few app names if available
            apps = data["data"]["applications"]
            if apps and len(apps) > 0:
                app_names = [app.get("nom_application", "Unknown") for app in apps[:3]]
                print(f"   Sample apps: {', '.join(app_names)}...")

            return data

        except requests.exceptions.RequestException as e:
            print(f"❌ Applications retrieval failed: {e}")
            return {"error": str(e)}

    def test_get_links(self) -> Dict[str, Any]:
        """Test the links endpoint (GET /links)"""
        print("\n🔍 Testing links endpoint...")

        try:
            response = self.session.get(f"{self.base_url}/links")
            response.raise_for_status()

            data = response.json()
            print(f"✅ Links retrieved successfully")
            print(f"   Count: {data['data']['count']}")
            print(f"   Columns: {len(data['data']['columns'])}")

            # Show first few links if available
            links = data["data"]["links"]
            if links and len(links) > 0:
                sample_links = []
                for link in links[:3]:
                    source = link.get("source", "Unknown")
                    target = link.get("target", "Unknown")
                    weight = link.get("weight", 0)
                    sample_links.append(f"{source} -> {target} ({weight})")
                print(f"   Sample links: {'; '.join(sample_links)}")

            return data

        except requests.exceptions.RequestException as e:
            print(f"❌ Links retrieval failed: {e}")
            return {"error": str(e)}

    def test_predict_simple(self) -> Dict[str, Any]:
        """Test the prediction endpoint with a simple SI"""
        print("\n🔍 Testing prediction endpoint (simple SI)...")

        # Simple test SI
        test_si = {
            "apps": [
                {
                    "nom_application": "GitLab",
                    "technologie": "Ruby|JavaScript",
                    "protocoles_supportes": "HTTP|SSH|Git",
                    "formats_donnees_supportes": "JSON|XML|YAML",
                    "environnement": "Production",
                    "type_application": "Version Control",
                },
                {
                    "nom_application": "Apache",
                    "technologie": "C|C++",
                    "protocoles_supportes": "HTTP|HTTPS",
                    "formats_donnees_supportes": "HTML|JSON",
                    "environnement": "Production",
                    "type_application": "Web Server",
                },
            ],
            "links": [{"source": "GitLab", "target": "Apache", "weight": 0.8}],
            "top_k": 5,
        }

        return self._make_prediction_request(test_si, "simple")

    def test_predict_complex(self) -> Dict[str, Any]:
        """Test the prediction endpoint with a complex SI"""
        print("\n🔍 Testing prediction endpoint (complex SI)...")

        # Complex test SI with more apps and links
        test_si = {
            "apps": [
                {
                    "nom_application": "Moodle",
                    "technologie": "PHP|MySQL",
                    "protocoles_supportes": "HTTP|HTTPS|LDAP",
                    "formats_donnees_supportes": "HTML|JSON|XML|SCORM",
                    "environnement": "Production",
                    "type_application": "LMS",
                },
                {
                    "nom_application": "Apache",
                    "technologie": "C|C++",
                    "protocoles_supportes": "HTTP|HTTPS",
                    "formats_donnees_supportes": "HTML|JSON",
                    "environnement": "Production",
                    "type_application": "Web Server",
                },
                {
                    "nom_application": "MariaDB",
                    "technologie": "C|C++",
                    "protocoles_supportes": "MySQL|TCP",
                    "formats_donnees_supportes": "SQL|Binary",
                    "environnement": "Production",
                    "type_application": "Database",
                },
                {
                    "nom_application": "Nextcloud",
                    "technologie": "PHP|JavaScript",
                    "protocoles_supportes": "HTTP|HTTPS|WebDAV",
                    "formats_donnees_supportes": "Files|JSON|CalDAV|CardDAV",
                    "environnement": "Production",
                    "type_application": "File Storage",
                },
            ],
            "links": [
                {"source": "Moodle", "target": "Apache", "weight": 1.0},
                {"source": "Moodle", "target": "MariaDB", "weight": 1.0},
                {"source": "Apache", "target": "Nextcloud", "weight": 0.6},
                {"source": "Nextcloud", "target": "MariaDB", "weight": 0.7},
            ],
            "top_k": 10,
        }

        return self._make_prediction_request(test_si, "complex")

    def test_predict_minimal(self) -> Dict[str, Any]:
        """Test the prediction endpoint with minimal SI (single app, no links)"""
        print("\n🔍 Testing prediction endpoint (minimal SI)...")

        # Minimal test SI
        test_si = {
            "apps": [
                {
                    "nom_application": "PostgreSQL",
                    "technologie": "C|SQL",
                    "protocoles_supportes": "TCP|PostgreSQL",
                    "formats_donnees_supportes": "SQL|Binary|JSON",
                    "environnement": "Production",
                    "type_application": "Database",
                }
            ],
            "links": [],
            "top_k": 3,
        }

        return self._make_prediction_request(test_si, "minimal")

    def _make_prediction_request(
        self, si_data: Dict[str, Any], test_type: str
    ) -> Dict[str, Any]:
        """Helper method to make prediction request"""
        try:
            print(
                f"   Sending {test_type} SI with {len(si_data['apps'])} apps, {len(si_data['links'])} links..."
            )

            response = self.session.post(f"{self.base_url}/predict", json=si_data)
            response.raise_for_status()

            data = response.json()
            print(f"✅ Prediction successful ({test_type})")
            print(
                f"   SI info: {data['si_info']['num_apps']} apps, {data['si_info']['num_links']} links"
            )
            print(f"   Top predictions:")

            for i, pred in enumerate(data["predictions"][:3], 1):
                print(
                    f"     {i}. {pred['application']} ({pred['confidence_percentage']})"
                )

            return data

        except requests.exceptions.RequestException as e:
            print(f"❌ Prediction failed ({test_type}): {e}")
            if hasattr(e, "response") and e.response is not None:
                try:
                    error_data = e.response.json()
                    print(
                        f"   Server error: {error_data.get('message', 'Unknown error')}"
                    )
                except:
                    print(f"   HTTP {e.response.status_code}: {e.response.text[:200]}")
            return {"error": str(e)}

    def test_predict_invalid(self) -> Dict[str, Any]:
        """Test the prediction endpoint with invalid data"""
        print("\n🔍 Testing prediction endpoint (invalid data)...")

        # Test with empty apps
        invalid_si = {"apps": [], "links": [], "top_k": 5}

        try:
            response = self.session.post(f"{self.base_url}/predict", json=invalid_si)

            if response.status_code == 400:
                data = response.json()
                print(f"✅ Invalid data correctly rejected")
                print(f"   Error: {data.get('error')}")
                print(f"   Message: {data.get('message')}")
                return data
            else:
                print(f"⚠️  Expected 400 error but got {response.status_code}")
                return {"unexpected_status": response.status_code}

        except requests.exceptions.RequestException as e:
            print(f"❌ Invalid data test failed: {e}")
            return {"error": str(e)}

    def test_anomaly_simple(self) -> Dict[str, Any]:
        """Test the anomaly detection endpoint with a simple SI"""
        print("\n🔍 Testing anomaly detection endpoint (simple SI)...")

        # Simple test SI with potentially anomalous apps
        test_si = {
            "apps": [
                {
                    "nom_application": "Moodle",
                    "type_application": "LMS|Web",
                    "technologie": "PHP|MySQL",
                    "architecture": "Modulaire",
                    "base_donnees": "MySQL|PostgreSQL",
                    "environnement": "Production",
                    "description_complete": "Learning Management System",
                    "fonctionnalites_principales": "Course management, User enrollment",
                    "secteur_utilisation": "Education",
                    "protocoles_supportes": "HTTP|HTTPS|LDAP",
                    "formats_donnees_supportes": "HTML|JSON|XML|SCORM",
                    "integration_capabilities": "Web Services|API",
                    "license_type": "Open Source",
                    "target_users": "Educational institutions",
                    "sous_domaine": "Scolarite",
                    "fonction": "Education",
                    "mood": "educational",
                },
                {
                    "nom_application": "PostgreSQL",
                    "type_application": "Database",
                    "technologie": "C|SQL",
                    "architecture": "Client-Server",
                    "base_donnees": "PostgreSQL",
                    "environnement": "Production",
                    "description_complete": "Open source relational database",
                    "fonctionnalites_principales": "Data storage, Query processing",
                    "secteur_utilisation": "General purpose",
                    "protocoles_supportes": "TCP|PostgreSQL",
                    "formats_donnees_supportes": "SQL|Binary|JSON",
                    "integration_capabilities": "JDBC|ODBC",
                    "license_type": "Open Source",
                    "target_users": "Developers",
                    "sous_domaine": "Infrastructure",
                    "fonction": "Database",
                    "mood": "technical_development",
                },
                {
                    "nom_application": "Photoshop",  # Potentially anomalous in educational context
                    "type_application": "Graphics",
                    "technologie": "C++",
                    "architecture": "Desktop",
                    "base_donnees": "File-based",
                    "environnement": "Desktop",
                    "description_complete": "Image editing software",
                    "fonctionnalites_principales": "Photo editing, Graphics design",
                    "secteur_utilisation": "Creative industries",
                    "protocoles_supportes": "HTTP",
                    "formats_donnees_supportes": "PSD|JPG|PNG",
                    "integration_capabilities": "Plugin API",
                    "license_type": "Propriétaire",
                    "target_users": "Graphic designers",
                    "sous_domaine": "Creative",
                    "fonction": "Graphics",
                    "mood": "business_enterprise",
                },
            ],
            "links": [{"source": "Moodle", "target": "PostgreSQL", "weight": 0.9}],
        }

        return self._make_anomaly_request(test_si, "simple")

    def test_anomaly_complex(self) -> Dict[str, Any]:
        """Test the anomaly detection endpoint with a complex SI"""
        print("\n🔍 Testing anomaly detection endpoint (complex SI)...")

        # Complex test SI with mix of coherent and potentially anomalous apps
        test_si = {
            "apps": [
                # Educational core
                {
                    "nom_application": "Moodle",
                    "type_application": "LMS|Web",
                    "technologie": "PHP|MySQL",
                    "architecture": "Modulaire",
                    "base_donnees": "MySQL|PostgreSQL",
                    "environnement": "Production",
                    "description_complete": "Learning Management System",
                    "fonctionnalites_principales": "Course management, User enrollment",
                    "secteur_utilisation": "Education",
                    "protocoles_supportes": "HTTP|HTTPS|LDAP",
                    "formats_donnees_supportes": "HTML|JSON|XML|SCORM",
                    "integration_capabilities": "Web Services|API",
                    "license_type": "Open Source",
                    "target_users": "Educational institutions",
                    "sous_domaine": "Scolarite",
                    "fonction": "Education",
                    "mood": "educational",
                },
                {
                    "nom_application": "GitLab",
                    "type_application": "Version Control|Web",
                    "technologie": "Ruby|JavaScript",
                    "architecture": "Web-based",
                    "base_donnees": "PostgreSQL",
                    "environnement": "Production",
                    "description_complete": "Git repository management platform",
                    "fonctionnalites_principales": "Source control, CI/CD, Issue tracking",
                    "secteur_utilisation": "Software development",
                    "protocoles_supportes": "HTTP|SSH|Git",
                    "formats_donnees_supportes": "JSON|XML|YAML",
                    "integration_capabilities": "REST API|Webhooks",
                    "license_type": "Open Source",
                    "target_users": "Developers",
                    "sous_domaine": "Development",
                    "fonction": "Development",
                    "mood": "technical_development",
                },
                {
                    "nom_application": "Apache",
                    "type_application": "Web Server",
                    "technologie": "C|C++",
                    "architecture": "Modulaire",
                    "base_donnees": "None",
                    "environnement": "Production",
                    "description_complete": "HTTP web server",
                    "fonctionnalites_principales": "Web serving, Load balancing",
                    "secteur_utilisation": "Web hosting",
                    "protocoles_supportes": "HTTP|HTTPS",
                    "formats_donnees_supportes": "HTML|JSON",
                    "integration_capabilities": "Modules|CGI",
                    "license_type": "Open Source",
                    "target_users": "System administrators",
                    "sous_domaine": "Infrastructure",
                    "fonction": "Web Server",
                    "mood": "technical_development",
                },
                {
                    "nom_application": "PostgreSQL",
                    "type_application": "Database",
                    "technologie": "C|SQL",
                    "architecture": "Client-Server",
                    "base_donnees": "PostgreSQL",
                    "environnement": "Production",
                    "description_complete": "Open source relational database",
                    "fonctionnalites_principales": "Data storage, Query processing",
                    "secteur_utilisation": "General purpose",
                    "protocoles_supportes": "TCP|PostgreSQL",
                    "formats_donnees_supportes": "SQL|Binary|JSON",
                    "integration_capabilities": "JDBC|ODBC",
                    "license_type": "Open Source",
                    "target_users": "Developers",
                    "sous_domaine": "Infrastructure",
                    "fonction": "Database",
                    "mood": "technical_development",
                },
                # Potentially anomalous apps
                {
                    "nom_application": "AutoCAD",
                    "type_application": "CAD",
                    "technologie": "C++",
                    "architecture": "Desktop",
                    "base_donnees": "File-based",
                    "environnement": "Desktop",
                    "description_complete": "Computer-aided design software",
                    "fonctionnalites_principales": "2D/3D design, Drafting",
                    "secteur_utilisation": "Engineering, Architecture",
                    "protocoles_supportes": "TCP",
                    "formats_donnees_supportes": "DWG|DXF",
                    "integration_capabilities": "API|Plugins",
                    "license_type": "Propriétaire",
                    "target_users": "Engineers, Architects",
                    "sous_domaine": "Design",
                    "fonction": "CAD",
                    "mood": "business_enterprise",
                },
                {
                    "nom_application": "Photoshop",
                    "type_application": "Graphics",
                    "technologie": "C++",
                    "architecture": "Desktop",
                    "base_donnees": "File-based",
                    "environnement": "Desktop",
                    "description_complete": "Image editing software",
                    "fonctionnalites_principales": "Photo editing, Graphics design",
                    "secteur_utilisation": "Creative industries",
                    "protocoles_supportes": "HTTP",
                    "formats_donnees_supportes": "PSD|JPG|PNG",
                    "integration_capabilities": "Plugin API",
                    "license_type": "Propriétaire",
                    "target_users": "Graphic designers",
                    "sous_domaine": "Creative",
                    "fonction": "Graphics",
                    "mood": "business_enterprise",
                },
            ],
            "links": [
                {"source": "Moodle", "target": "Apache", "weight": 1.0},
                {"source": "Moodle", "target": "PostgreSQL", "weight": 1.0},
                {"source": "GitLab", "target": "Apache", "weight": 0.8},
                {"source": "Apache", "target": "PostgreSQL", "weight": 0.6},
            ],
        }

        return self._make_anomaly_request(test_si, "complex")

    def _make_anomaly_request(
        self, si_data: Dict[str, Any], test_type: str
    ) -> Dict[str, Any]:
        """Helper method to make anomaly detection request"""
        try:
            print(
                f"   Analyzing {test_type} SI with {len(si_data['apps'])} apps, {len(si_data['links'])} links..."
            )

            response = self.session.post(f"{self.base_url}/anomaly", json=si_data)
            response.raise_for_status()

            data = response.json()
            print(f"✅ Anomaly detection successful ({test_type})")
            print(f"   SI score: {data['si_info']['baseline_score']:.2f}/5.0")
            print(
                f"   Anomalies: {data['anomaly_summary']['anomalous_apps_count']} apps ({data['anomaly_summary']['anomaly_rate_percentage']})"
            )
            print(f"   Assessment: {data['performance_assessment']['overall_rating']}")

            if data["anomalous_applications"]:
                print(f"   Top anomalous apps:")
                for app in data["anomalous_applications"][:2]:
                    print(
                        f"     - {app['name']}: score={app['anomaly_score']:.3f}, impact={app['removal_impact_percentage']}"
                    )

            if data["optimization_recommendations"]:
                print(f"   Removal recommendations:")
                for rec in data["optimization_recommendations"][:2]:
                    print(
                        f"     - {rec['name']}: {rec['improvement_percentage']} ({rec['priority']} priority)"
                    )

            return data

        except requests.exceptions.RequestException as e:
            print(f"❌ Anomaly detection failed ({test_type}): {e}")
            if hasattr(e, "response") and e.response is not None:
                try:
                    error_data = e.response.json()
                    print(
                        f"   Server error: {error_data.get('message', 'Unknown error')}"
                    )
                except:
                    print(f"   HTTP {e.response.status_code}: {e.response.text[:200]}")
            return {"error": str(e)}

    def test_link_predict_simple(self) -> Dict[str, Any]:
        """Test the link prediction endpoint with a simple SI"""
        print("\n🔍 Testing link prediction endpoint (simple SI)...")

        # Use actual apps from the dataset that worked in standalone test
        test_si = {
            "apps": [
                {
                    "nom_application": "MOODLE",
                    "type_application": "LMS|Web",
                    "technologie": "PHP|MySQL",
                    "architecture": "Modulaire",
                    "base_donnees": "MySQL|PostgreSQL",
                    "environnement": "Production",
                    "description_complete": "Learning Management System",
                    "fonctionnalites_principales": "Course management, User enrollment",
                    "secteur_utilisation": "Education",
                    "protocoles_supportes": "HTTP|HTTPS|LDAP",
                    "formats_donnees_supportes": "HTML|JSON|XML|SCORM",
                    "integration_capabilities": "Web Services|API",
                    "license_type": "Open Source",
                    "target_users": "Educational institutions",
                    "sous_domaine": "Scolarite",
                    "fonction": "Education",
                    "mood": "educational",
                },
                {
                    "nom_application": "Jenkins",
                    "type_application": "CI/CD|Web",
                    "technologie": "Java|JavaScript",
                    "architecture": "Plugin-based",
                    "base_donnees": "File-based",
                    "environnement": "Production",
                    "description_complete": "Continuous Integration server",
                    "fonctionnalites_principales": "Build automation, CI/CD pipelines",
                    "secteur_utilisation": "Software development",
                    "protocoles_supportes": "HTTP|SSH",
                    "formats_donnees_supportes": "JSON|XML",
                    "integration_capabilities": "REST API|Plugins",
                    "license_type": "Open Source",
                    "target_users": "Developers",
                    "sous_domaine": "Development",
                    "fonction": "CI/CD",
                    "mood": "technical_development",
                },
                {
                    "nom_application": "Nextcloud",
                    "type_application": "File Storage|Web",
                    "technologie": "PHP|JavaScript",
                    "architecture": "Web-based",
                    "base_donnees": "MySQL|PostgreSQL",
                    "environnement": "Production",
                    "description_complete": "Cloud storage platform",
                    "fonctionnalites_principales": "File sharing, Collaboration",
                    "secteur_utilisation": "General purpose",
                    "protocoles_supportes": "HTTP|HTTPS|WebDAV",
                    "formats_donnees_supportes": "Files|JSON|CalDAV",
                    "integration_capabilities": "REST API|Apps",
                    "license_type": "Open Source",
                    "target_users": "Organizations",
                    "sous_domaine": "Collaboration",
                    "fonction": "File Storage",
                    "mood": "business_enterprise",
                },
            ],
            "links": [{"source": "MOODLE", "target": "Jenkins", "weight": 0.6}],
            "max_predictions": 8,
            "min_similarity": 0.1,  # Lower threshold for more predictions
            "optimization_mode": "quantity",  # More permissive mode
        }

        return self._make_link_prediction_request(test_si, "simple")

    def test_link_predict_complex(self) -> Dict[str, Any]:
        """Test the link prediction endpoint with a complex SI"""
        print("\n🔍 Testing link prediction endpoint (complex SI)...")

        # Complex SI using apps from successful standalone test
        test_si = {
            "apps": [
                {
                    "nom_application": "ServiceNow",
                    "type_application": "Service Management|Web",
                    "technologie": "JavaScript|Java",
                    "architecture": "Cloud-based",
                    "base_donnees": "MySQL",
                    "environnement": "Cloud",
                    "description_complete": "IT service management platform",
                    "fonctionnalites_principales": "Incident management, Service catalog",
                    "secteur_utilisation": "IT Services",
                    "protocoles_supportes": "HTTP|HTTPS|REST",
                    "formats_donnees_supportes": "JSON|XML",
                    "integration_capabilities": "REST API|Webhooks",
                    "license_type": "Propriétaire",
                    "target_users": "IT professionals",
                    "sous_domaine": "IT Management",
                    "fonction": "Service Management",
                    "mood": "business_enterprise",
                },
                {
                    "nom_application": "MOODLE",
                    "type_application": "LMS|Web",
                    "technologie": "PHP|MySQL",
                    "architecture": "Modulaire",
                    "base_donnees": "MySQL|PostgreSQL",
                    "environnement": "Production",
                    "description_complete": "Learning Management System",
                    "fonctionnalites_principales": "Course management, User enrollment",
                    "secteur_utilisation": "Education",
                    "protocoles_supportes": "HTTP|HTTPS|LDAP",
                    "formats_donnees_supportes": "HTML|JSON|XML|SCORM",
                    "integration_capabilities": "Web Services|API",
                    "license_type": "Open Source",
                    "target_users": "Educational institutions",
                    "sous_domaine": "Scolarite",
                    "fonction": "Education",
                    "mood": "educational",
                },
                {
                    "nom_application": "Jenkins",
                    "type_application": "CI/CD|Web",
                    "technologie": "Java|JavaScript",
                    "architecture": "Plugin-based",
                    "base_donnees": "File-based",
                    "environnement": "Production",
                    "description_complete": "Continuous Integration server",
                    "fonctionnalites_principales": "Build automation, CI/CD pipelines",
                    "secteur_utilisation": "Software development",
                    "protocoles_supportes": "HTTP|SSH",
                    "formats_donnees_supportes": "JSON|XML",
                    "integration_capabilities": "REST API|Plugins",
                    "license_type": "Open Source",
                    "target_users": "Developers",
                    "sous_domaine": "Development",
                    "fonction": "CI/CD",
                    "mood": "technical_development",
                },
                {
                    "nom_application": "LibGuides",
                    "type_application": "Content Management|Web",
                    "technologie": "HTML|JavaScript",
                    "architecture": "Web-based",
                    "base_donnees": "MySQL",
                    "environnement": "Cloud",
                    "description_complete": "Library guide management system",
                    "fonctionnalites_principales": "Guide creation, Resource management",
                    "secteur_utilisation": "Libraries, Education",
                    "protocoles_supportes": "HTTP|HTTPS",
                    "formats_donnees_supportes": "HTML|JSON",
                    "integration_capabilities": "API|Widgets",
                    "license_type": "Propriétaire",
                    "target_users": "Librarians",
                    "sous_domaine": "Library_research",
                    "fonction": "Content Management",
                    "mood": "library_research",
                },
                {
                    "nom_application": "GAIA",
                    "type_application": "Training Management",
                    "technologie": "Java",
                    "architecture": "Web-based",
                    "base_donnees": "Oracle",
                    "environnement": "Production",
                    "description_complete": "Training and professional development management",
                    "fonctionnalites_principales": "Training planning, Skills management",
                    "secteur_utilisation": "Public sector, Education",
                    "protocoles_supportes": "HTTP|HTTPS",
                    "formats_donnees_supportes": "XML|PDF",
                    "integration_capabilities": "Web Services",
                    "license_type": "Propriétaire",
                    "target_users": "HR managers, Training coordinators",
                    "sous_domaine": "RH",
                    "fonction": "Training",
                    "mood": "educational",
                },
            ],
            "links": [
                {"source": "MOODLE", "target": "LibGuides", "weight": 0.7},
                {"source": "Jenkins", "target": "GAIA", "weight": 0.5},
            ],
            "max_predictions": 10,
            "min_similarity": 0.15,  # Lower threshold
            "optimization_mode": "quantity",
        }

        return self._make_link_prediction_request(test_si, "complex")

    def _make_link_prediction_request(
        self, si_data: Dict[str, Any], test_type: str
    ) -> Dict[str, Any]:
        """Helper method to make link prediction request"""
        try:
            print(
                f"   Predicting links for {test_type} SI with {len(si_data['apps'])} apps, {len(si_data['links'])} current links..."
            )
            print(
                f"   Mode: {si_data.get('optimization_mode', 'balanced')}, Max predictions: {si_data.get('max_predictions', 10)}"
            )

            response = self.session.post(f"{self.base_url}/links/predict", json=si_data)
            response.raise_for_status()

            data = response.json()
            print(f"✅ Link prediction successful ({test_type})")
            print(f"   SI baseline score: {data['si_info']['baseline_score']:.2f}/5.0")
            print(
                f"   Predictions: {data['link_predictions']['total_predictions']} potential links"
            )
            print(
                f"   Network density: {data['network_analysis']['network_metrics'].get('network_density', 0):.3f}"
            )

            if data["link_predictions"]["predicted_links"]:
                print(f"   Top predicted links:")
                for link in data["link_predictions"]["top_recommendations"]:
                    print(
                        f"     - {link['source']} ↔ {link['target']} ({link['confidence_percentage']})"
                    )

            if data["implementation_priority"]:
                print(f"   Implementation priority:")
                for priority in data["implementation_priority"][:2]:
                    print(
                        f"     #{priority['rank']} {priority['source']} ↔ {priority['target']} - {priority['recommendation']}"
                    )

            cost_benefit = data["cost_benefit_analysis"]
            print(
                f"   ROI: {cost_benefit['roi']:.2f} (benefit: {cost_benefit['expected_benefit']:.3f})"
            )

            return data

        except requests.exceptions.RequestException as e:
            print(f"❌ Link prediction failed ({test_type}): {e}")
            if hasattr(e, "response") and e.response is not None:
                try:
                    error_data = e.response.json()
                    print(
                        f"   Server error: {error_data.get('message', 'Unknown error')}"
                    )
                except:
                    print(f"   HTTP {e.response.status_code}: {e.response.text[:200]}")
            return {"error": str(e)}

    def test_compliance_simple(self) -> Dict[str, Any]:
        """Test the compliance report endpoint with a simple SI"""
        print("\n🔍 Testing compliance report endpoint (simple SI)...")

        # Simple test SI for compliance analysis
        test_si = {
            "apps": [
                {
                    "nom_application": "Moodle",
                    "type_application": "LMS",
                    "fonction": "Plateforme pédagogique",
                    "technologie": "PHP|MySQL",
                    "architecture": "Web",
                    "base_donnees": "MySQL",
                    "environnement": "Production",
                    "secteur_utilisation": "Education",
                    "target_users": "Étudiants, Enseignants",
                    "license_type": "Open Source",
                    "protocoles_supportes": "HTTP|HTTPS|LDAP",
                    "formats_donnees_supportes": "HTML|JSON|XML|SCORM",
                    "integration_capabilities": "Web Services|API",
                    "donnees_personnelles": True,
                    "niveau_criticite": "Medium",
                    "niveau_conformite_rgaa": "AA",
                    "localisation_donnees": "EU",
                    "date_derniere_revision": "2023-12-01",
                },
                {
                    "nom_application": "LDAP",
                    "type_application": "Directory",
                    "fonction": "Annuaire",
                    "technologie": "C",
                    "architecture": "Client-serveur",
                    "base_donnees": "LDAP",
                    "environnement": "On-premise",
                    "secteur_utilisation": "Administrative",
                    "target_users": "Tous",
                    "license_type": "Open Source",
                    "protocoles_supportes": "LDAP",
                    "formats_donnees_supportes": "LDIF",
                    "integration_capabilities": "LDAP Protocol",
                    "donnees_personnelles": True,
                    "niveau_criticite": "High",
                    "niveau_conformite_rgaa": "NA",
                    "localisation_donnees": "EU",
                    "date_derniere_revision": "2023-09-10",
                },
            ],
            "links": [
                {
                    "source_app": "Moodle",
                    "target_app": "LDAP",
                    "pattern_integration": "LDAP Auth",
                    "mode_communication": "Synchrone",
                    "protocole_transport": "LDAP",
                    "format_donnees": "LDIF",
                    "criticite_liaison": "Medium",
                    "authentification": "LDAP",
                    "chiffrement": "TLS",
                    "donnees_sensibles": False,
                    "supervision_active": True,
                    "weight": 0.8,
                }
            ],
            "regulations": ["RGPD", "PSSI", "RGAA"],
            "use_api": False,  # Use local models for testing
        }

        return self._make_compliance_request(test_si, "simple")

    def test_compliance_complex(self) -> Dict[str, Any]:
        """Test the compliance report endpoint with a complex SI"""
        print("\n🔍 Testing compliance report endpoint (complex SI)...")

        # Complex test SI with multiple apps and compliance scenarios
        test_si = {
            "apps": [
                {
                    "nom_application": "SIFAC",
                    "type_application": "ERP",
                    "fonction": "Gestion financière",
                    "technologie": "Java",
                    "architecture": "Web",
                    "base_donnees": "Oracle",
                    "environnement": "On-premise",
                    "secteur_utilisation": "Administrative",
                    "target_users": "Personnel administratif",
                    "license_type": "Commercial",
                    "protocoles_supportes": "SOAP|REST",
                    "formats_donnees_supportes": "XML|JSON",
                    "integration_capabilities": "High",
                    "donnees_personnelles": True,
                    "niveau_criticite": "High",
                    "niveau_conformite_rgaa": "NC",
                    "localisation_donnees": "EU",
                    "date_derniere_revision": "2023-06-01",
                },
                {
                    "nom_application": "Apogée",
                    "type_application": "ERP",
                    "fonction": "Gestion scolarité",
                    "technologie": "Java",
                    "architecture": "Client-serveur",
                    "base_donnees": "Oracle",
                    "environnement": "On-premise",
                    "secteur_utilisation": "Academic",
                    "target_users": "Étudiants, Personnel",
                    "license_type": "Commercial",
                    "protocoles_supportes": "SOAP",
                    "formats_donnees_supportes": "XML",
                    "integration_capabilities": "Medium",
                    "donnees_personnelles": True,
                    "niveau_criticite": "Critical",
                    "niveau_conformite_rgaa": "NC",
                    "localisation_donnees": "EU",
                    "date_derniere_revision": "2023-03-15",
                },
                {
                    "nom_application": "SharePoint",
                    "type_application": "Portal",
                    "fonction": "Collaboration",
                    "technologie": ".NET",
                    "architecture": "Web",
                    "base_donnees": "SQL Server",
                    "environnement": "Hybrid",
                    "secteur_utilisation": "Administrative",
                    "target_users": "Personnel",
                    "license_type": "Commercial",
                    "protocoles_supportes": "REST|SOAP",
                    "formats_donnees_supportes": "JSON|XML",
                    "integration_capabilities": "High",
                    "donnees_personnelles": False,
                    "niveau_criticite": "Medium",
                    "niveau_conformite_rgaa": "A",
                    "localisation_donnees": "Mixte",
                    "date_derniere_revision": "2023-07-20",
                },
            ],
            "links": [
                {
                    "source_app": "SIFAC",
                    "target_app": "LDAP",
                    "pattern_integration": "Point-to-Point",
                    "mode_communication": "Synchrone",
                    "protocole_transport": "LDAP",
                    "format_donnees": "LDIF",
                    "criticite_liaison": "High",
                    "authentification": "LDAP",
                    "chiffrement": "TLS",
                    "donnees_sensibles": True,
                    "supervision_active": True,
                    "weight": 1.0,
                },
                {
                    "source_app": "Apogée",
                    "target_app": "LDAP",
                    "pattern_integration": "Point-to-Point",
                    "mode_communication": "Synchrone",
                    "protocole_transport": "LDAP",
                    "format_donnees": "LDIF",
                    "criticite_liaison": "Critical",
                    "authentification": "LDAP",
                    "chiffrement": "TLS",
                    "donnees_sensibles": True,
                    "supervision_active": True,
                    "weight": 1.0,
                },
            ],
            "regulations": ["RGPD", "PSSI", "RGAA"],
            "use_api": False,  # Use local models
        }

        return self._make_compliance_request(test_si, "complex")

    def test_compliance_api_openai(self) -> Dict[str, Any]:
        """Test the compliance report endpoint with OpenAI API (inspired by main function)"""
        print(
            "\n🔍 Testing compliance report endpoint (OpenAI API - inspired by main)..."
        )

        # Create sample SI similar to the main function approach
        test_si = {
            "apps": [
                {
                    "nom_application": "SIFAC",
                    "type_application": "ERP",
                    "fonction": "Gestion financière",
                    "technologie": "Java",
                    "architecture": "Web",
                    "base_donnees": "Oracle",
                    "environnement": "On-premise",
                    "secteur_utilisation": "Administrative",
                    "target_users": "Personnel administratif",
                    "license_type": "Commercial",
                    "protocoles_supportes": "SOAP|REST",
                    "formats_donnees_supportes": "XML|JSON",
                    "integration_capabilities": "High",
                    "donnees_personnelles": True,
                    "niveau_criticite": "High",
                    "niveau_conformite_rgaa": "NC",
                    "localisation_donnees": "EU",
                    "date_derniere_revision": "2023-06-01",
                },
                {
                    "nom_application": "Apogée",
                    "type_application": "ERP",
                    "fonction": "Gestion scolarité",
                    "technologie": "Java",
                    "architecture": "Client-serveur",
                    "base_donnees": "Oracle",
                    "environnement": "On-premise",
                    "secteur_utilisation": "Academic",
                    "target_users": "Étudiants, Personnel",
                    "license_type": "Commercial",
                    "protocoles_supportes": "SOAP",
                    "formats_donnees_supportes": "XML",
                    "integration_capabilities": "Medium",
                    "donnees_personnelles": True,
                    "niveau_criticite": "Critical",
                    "niveau_conformite_rgaa": "NC",
                    "localisation_donnees": "EU",
                    "date_derniere_revision": "2023-03-15",
                },
                {
                    "nom_application": "Moodle",
                    "type_application": "LMS",
                    "fonction": "Plateforme pédagogique",
                    "technologie": "PHP",
                    "architecture": "Web",
                    "base_donnees": "MySQL",
                    "environnement": "Cloud",
                    "secteur_utilisation": "Academic",
                    "target_users": "Étudiants, Enseignants",
                    "license_type": "Open Source",
                    "protocoles_supportes": "REST|LDAP",
                    "formats_donnees_supportes": "JSON|XML",
                    "integration_capabilities": "High",
                    "donnees_personnelles": True,
                    "niveau_criticite": "Medium",
                    "niveau_conformite_rgaa": "AA",
                    "localisation_donnees": "EU",
                    "date_derniere_revision": "2023-12-01",
                },
                {
                    "nom_application": "LDAP",
                    "type_application": "Directory",
                    "fonction": "Annuaire",
                    "technologie": "C",
                    "architecture": "Client-serveur",
                    "base_donnees": "LDAP",
                    "environnement": "On-premise",
                    "secteur_utilisation": "Administrative",
                    "target_users": "Tous",
                    "license_type": "Open Source",
                    "protocoles_supportes": "LDAP",
                    "formats_donnees_supportes": "LDIF",
                    "integration_capabilities": "High",
                    "donnees_personnelles": True,
                    "niveau_criticite": "High",
                    "niveau_conformite_rgaa": "NA",
                    "localisation_donnees": "EU",
                    "date_derniere_revision": "2023-09-10",
                },
                {
                    "nom_application": "SharePoint",
                    "type_application": "Portal",
                    "fonction": "Collaboration",
                    "technologie": ".NET",
                    "architecture": "Web",
                    "base_donnees": "SQL Server",
                    "environnement": "Hybrid",
                    "secteur_utilisation": "Administrative",
                    "target_users": "Personnel",
                    "license_type": "Commercial",
                    "protocoles_supportes": "REST|SOAP",
                    "formats_donnees_supportes": "JSON|XML",
                    "integration_capabilities": "High",
                    "donnees_personnelles": False,
                    "niveau_criticite": "Medium",
                    "niveau_conformite_rgaa": "A",
                    "localisation_donnees": "Mixte",
                    "date_derniere_revision": "2023-07-20",
                },
            ],
            "links": [
                {
                    "source_app": "SIFAC",
                    "target_app": "LDAP",
                    "pattern_integration": "Point-to-Point",
                    "mode_communication": "Synchrone",
                    "protocole_transport": "LDAP",
                    "format_donnees": "LDIF",
                    "criticite_liaison": "High",
                    "authentification": "LDAP",
                    "chiffrement": "TLS",
                    "donnees_sensibles": True,
                    "supervision_active": True,
                    "weight": 1.0,
                },
                {
                    "source_app": "Apogée",
                    "target_app": "LDAP",
                    "pattern_integration": "Point-to-Point",
                    "mode_communication": "Synchrone",
                    "protocole_transport": "LDAP",
                    "format_donnees": "LDIF",
                    "criticite_liaison": "Critical",
                    "authentification": "LDAP",
                    "chiffrement": "TLS",
                    "donnees_sensibles": True,
                    "supervision_active": True,
                    "weight": 1.0,
                },
                {
                    "source_app": "Moodle",
                    "target_app": "LDAP",
                    "pattern_integration": "LDAP Auth",
                    "mode_communication": "Synchrone",
                    "protocole_transport": "LDAP",
                    "format_donnees": "LDIF",
                    "criticite_liaison": "Medium",
                    "authentification": "LDAP",
                    "chiffrement": "TLS",
                    "donnees_sensibles": False,
                    "supervision_active": True,
                    "weight": 0.8,
                },
                {
                    "source_app": "LDAP",
                    "target_app": "SharePoint",
                    "pattern_integration": "API Gateway",
                    "mode_communication": "Asynchrone",
                    "protocole_transport": "HTTPS",
                    "format_donnees": "JSON",
                    "criticite_liaison": "Medium",
                    "authentification": "OAuth",
                    "chiffrement": "TLS",
                    "donnees_sensibles": False,
                    "supervision_active": False,
                    "weight": 0.6,
                },
            ],
            "regulations": ["RGPD", "PSSI", "RGAA"],
            "use_api": True,
            "api_config": {
                "provider": "openai",
                "api_key": "your_OPENAI_API_key_here",  # Replace with a valid key for real testing
                "chat_model": "gpt-4o-mini",
                "embedding_model": "text-embedding-3-small",
            },
        }

        return self._make_compliance_request(test_si, "openai_api")

    def test_compliance_api_anthropic(self) -> Dict[str, Any]:
        """Test the compliance report endpoint with Anthropic API (inspired by main function)"""
        print(
            "\n🔍 Testing compliance report endpoint (Anthropic API - inspired by main)..."
        )

        # Simplified test for Anthropic (will likely fail due to invalid key but tests endpoint)
        test_si = {
            "apps": [
                {
                    "nom_application": "TestApp",
                    "type_application": "Web",
                    "fonction": "Test application",
                    "technologie": "Python",
                    "architecture": "Web",
                    "base_donnees": "PostgreSQL",
                    "environnement": "Production",
                    "secteur_utilisation": "Testing",
                    "target_users": "Developers",
                    "license_type": "Open Source",
                    "protocoles_supportes": "HTTP|HTTPS",
                    "formats_donnees_supportes": "JSON",
                    "integration_capabilities": "REST API",
                    "donnees_personnelles": False,
                    "niveau_criticite": "Low",
                    "niveau_conformite_rgaa": "A",
                    "localisation_donnees": "EU",
                    "date_derniere_revision": "2023-12-01",
                }
            ],
            "links": [],
            "regulations": ["RGPD"],  # Test with single regulation
            "use_api": True,
            "api_config": {
                "provider": "anthropic",
                "api_key": "sk-ant-api03-test-key-placeholder",  # Invalid key for testing
                "openai_api_key": "your_OPENAI_API_key_here",  # For embeddings
                "chat_model": "claude-3-sonnet-20240229",
                "embedding_model": "text-embedding-3-small",
            },
        }

        return self._make_compliance_request(test_si, "anthropic_api")

    def _make_compliance_request(
        self, si_data: Dict[str, Any], test_type: str
    ) -> Dict[str, Any]:
        """Helper method to make compliance report request"""
        try:
            print(
                f"   Generating compliance report for {test_type} SI with {len(si_data['apps'])} apps..."
            )
            print(f"   Regulations: {', '.join(si_data.get('regulations', []))}")
            print(
                f"   Model type: {'API' if si_data.get('use_api', False) else 'Local'}"
            )

            response = self.session.post(
                f"{self.base_url}/compliance",
                json=si_data,
                timeout=900,  # 15 minutes timeout for compliance report generation
            )
            response.raise_for_status()

            data = response.json()
            print(f"✅ Compliance report generated successfully ({test_type})")
            print(
                f"   SI analyzed: {data['si_info']['num_apps']} apps, {data['si_info']['num_links']} links"
            )
            print(
                f"   Regulations: {', '.join(data['si_info']['regulations_analyzed'])}"
            )
            print(f"   Report sections: {data['summary']['report_sections']}")
            print(
                f"   Questions processed: {data['report']['metadata']['questions_processed']}"
            )
            print(
                f"   Estimated read time: {data['summary']['estimated_read_time_minutes']} minutes"
            )
            print(f"   Report length: {len(data['report']['content'])} characters")

            # Show first few lines of the report
            report_lines = data["report"]["content"].split("\n")[:3]
            print(f"   Report preview: {' '.join(report_lines)[:100]}...")

            return data

        except requests.exceptions.RequestException as e:
            print(f"❌ Compliance report generation failed ({test_type}): {e}")
            if hasattr(e, "response") and e.response is not None:
                try:
                    error_data = e.response.json()
                    print(
                        f"   Server error: {error_data.get('message', 'Unknown error')}"
                    )
                except:
                    print(f"   HTTP {e.response.status_code}: {e.response.text[:200]}")
            return {"error": str(e)}

    def run_all_tests(self) -> Dict[str, Dict[str, Any]]:
        """Run all API tests"""
        print("=" * 60)
        print("🧪 COMPLIANCE PIPELINE API TESTING")
        print("=" * 60)

        results = {}

        # Test all endpoints
        results["health"] = self.test_health_check()
        time.sleep(0.5)  # Small delay between requests

        results["datasets"] = self.test_get_datasets()
        time.sleep(0.5)

        results["apps"] = self.test_get_apps()
        time.sleep(0.5)

        results["links"] = self.test_get_links()
        time.sleep(0.5)

        results["predict_simple"] = self.test_predict_simple()
        time.sleep(0.5)

        results["predict_complex"] = self.test_predict_complex()
        time.sleep(0.5)

        results["predict_minimal"] = self.test_predict_minimal()
        time.sleep(0.5)

        results["predict_invalid"] = self.test_predict_invalid()
        time.sleep(0.5)

        results["anomaly_simple"] = self.test_anomaly_simple()
        time.sleep(0.5)

        results["anomaly_complex"] = self.test_anomaly_complex()
        time.sleep(0.5)

        results["link_predict_simple"] = self.test_link_predict_simple()
        time.sleep(0.5)

        results["link_predict_complex"] = self.test_link_predict_complex()
        time.sleep(0.5)

        results["compliance_api_openai"] = self.test_compliance_api_openai()
        time.sleep(3.0)  # Extra delay between API tests

        # Summary
        print("\n" + "=" * 60)
        print("📊 TEST RESULTS SUMMARY")
        print("=" * 60)

        for test_name, result in results.items():
            status = "✅ PASS" if "error" not in result else "❌ FAIL"
            print(f"{test_name:<20}: {status}")

        print("=" * 60)

        return results

    def run_openai_test_only(self) -> Dict[str, Any]:
        """Run only the OpenAI compliance test with 15-minute timeout"""
        print("=" * 60)
        print("OPENAI COMPLIANCE API TEST (15 MIN TIMEOUT)")
        print("=" * 60)

        result = self.test_compliance_api_openai()

        print("\n" + "=" * 60)
        print("TEST RESULT")
        print("=" * 60)

        status = "PASS" if "error" not in result else "FAIL"
        print(f"OpenAI Compliance Test: {status}")

        if "error" in result:
            print(f"Error: {result['error']}")
        else:
            print("Test completed successfully!")
            print(f"Report length: {len(result['report']['content'])} characters")

        print("=" * 60)

        return result


def main():
    """Run API tests"""
    import sys

    # Create test client
    tester = CompliancePipelineAPITester()

    # Check if user wants to run only OpenAI test
    if len(sys.argv) > 1 and sys.argv[1] == "openai":
        # Run only OpenAI compliance test
        result = tester.run_openai_test_only()

        # Save results to file
        with open("openai_compliance_test_result.json", "w") as f:
            json.dump(result, f, indent=2, default=str)

        print(f"\nOpenAI test result saved to: openai_compliance_test_result.json")

    else:
        # Run all tests
        results = tester.run_all_tests()

        # Save results to file
        with open("api_test_results.json", "w") as f:
            json.dump(results, f, indent=2, default=str)

        print(f"\nFull test results saved to: api_test_results.json")


if __name__ == "__main__":
    main()
