import pandas as pd
import os
import PyPDF2
import ollama
import chromadb
from pathlib import Path
import logging
from typing import List, Dict, Optional, Tuple
import json
from datetime import datetime

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class StructuredComplianceAdvisor:
    def __init__(
        self,
        docs_dir: str = "reg",
        db_path: str = "chroma_db",
        use_api: bool = False,
        api_config: Optional[Dict] = None,
    ):
        self.docs_dir = Path(docs_dir)
        self.db_path = db_path
        self.client = chromadb.PersistentClient(path=db_path)
        self.collection = None

        # Model configuration
        self.use_api = use_api
        self.api_config = api_config or {}

        if use_api:
            # API configuration
            self.api_provider = self.api_config.get(
                "provider", "openai"
            )  # openai, anthropic, etc.
            self.api_key = self.api_config.get("api_key", "")
            self.api_base_url = self.api_config.get("base_url", "")
            self.chat_model = self.api_config.get("chat_model", "gpt-3.5-turbo")
            self.embedding_model = self.api_config.get(
                "embedding_model", "text-embedding-3-small"
            )
        else:
            # Local Ollama models
            self.embedding_model = "nomic-embed-text"
            self.chat_model = "mistral:7b"

        # Structure des réponses par questions
        self.question_responses = {}

        # Questions par réglementation avec IDs uniques
        self.compliance_questions = {
            "RGPD": [
                {
                    "id": "RGPD_Q1",
                    "text": "L'application traite-t-elle des données personnelles ? Si oui, de quelles catégories ?",
                },
                {
                    "id": "RGPD_Q2",
                    "text": "Un registre de traitement est-il formalisé pour cette application ?",
                },
                {
                    "id": "RGPD_Q3",
                    "text": "Les durées de conservation des données sont-elles définies et respectées ?",
                },
                {
                    "id": "RGPD_Q4",
                    "text": "Le consentement est-il recueilli lorsque nécessaire ? Comment est-il géré ?",
                },
                {
                    "id": "RGPD_Q5",
                    "text": "L'application permet-elle l'exercice des droits (accès, rectification, suppression, portabilité) ?",
                },
                {
                    "id": "RGPD_Q6",
                    "text": "Une analyse d'impact (AIPD) a-t-elle été réalisée pour les traitements sensibles ?",
                },
                {
                    "id": "RGPD_Q7",
                    "text": "Les données sont-elles hébergées en Europe ? Si non, quelles garanties sont en place ?",
                },
                {
                    "id": "RGPD_Q8",
                    "text": "L'application dispose-t-elle de mécanismes de purge automatique des données obsolètes ?",
                },
            ],
            "PSSI": [
                {
                    "id": "PSSI_Q1",
                    "text": "L'application fait-elle l'objet d'une homologation sécurité ?",
                },
                {
                    "id": "PSSI_Q2",
                    "text": "Les mises à jour de sécurité sont-elles appliquées régulièrement ?",
                },
                {
                    "id": "PSSI_Q3",
                    "text": "Un PRA/PCA existe-t-il pour cette application ? Quelle est sa criticité métier ?",
                },
                {
                    "id": "PSSI_Q4",
                    "text": "L'application gère-t-elle des zones à régime restrictif (ZRR) ?",
                },
                {
                    "id": "PSSI_Q5",
                    "text": "Des audits de sécurité ou tests d'intrusion ont-ils été réalisés ?",
                },
                {
                    "id": "PSSI_Q6",
                    "text": "L'authentification multi-facteurs est-elle disponible/obligatoire ?",
                },
                {
                    "id": "PSSI_Q7",
                    "text": "Les logs d'accès et d'actions sont-ils conservés et surveillés ?",
                },
                {
                    "id": "PSSI_Q8",
                    "text": "L'application est-elle intégrée dans le dispositif de supervision sécurité ?",
                },
            ],
            "RGAA": [
                {
                    "id": "RGAA_Q1",
                    "text": "L'application a-t-elle fait l'objet d'un audit d'accessibilité RGAA ?",
                },
                {
                    "id": "RGAA_Q2",
                    "text": "Quel est le niveau de conformité atteint (A, AA, AAA) ?",
                },
                {
                    "id": "RGAA_Q3",
                    "text": "L'interface est-elle compatible avec les lecteurs d'écran ?",
                },
                {
                    "id": "RGAA_Q4",
                    "text": "Les contenus multimédias disposent-ils d'alternatives textuelles ?",
                },
                {
                    "id": "RGAA_Q5",
                    "text": "La navigation au clavier est-elle possible sur toutes les fonctionnalités ?",
                },
                {
                    "id": "RGAA_Q6",
                    "text": "Les contrastes de couleurs respectent-ils les normes d'accessibilité ?",
                },
                {
                    "id": "RGAA_Q7",
                    "text": "Une déclaration d'accessibilité est-elle publiée et à jour ?",
                },
                {
                    "id": "RGAA_Q8",
                    "text": "Un schéma pluriannuel d'accessibilité existe-t-il ?",
                },
            ],
        }

        # Template de rapport avec mapping des questions
        self.report_template = {
            "title": "RAPPORT D'AUDIT DE CONFORMITÉ RÉGLEMENTAIRE",
            "sections": [
                {
                    "type": "section",
                    "title": "1. RÉSUMÉ EXÉCUTIF",
                    "elements": [
                        {
                            "type": "subsection",
                            "title": "1.1 Synthèse du Système d'Information",
                            "description": "Description générale du SI analysé avec statistiques clés",
                            "questions": [],  # Pas de questions, généré à partir des DataFrames
                            "style": "paragraph",
                            "length": "short",
                        },
                        {
                            "type": "subsection",
                            "title": "1.2 Niveaux de Conformité Globaux",
                            "description": "Tableau de bord des niveaux de risque par réglementation",
                            "questions": [
                                "RGPD_Q1",
                                "RGPD_Q6",
                                "PSSI_Q1",
                                "PSSI_Q3",
                                "RGAA_Q1",
                                "RGAA_Q2",
                            ],
                            "style": "summary",
                            "length": "short",
                        },
                        {
                            "type": "figure",
                            "title": "Figure 1: Matrice des Risques de Conformité",
                            "description": "[Matrice 3x3 showing risk levels (Faible/Modéré/Élevé) for each regulation (RGPD/PSSI/RGAA)]",
                        },
                    ],
                },
                {
                    "type": "section",
                    "title": "2. ANALYSE DÉTAILLÉE RGPD",
                    "elements": [
                        {
                            "type": "subsection",
                            "title": "2.1 Traitement des Données Personnelles",
                            "description": "Analyse du traitement des données personnelles dans le SI",
                            "questions": ["RGPD_Q1", "RGPD_Q3", "RGPD_Q7", "RGPD_Q8"],
                            "style": "detailed",
                            "length": "medium",
                        },
                        {
                            "type": "subsection",
                            "title": "2.2 Droits des Personnes et Consentement",
                            "description": "Évaluation de la gestion des droits et du consentement",
                            "questions": ["RGPD_Q4", "RGPD_Q5"],
                            "style": "detailed",
                            "length": "medium",
                        },
                        {
                            "type": "subsection",
                            "title": "2.3 Gouvernance et Documentation",
                            "description": "État de la documentation et des processus RGPD",
                            "questions": ["RGPD_Q2", "RGPD_Q6"],
                            "style": "detailed",
                            "length": "medium",
                        },
                        {
                            "type": "figure",
                            "title": "Figure 2: Cartographie des Flux de Données Personnelles",
                            "description": "[Network diagram showing data flows between applications handling personal data]",
                        },
                    ],
                },
                {
                    "type": "section",
                    "title": "3. ANALYSE DÉTAILLÉE PSSI",
                    "elements": [
                        {
                            "type": "subsection",
                            "title": "3.1 Homologation et Gouvernance Sécurité",
                            "description": "État de l'homologation et de la gouvernance sécurité",
                            "questions": ["PSSI_Q1", "PSSI_Q8"],
                            "style": "detailed",
                            "length": "medium",
                        },
                        {
                            "type": "subsection",
                            "title": "3.2 Sécurité Opérationnelle",
                            "description": "Analyse des mesures de sécurité opérationnelles",
                            "questions": ["PSSI_Q2", "PSSI_Q6", "PSSI_Q7"],
                            "style": "detailed",
                            "length": "medium",
                        },
                        {
                            "type": "subsection",
                            "title": "3.3 Continuité et Criticité",
                            "description": "Évaluation de la continuité de service et de la criticité",
                            "questions": ["PSSI_Q3", "PSSI_Q4", "PSSI_Q5"],
                            "style": "detailed",
                            "length": "medium",
                        },
                        {
                            "type": "figure",
                            "title": "Figure 3: Architecture de Sécurité du SI",
                            "description": "[Security architecture diagram showing security zones, authentication flows, and monitoring points]",
                        },
                    ],
                },
                {
                    "type": "section",
                    "title": "4. ANALYSE DÉTAILLÉE RGAA",
                    "elements": [
                        {
                            "type": "subsection",
                            "title": "4.1 État de la Conformité Accessibilité",
                            "description": "Niveau de conformité actuel aux standards RGAA",
                            "questions": ["RGAA_Q1", "RGAA_Q2", "RGAA_Q7", "RGAA_Q8"],
                            "style": "detailed",
                            "length": "medium",
                        },
                        {
                            "type": "subsection",
                            "title": "4.2 Fonctionnalités d'Accessibilité",
                            "description": "Analyse des fonctionnalités d'accessibilité implémentées",
                            "questions": ["RGAA_Q3", "RGAA_Q4", "RGAA_Q5", "RGAA_Q6"],
                            "style": "detailed",
                            "length": "medium",
                        },
                        {
                            "type": "figure",
                            "title": "Figure 4: Matrice de Conformité RGAA par Application",
                            "description": "[Matrix showing RGAA compliance levels (A/AA/AAA) for each application in the SI]",
                        },
                    ],
                },
                {
                    "type": "section",
                    "title": "5. RECOMMANDATIONS ET PLAN D'ACTION",
                    "elements": [
                        {
                            "type": "subsection",
                            "title": "5.1 Actions Prioritaires",
                            "description": "Liste des actions à mener en priorité absolue",
                            "questions": ["RGPD_Q6", "PSSI_Q1", "PSSI_Q3", "RGAA_Q1"],
                            "style": "action_list",
                            "length": "medium",
                        },
                        {
                            "type": "subsection",
                            "title": "5.2 Plan de Mise en Conformité",
                            "description": "Roadmap détaillée de mise en conformité",
                            "questions": [
                                "RGPD_Q2",
                                "RGPD_Q7",
                                "PSSI_Q2",
                                "PSSI_Q8",
                                "RGAA_Q7",
                                "RGAA_Q8",
                            ],
                            "style": "roadmap",
                            "length": "long",
                        },
                        {
                            "type": "figure",
                            "title": "Figure 5: Timeline de Mise en Conformité",
                            "description": "[Gantt chart showing compliance implementation timeline with milestones and dependencies]",
                        },
                    ],
                },
            ],
        }

    def setup_models(self):
        """Setup embedding and chat models (local or API)"""
        logger.info(f"Setting up models ({'API' if self.use_api else 'Local'})...")

        if self.use_api:
            return self._setup_api_models()
        else:
            return self._setup_local_models()

    def _setup_local_models(self):
        """Setup local Ollama models"""
        try:
            try:
                ollama.embeddings(model=self.embedding_model, prompt="test")
            except:
                logger.info(f"Pulling embedding model: {self.embedding_model}")
                ollama.pull(self.embedding_model)

            try:
                ollama.chat(
                    model=self.chat_model,
                    messages=[{"role": "user", "content": "test"}],
                )
            except:
                logger.info(f"Pulling chat model: {self.chat_model}")
                ollama.pull(self.chat_model)

            logger.info(
                f"Using local models: {self.embedding_model}, {self.chat_model}"
            )
            return True

        except Exception as e:
            logger.error(f"Error setting up local models: {e}")
            return False

    def _setup_api_models(self):
        """Setup API models"""
        try:
            if self.api_provider == "openai":
                from openai import OpenAI

                # Initialize OpenAI client
                self.openai_client = OpenAI(
                    api_key=self.api_key,
                    base_url=self.api_base_url if self.api_base_url else None,
                )

                # Test API connection
                response = self.openai_client.chat.completions.create(
                    model=self.chat_model,
                    messages=[{"role": "user", "content": "test"}],
                    max_completion_tokens=5,
                )

            elif self.api_provider == "anthropic":
                import anthropic

                client = anthropic.Anthropic(api_key=self.api_key)

                # Test API connection
                response = client.messages.create(
                    model=self.chat_model,
                    max_tokens=5,
                    messages=[{"role": "user", "content": "test"}],
                )

            logger.info(f"Using API models: {self.chat_model}, {self.embedding_model}")
            return True

        except Exception as e:
            logger.error(f"Error setting up API models: {e}")
            return False

    def load_vector_db(self):
        """Load or create vector database"""
        try:
            self.collection = self.client.get_collection("compliance_docs")
            # Check if collection has documents
            count = self.collection.count()
            if count > 0:
                logger.info(f"Loaded existing vector database with {count} documents")
                return True
            else:
                logger.info("Empty vector database found, recreating...")
                return self.create_vector_db()
        except:
            logger.info("No existing vector database found, creating new one...")
            return self.create_vector_db()

    def create_vector_db(self):
        """Create vector database from regulations"""
        logger.info("Creating vector database...")

        try:
            self.collection = self.client.get_or_create_collection(
                name="compliance_docs"
            )
        except Exception as e:
            logger.error(f"Error creating collection: {e}")
            return False

        all_chunks = []
        all_metadatas = []
        all_ids = []

        pdf_patterns = ["*.pdf", "reg\\*.pdf", "reg/*.pdf"]
        pdf_files = []

        for pattern in pdf_patterns:
            found_files = list(self.docs_dir.glob(pattern))
            pdf_files.extend(found_files)

        pdf_files = list(set(pdf_files))

        for pdf_file in pdf_files:
            text = self._extract_text_from_pdf(str(pdf_file))
            if not text:
                continue

            chunks = self._chunk_text(text)

            for i, chunk in enumerate(chunks):
                chunk_id = f"{pdf_file.stem}_{i}"
                all_chunks.append(chunk)
                all_metadatas.append(
                    {
                        "source": pdf_file.name,
                        "chunk_id": i,
                        "doc_type": pdf_file.stem.replace("reg\\", "").replace(
                            "reg/", ""
                        ),
                    }
                )
                all_ids.append(chunk_id)

        if not all_chunks:
            logger.error("No chunks to add to database")
            return False

        try:
            # Batch embeddings for efficiency
            if self.use_api and len(all_chunks) > 1:
                embeddings = self._get_batch_embeddings(all_chunks)
                if not embeddings:
                    return False
            else:
                # Fallback to individual embeddings for local models
                embeddings = []
                for chunk in all_chunks:
                    embedding = self._get_embedding(chunk)
                    if embedding:
                        embeddings.append(embedding)
                    else:
                        return False

            self.collection.add(
                documents=all_chunks,
                embeddings=embeddings,
                metadatas=all_metadatas,
                ids=all_ids,
            )

            logger.info(f"Vector database created successfully with {len(all_chunks)} documents!")
            return True

        except Exception as e:
            logger.error(f"Error adding to database: {e}")
            return False

    def _extract_text_from_pdf(self, pdf_path: str) -> str:
        """Extract text from PDF file"""
        try:
            with open(pdf_path, "rb") as file:
                pdf_reader = PyPDF2.PdfReader(file)
                text = ""
                for page in pdf_reader.pages:
                    text += page.extract_text() + "\n"
                return text.strip()
        except Exception as e:
            logger.error(f"Error extracting text from {pdf_path}: {e}")
            return ""

    def _chunk_text(self, text: str, chunk_size: int = 800, overlap: int = 200) -> list:
        """Split text into overlapping chunks"""
        if len(text) <= chunk_size:
            return [text]

        chunks = []
        start = 0

        while start < len(text):
            end = start + chunk_size
            chunk = text[start:end]

            if end < len(text):
                last_period = chunk.rfind(". ")
                last_newline = chunk.rfind("\n")
                break_point = max(last_period, last_newline)

                if break_point > start + chunk_size // 2:
                    chunk = chunk[: break_point + 1]
                    end = start + len(chunk)

            if chunk.strip():
                chunks.append(chunk.strip())

            start = end - overlap

        return chunks

    def _get_embedding(self, text: str) -> list:
        """Get embedding for text using local or API models"""
        try:
            if self.use_api:
                return self._get_api_embedding(text)
            else:
                response = ollama.embeddings(model=self.embedding_model, prompt=text)
                return response["embedding"]
        except Exception as e:
            logger.error(f"Error getting embedding: {e}")
            return []

    def _get_api_embedding(self, text: str) -> list:
        """Get embedding using API"""
        try:
            if self.api_provider == "openai":
                response = self.openai_client.embeddings.create(
                    model=self.embedding_model, input=text
                )
                return response.data[0].embedding

            elif self.api_provider == "anthropic":
                # Anthropic doesn't have embedding API, use OpenAI for embeddings
                from openai import OpenAI

                openai_client = OpenAI(
                    api_key=self.api_config.get("openai_api_key", "")
                )
                response = openai_client.embeddings.create(
                    model="text-embedding-3-small", input=text
                )
                return response.data[0].embedding

            return []
        except Exception as e:
            logger.error(f"Error getting API embedding: {e}")
            return []

    def _get_batch_embeddings(self, texts: list) -> list:
        """Get embeddings for multiple texts in batch"""
        try:
            if self.api_provider == "openai":
                # Estimate tokens (rough: 1 token ≈ 4 chars) and stay under 300k tokens
                # Conservative batch size to avoid token limits
                batch_size = 50  # Much smaller batch to stay under token limits
                all_embeddings = []
                
                for i in range(0, len(texts), batch_size):
                    batch = texts[i:i + batch_size]
                    response = self.openai_client.embeddings.create(
                        model=self.embedding_model, 
                        input=batch
                    )
                    batch_embeddings = [item.embedding for item in response.data]
                    all_embeddings.extend(batch_embeddings)
                
                logger.info(f"Got {len(all_embeddings)} embeddings in {(len(texts) + batch_size - 1) // batch_size} batch(es)")
                return all_embeddings

            elif self.api_provider == "anthropic":
                # Use OpenAI for batch embeddings even with Anthropic chat
                from openai import OpenAI

                openai_client = OpenAI(
                    api_key=self.api_config.get("openai_api_key", "")
                )
                
                batch_size = 50  # Conservative batch size for Anthropic too
                all_embeddings = []
                
                for i in range(0, len(texts), batch_size):
                    batch = texts[i:i + batch_size]
                    response = openai_client.embeddings.create(
                        model="text-embedding-3-small", 
                        input=batch
                    )
                    batch_embeddings = [item.embedding for item in response.data]
                    all_embeddings.extend(batch_embeddings)
                
                logger.info(f"Got {len(all_embeddings)} embeddings in {(len(texts) + batch_size - 1) // batch_size} batch(es)")
                return all_embeddings

            return []
        except Exception as e:
            logger.error(f"Error getting batch embeddings: {e}")
            return []

    def format_si_for_llm(self, apps_df: pd.DataFrame, links_df: pd.DataFrame) -> str:
        """Format SI DataFrames into structured text for LLM"""
        si_structure = f"""
SYSTÈME D'INFORMATION ANALYSÉ

=== APPLICATIONS ({len(apps_df)} applications) ===
"""

        for _, app in apps_df.iterrows():
            si_structure += f"""
Application: {app['nom_application']}
- Type: {app.get('type_application', 'N/A')}
- Fonction: {app.get('fonction', 'N/A')}
- Technologie: {app.get('technologie', 'N/A')}
- Architecture: {app.get('architecture', 'N/A')}
- Base de données: {app.get('base_donnees', 'N/A')}
- Environnement: {app.get('environnement', 'N/A')}
- Secteur d'utilisation: {app.get('secteur_utilisation', 'N/A')}
- Utilisateurs cibles: {app.get('target_users', 'N/A')}
- Licence: {app.get('license_type', 'N/A')}
- Protocoles supportés: {app.get('protocoles_supportes', 'N/A')}
- Formats de données: {app.get('formats_donnees_supportes', 'N/A')}
- Capacités d'intégration: {app.get('integration_capabilities', 'N/A')}
"""

            # Colonnes ajoutées pour conformité
            if "donnees_personnelles" in app:
                si_structure += (
                    f"- Traite données personnelles: {app['donnees_personnelles']}\n"
                )
            if "niveau_criticite" in app:
                si_structure += f"- Niveau de criticité: {app['niveau_criticite']}\n"
            if "niveau_conformite_rgaa" in app:
                si_structure += f"- Conformité RGAA: {app['niveau_conformite_rgaa']}\n"
            if "localisation_donnees" in app:
                si_structure += (
                    f"- Localisation données: {app['localisation_donnees']}\n"
                )
            if "date_derniere_revision" in app:
                si_structure += (
                    f"- Dernière révision: {app['date_derniere_revision']}\n"
                )

        si_structure += f"""

=== LIENS/FLUX ({len(links_df)} liaisons) ===
"""

        for _, link in links_df.iterrows():
            si_structure += f"""
Liaison: {link['source_app']} → {link['target_app']}
- Pattern d'intégration: {link.get('pattern_integration', 'N/A')}
- Mode de communication: {link.get('mode_communication', 'N/A')}
- Protocole: {link.get('protocole_transport', 'N/A')}
- Format données: {link.get('format_donnees', 'N/A')}
- Criticité: {link.get('criticite_liaison', 'N/A')}
- Authentification: {link.get('authentification', 'N/A')}
- Chiffrement: {link.get('chiffrement', 'N/A')}
"""

            # Colonnes ajoutées pour conformité
            if "donnees_sensibles" in link:
                si_structure += f"- Données sensibles: {link['donnees_sensibles']}\n"
            if "supervision_active" in link:
                si_structure += f"- Supervision active: {link['supervision_active']}\n"

        return si_structure

    def search_regulation_context(
        self, question: str, regulation_type: str = None, top_n: int = 3
    ) -> List[Dict]:
        """Search for relevant regulation content"""
        if not self.collection:
            return []

        try:
            query_embedding = self._get_embedding(question)
            if not query_embedding:
                return []

            results = self.collection.query(
                query_embeddings=[query_embedding],
                n_results=top_n * 2,  # Get more to filter
            )

            formatted_results = []
            for i in range(len(results["ids"][0])):
                doc_info = {
                    "content": results["documents"][0][i],
                    "metadata": results["metadatas"][0][i],
                    "distance": results["distances"][0][i],
                }

                # Filter by regulation type if specified
                if regulation_type:
                    doc_type = doc_info["metadata"]["doc_type"].upper()
                    if regulation_type.upper() in doc_type:
                        formatted_results.append(doc_info)
                else:
                    formatted_results.append(doc_info)

            return formatted_results[:top_n]

        except Exception as e:
            logger.error(f"Error searching regulations: {e}")
            return []

    def process_questions_iteratively(
        self, si_structured: str, regulations: List[str] = ["RGPD", "PSSI", "RGAA"]
    ) -> Dict:
        """Process all questions iteratively and store responses"""
        logger.info("Processing questions iteratively...")

        question_responses = {}

        for regulation in regulations:
            logger.info(f"Processing {regulation} questions...")
            regulation_questions = self.compliance_questions.get(regulation, [])

            for question_data in regulation_questions:
                question_id = question_data["id"]
                question_text = question_data["text"]

                logger.info(f"Processing question {question_id}")

                # Search for relevant context
                context_docs = self.search_regulation_context(question_text, regulation)

                # Build context string
                context = "\n\n".join(
                    [
                        f"Document: {doc['metadata']['source']}\n{doc['content']}"
                        for doc in context_docs
                    ]
                )

                # Generate response with LLM
                response = self._generate_question_response(
                    question_text, si_structured, context, regulation
                )

                # Store structured response
                question_responses[question_id] = {
                    "question": question_text,
                    "regulation": regulation,
                    "response": response,
                    "context_sources": [
                        doc["metadata"]["source"] for doc in context_docs
                    ],
                    "context_docs": context_docs,
                }

        self.question_responses = question_responses
        return question_responses

    def _generate_question_response(
        self, question: str, si_structured: str, context: str, regulation: str
    ) -> str:
        """Generate response for a specific question"""
        prompt = f"""En tant qu'auditeur expert en {regulation}, analysez le système d'information suivant pour répondre à la question de conformité.

CONTEXTE RÉGLEMENTAIRE ({regulation}):
{context}

SYSTÈME D'INFORMATION À AUDITER:
{si_structured}

QUESTION DE CONFORMITÉ:
{question}

Fournissez une réponse d'audit structurée incluant:
1. CONSTAT: État actuel observé
2. CONFORMITÉ: Niveau de conformité (Conforme/Partiellement conforme/Non conforme)  
3. RISQUES: Risques identifiés
4. RECOMMANDATIONS: Actions à mettre en œuvre
5. PRIORITÉ: Niveau de priorité (1=Faible à 5=Critique)

Réponse:"""

        try:
            if self.use_api:
                return self._call_api_chat(prompt)
            else:
                response = ollama.chat(
                    model=self.chat_model,
                    messages=[{"role": "user", "content": prompt}],
                )
                return response["message"]["content"]
        except Exception as e:
            logger.error(f"Error generating question response: {e}")
            return f"Erreur de génération: {e}"

    def _call_api_chat(self, prompt: str) -> str:
        """Call API for chat completion"""
        try:
            if self.api_provider == "openai":
                response = self.openai_client.chat.completions.create(
                    model=self.chat_model,
                    messages=[{"role": "user", "content": prompt}],
                    max_completion_tokens=2000,
                )
                return response.choices[0].message.content

            elif self.api_provider == "anthropic":
                import anthropic

                client = anthropic.Anthropic(api_key=self.api_key)
                response = client.messages.create(
                    model=self.chat_model,
                    max_tokens=2000,
                    temperature=0.3,
                    messages=[{"role": "user", "content": prompt}],
                )
                return response.content[0].text

            return "API provider not supported"

        except Exception as e:
            logger.error(f"Error calling API: {e}")
            return f"Erreur API: {e}"

    def generate_report_element(self, element_config: Dict, si_structured: str) -> str:
        """Generate a specific report element based on template configuration"""
        element_type = element_config["type"]

        if element_type == "figure":
            return element_config["description"]

        # For text elements, gather relevant question responses
        relevant_responses = []
        for question_id in element_config.get("questions", []):
            if question_id in self.question_responses:
                relevant_responses.append(self.question_responses[question_id])

        # Build context from responses
        responses_context = ""
        if relevant_responses:
            responses_context = "\n\n".join(
                [
                    f"Question: {resp['question']}\nRéponse: {resp['response']}"
                    for resp in relevant_responses
                ]
            )

        # Generate element content
        prompt = f"""Vous devez générer un élément de rapport d'audit de conformité.

DESCRIPTION DE L'ÉLÉMENT:
- Type: {element_type}
- Titre: {element_config['title']}
- Description: {element_config['description']}
- Style: {element_config['style']}
- Longueur attendue: {element_config['length']}

SYSTÈME D'INFORMATION:
{si_structured}

RÉPONSES AUX QUESTIONS PERTINENTES:
{responses_context}

INSTRUCTIONS DE GÉNÉRATION:
- Style "{element_config['style']}": {"Résumé exécutif avec points clés" if element_config['style'] == 'summary' else "Analyse détaillée avec exemples" if element_config['style'] == 'detailed' else "Liste d'actions concrètes" if element_config['style'] == 'action_list' else "Plan temporel structuré" if element_config['style'] == 'roadmap' else "Texte descriptif"}
- Longueur "{element_config['length']}": {"1-2 paragraphes" if element_config['length'] == 'short' else "3-4 paragraphes" if element_config['length'] == 'medium' else "5+ paragraphes détaillés" if element_config['length'] == 'long' else "Adapté au contenu"}
- Ton professionnel et factuel
- Utiliser les données spécifiques du SI analysé
- Citer les constats des réponses aux questions

Générez uniquement le contenu de l'élément, sans titre ni formatage markdown:"""

        try:
            if self.use_api:
                return self._call_api_chat(prompt).strip()
            else:
                response = ollama.chat(
                    model=self.chat_model,
                    messages=[{"role": "user", "content": prompt}],
                )
                return response["message"]["content"].strip()
        except Exception as e:
            logger.error(f"Error generating report element: {e}")
            return f"[Erreur de génération: {e}]"

    def generate_full_report(
        self,
        apps_df: pd.DataFrame,
        links_df: pd.DataFrame,
        regulations: List[str] = ["RGPD", "PSSI", "RGAA"],
    ) -> Dict:
        """Generate complete structured report as nested dictionary"""
        logger.info("Generating complete structured report...")

        # Step 1: Format SI for LLM
        si_structured = self.format_si_for_llm(apps_df, links_df)

        # Step 2: Process all questions iteratively
        self.process_questions_iteratively(si_structured, regulations)

        # Step 3: Build structured report dictionary
        structured_report = {
            "metadata": {
                "title": self.report_template['title'],
                "date": datetime.now().strftime('%Y-%m-%d'),
                "system_summary": f"{len(apps_df)} applications, {len(links_df)} liaisons",
                "regulations": regulations
            },
            "sections": {}
        }

        # Step 4: Generate each section
        for section in self.report_template["sections"]:
            section_key = section["title"]
            structured_report["sections"][section_key] = {
                "elements": {}
            }

            for element in section["elements"]:
                element_key = element["title"]
                
                if element["type"] == "figure":
                    # Generate structured data for figures using LLM
                    figure_data = self.generate_figure_data(element, si_structured)
                    structured_report["sections"][section_key]["elements"][element_key] = {
                        "type": "figure",
                        "content": figure_data
                    }
                else:
                    content = self.generate_report_element(element, si_structured)
                    structured_report["sections"][section_key]["elements"][element_key] = {
                        "type": "text",
                        "content": content
                    }

        # Step 5: Add appendix with question responses summary
        appendix_key = "ANNEXE: RÉSUMÉ DES ANALYSES DÉTAILLÉES"
        structured_report["sections"][appendix_key] = {
            "elements": {}
        }

        for regulation in regulations:
            regulation_questions = [
                q
                for q_id, q in self.question_responses.items()
                if q["regulation"] == regulation
            ]

            regulation_content = ""
            for q_data in regulation_questions[:3]:  # First 3 questions per regulation
                regulation_content += f"**{q_data['question']}**\n"
                regulation_content += f"Sources: {', '.join(q_data['context_sources'])}\n"
                regulation_content += f"{q_data['response'][:300]}...\n\n"

            structured_report["sections"][appendix_key]["elements"][regulation] = {
                "type": "text",
                "content": regulation_content
            }

        return structured_report

    def generate_figure_data(self, figure_config: Dict, si_structured: str) -> Dict:
        """Generate structured data for figures using LLM"""
        figure_title = figure_config["title"]
        
        if "Matrice des Risques" in figure_title:
            return self._generate_risk_matrix_data(si_structured)
        elif "Cartographie des Flux" in figure_title:
            return self._generate_data_flow_network_data(si_structured)
        elif "Architecture de Sécurité" in figure_title:
            return self._generate_security_architecture_data(si_structured)
        elif "Matrice de Conformité RGAA" in figure_title:
            return self._generate_rgaa_compliance_matrix_data(si_structured)
        elif "Timeline de Mise en Conformité" in figure_title:
            return self._generate_compliance_timeline_data(si_structured)
        else:
            return {"type": "unknown", "description": figure_config["description"]}

    def _generate_risk_matrix_data(self, si_structured: str) -> Dict:
        """Generate risk matrix data using LLM"""
        # Get relevant question responses for risk assessment
        risk_responses = []
        risk_questions = ["RGPD_Q1", "RGPD_Q6", "PSSI_Q1", "PSSI_Q3", "RGAA_Q1", "RGAA_Q2"]
        
        for q_id in risk_questions:
            if q_id in self.question_responses:
                risk_responses.append(f"{q_id}: {self.question_responses[q_id]['response']}")
        
        responses_context = "\n".join(risk_responses)
        
        prompt = f"""Analysez les réponses aux questions de conformité et générez une matrice des risques.

SYSTÈME D'INFORMATION:
{si_structured}

RÉPONSES AUX QUESTIONS DE RISQUE:
{responses_context}

Générez uniquement un objet JSON avec cette structure exacte:
{{
    "chart_type": "risk_matrix",
    "regulations": [
        {{
            "name": "RGPD",
            "risk_level": "Faible|Modéré|Élevé",
            "risk_score": 1-5,
            "key_issues": ["issue1", "issue2"]
        }},
        {{
            "name": "PSSI", 
            "risk_level": "Faible|Modéré|Élevé",
            "risk_score": 1-5,
            "key_issues": ["issue1", "issue2"]
        }},
        {{
            "name": "RGAA",
            "risk_level": "Faible|Modéré|Élevé", 
            "risk_score": 1-5,
            "key_issues": ["issue1", "issue2"]
        }}
    ],
    "risk_levels": ["Faible", "Modéré", "Élevé"],
    "color_mapping": {{"Faible": "#green", "Modéré": "#orange", "Élevé": "#red"}}
}}

Réponse JSON:"""

        try:
            if self.use_api:
                response = self._call_api_chat(prompt)
            else:
                response = ollama.chat(
                    model=self.chat_model,
                    messages=[{"role": "user", "content": prompt}],
                )["message"]["content"]
            
            # Parse JSON from response with better error handling
            import json
            
            if not response or not response.strip():
                raise ValueError("Empty response from LLM")
            
            # Extract JSON from response (in case there's extra text)
            start = response.find('{')
            end = response.rfind('}') + 1
            
            if start == -1 or end == 0:
                raise ValueError(f"No JSON found in response: {response[:200]}...")
            
            json_str = response[start:end]
            
            if not json_str.strip():
                raise ValueError("Empty JSON string extracted")
                
            return json.loads(json_str)
            
        except Exception as e:
            logger.error(f"Error generating risk matrix data: {e}")
            return {
                "chart_type": "risk_matrix",
                "error": str(e),
                "regulations": [
                    {"name": "RGPD", "risk_level": "Modéré", "risk_score": 3, "key_issues": ["Data processing unclear"]},
                    {"name": "PSSI", "risk_level": "Élevé", "risk_score": 4, "key_issues": ["Security audit needed"]},
                    {"name": "RGAA", "risk_level": "Élevé", "risk_score": 4, "key_issues": ["Accessibility not assessed"]}
                ],
                "risk_levels": ["Faible", "Modéré", "Élevé"],
                "color_mapping": {"Faible": "#4CAF50", "Modéré": "#FF9800", "Élevé": "#F44336"}
            }

    def _generate_data_flow_network_data(self, si_structured: str) -> Dict:
        """Generate data flow network data using LLM"""
        prompt = f"""Analysez le système d'information et générez les données pour un diagramme de flux de données personnelles.

SYSTÈME D'INFORMATION:
{si_structured}

Générez uniquement un objet JSON avec cette structure exacte:
{{
    "chart_type": "network_diagram",
    "nodes": [
        {{
            "id": "app_name",
            "label": "Application Name",
            "type": "application|database|service",
            "handles_personal_data": true|false,
            "data_types": ["personal", "sensitive", "public"],
            "size": 1-5
        }}
    ],
    "edges": [
        {{
            "source": "source_app",
            "target": "target_app", 
            "data_type": "personal|sensitive|public",
            "protocol": "LDAP|HTTPS|API",
            "encrypted": true|false,
            "width": 1-5
        }}
    ],
    "legend": {{"personal": "#blue", "sensitive": "#red", "public": "#gray"}}
}}

Réponse JSON:"""

        try:
            if self.use_api:
                response = self._call_api_chat(prompt)
            else:
                response = ollama.chat(
                    model=self.chat_model,
                    messages=[{"role": "user", "content": prompt}],
                )["message"]["content"]
            
            import json
            start = response.find('{')
            end = response.rfind('}') + 1
            json_str = response[start:end]
            
            return json.loads(json_str)
            
        except Exception as e:
            logger.error(f"Error generating data flow network data: {e}")
            # Return fallback data based on the SI structure
            return {
                "chart_type": "network_diagram", 
                "error": str(e),
                "nodes": [
                    {"id": "SIFAC", "label": "SIFAC", "type": "application", "handles_personal_data": True, "data_types": ["personal"], "size": 4},
                    {"id": "Apogee", "label": "Apogée", "type": "application", "handles_personal_data": True, "data_types": ["personal"], "size": 5},
                    {"id": "Moodle", "label": "Moodle", "type": "application", "handles_personal_data": True, "data_types": ["personal"], "size": 3},
                    {"id": "LDAP", "label": "LDAP", "type": "service", "handles_personal_data": True, "data_types": ["personal"], "size": 4}
                ],
                "edges": [
                    {"source": "SIFAC", "target": "LDAP", "data_type": "personal", "protocol": "LDAP", "encrypted": True, "width": 3},
                    {"source": "Apogee", "target": "LDAP", "data_type": "personal", "protocol": "LDAP", "encrypted": True, "width": 4},
                    {"source": "Moodle", "target": "LDAP", "data_type": "personal", "protocol": "LDAP", "encrypted": True, "width": 2}
                ],
                "legend": {"personal": "#2196F3", "sensitive": "#F44336", "public": "#9E9E9E"}
            }

    def _generate_security_architecture_data(self, si_structured: str) -> Dict:
        """Generate security architecture data using LLM"""
        prompt = f"""Analysez le système d'information et générez les données pour un diagramme d'architecture de sécurité.

SYSTÈME D'INFORMATION:
{si_structured}

Générez uniquement un objet JSON avec cette structure exacte:
{{
    "chart_type": "security_architecture",
    "zones": [
        {{
            "id": "zone_name",
            "name": "Zone Name", 
            "type": "DMZ|Internal|External|Database",
            "security_level": "High|Medium|Low",
            "color": "#color_code"
        }}
    ],
    "applications": [
        {{
            "name": "app_name",
            "zone": "zone_name",
            "auth_method": "LDAP|OAuth|Certificate",
            "encryption": true|false,
            "monitoring": true|false
        }}
    ],
    "security_flows": [
        {{
            "from": "zone1",
            "to": "zone2", 
            "protocol": "HTTPS|LDAP|TLS",
            "auth_required": true|false,
            "firewall": true|false
        }}
    ]
}}

Réponse JSON:"""

        try:
            if self.use_api:
                response = self._call_api_chat(prompt)
            else:
                response = ollama.chat(
                    model=self.chat_model,
                    messages=[{"role": "user", "content": prompt}],
                )["message"]["content"]
            
            import json
            start = response.find('{')
            end = response.rfind('}') + 1
            json_str = response[start:end]
            
            return json.loads(json_str)
            
        except Exception as e:
            logger.error(f"Error generating security architecture data: {e}")
            # Return fallback security architecture data
            return {
                "chart_type": "security_architecture", 
                "error": str(e),
                "zones": [
                    {"id": "dmz", "name": "DMZ", "type": "DMZ", "security_level": "High", "color": "#FF9800"},
                    {"id": "internal", "name": "Internal Network", "type": "Internal", "security_level": "Medium", "color": "#4CAF50"},
                    {"id": "database", "name": "Database Zone", "type": "Database", "security_level": "High", "color": "#F44336"}
                ],
                "applications": [
                    {"name": "SIFAC", "zone": "internal", "auth_method": "LDAP", "encryption": True, "monitoring": True},
                    {"name": "Apogée", "zone": "internal", "auth_method": "LDAP", "encryption": True, "monitoring": True},
                    {"name": "Moodle", "zone": "dmz", "auth_method": "LDAP", "encryption": True, "monitoring": True},
                    {"name": "LDAP", "zone": "internal", "auth_method": "Certificate", "encryption": True, "monitoring": True},
                    {"name": "SharePoint", "zone": "dmz", "auth_method": "OAuth", "encryption": True, "monitoring": False}
                ],
                "security_flows": [
                    {"from": "dmz", "to": "internal", "protocol": "HTTPS", "auth_required": True, "firewall": True},
                    {"from": "internal", "to": "database", "protocol": "TLS", "auth_required": True, "firewall": True}
                ]
            }

    def _generate_rgaa_compliance_matrix_data(self, si_structured: str) -> Dict:
        """Generate RGAA compliance matrix data using LLM"""
        prompt = f"""Analysez le système d'information et générez les données pour une matrice de conformité RGAA.

SYSTÈME D'INFORMATION:
{si_structured}

Générez uniquement un objet JSON avec cette structure exacte:
{{
    "chart_type": "compliance_matrix",
    "applications": [
        {{
            "name": "app_name",
            "current_level": "NC|A|AA|AAA",
            "target_level": "A|AA|AAA", 
            "score": 0-100,
            "issues_count": 0-50,
            "priority": "Low|Medium|High|Critical"
        }}
    ],
    "compliance_levels": ["NC", "A", "AA", "AAA"],
    "level_colors": {{"NC": "#red", "A": "#orange", "AA": "#yellow", "AAA": "#green"}},
    "summary": {{
        "total_apps": 5,
        "compliant_apps": 2,
        "compliance_rate": 40
    }}
}}

Réponse JSON:"""

        try:
            if self.use_api:
                response = self._call_api_chat(prompt)
            else:
                response = ollama.chat(
                    model=self.chat_model,
                    messages=[{"role": "user", "content": prompt}],
                )["message"]["content"]
            
            import json
            start = response.find('{')
            end = response.rfind('}') + 1
            json_str = response[start:end]
            
            return json.loads(json_str)
            
        except Exception as e:
            logger.error(f"Error generating RGAA compliance matrix data: {e}")
            return {"chart_type": "compliance_matrix", "error": str(e), "applications": [], "compliance_levels": ["NC", "A", "AA", "AAA"]}

    def _generate_compliance_timeline_data(self, si_structured: str) -> Dict:
        """Generate compliance timeline data using LLM"""
        # Get priority questions responses
        priority_responses = []
        priority_questions = ["RGPD_Q6", "PSSI_Q1", "PSSI_Q3", "RGAA_Q1", "RGAA_Q7", "RGAA_Q8"]
        
        for q_id in priority_questions:
            if q_id in self.question_responses:
                priority_responses.append(f"{q_id}: {self.question_responses[q_id]['response']}")
        
        responses_context = "\n".join(priority_responses)
        
        prompt = f"""Analysez les réponses et générez un planning de mise en conformité.

SYSTÈME D'INFORMATION:
{si_structured}

RÉPONSES AUX QUESTIONS PRIORITAIRES:
{responses_context}

Générez uniquement un objet JSON avec cette structure exacte:
{{
    "chart_type": "gantt_chart",
    "tasks": [
        {{
            "id": "task_id",
            "name": "Task Name",
            "regulation": "RGPD|PSSI|RGAA",
            "start_date": "2025-09-01",
            "end_date": "2025-10-15", 
            "duration_days": 45,
            "priority": "Critical|High|Medium|Low",
            "status": "Not Started|In Progress|Completed",
            "dependencies": ["task_id1", "task_id2"],
            "responsible": "DPO|RSSI|Accessibility Team"
        }}
    ],
    "milestones": [
        {{
            "name": "Milestone Name",
            "date": "2025-12-31",
            "type": "Deadline|Review|Audit"
        }}
    ],
    "timeline": {{
        "start": "2025-09-01",
        "end": "2026-08-31",
        "phases": ["Analysis", "Implementation", "Testing", "Deployment"]
    }}
}}

Réponse JSON:"""

        try:
            if self.use_api:
                response = self._call_api_chat(prompt)
            else:
                response = ollama.chat(
                    model=self.chat_model,
                    messages=[{"role": "user", "content": prompt}],
                )["message"]["content"]
            
            import json
            start = response.find('{')
            end = response.rfind('}') + 1
            json_str = response[start:end]
            
            return json.loads(json_str)
            
        except Exception as e:
            logger.error(f"Error generating compliance timeline data: {e}")
            # Return fallback timeline data based on compliance priorities
            return {
                "chart_type": "gantt_chart", 
                "error": str(e),
                "tasks": [
                    {
                        "id": "rgpd_registry", "name": "Finaliser registre RGPD", "regulation": "RGPD",
                        "start_date": "2025-09-01", "end_date": "2025-10-01", "duration_days": 30,
                        "priority": "Critical", "status": "Not Started", "dependencies": [],
                        "responsible": "DPO"
                    },
                    {
                        "id": "rgpd_dpia", "name": "Réaliser DPIA SIFAC/Apogée", "regulation": "RGPD",
                        "start_date": "2025-10-01", "end_date": "2025-11-15", "duration_days": 45,
                        "priority": "Critical", "status": "Not Started", "dependencies": ["rgpd_registry"],
                        "responsible": "DPO"
                    },
                    {
                        "id": "pssi_homologation", "name": "Processus d'homologation sécurité", "regulation": "PSSI",
                        "start_date": "2025-09-15", "end_date": "2025-12-31", "duration_days": 107,
                        "priority": "High", "status": "Not Started", "dependencies": [],
                        "responsible": "RSSI"
                    },
                    {
                        "id": "rgaa_audit", "name": "Audit RGAA SIFAC/Apogée", "regulation": "RGAA",
                        "start_date": "2025-11-01", "end_date": "2025-12-15", "duration_days": 44,
                        "priority": "High", "status": "Not Started", "dependencies": [],
                        "responsible": "Accessibility Team"
                    }
                ],
                "milestones": [
                    {"name": "Registre RGPD finalisé", "date": "2025-10-01", "type": "Deadline"},
                    {"name": "Homologation validée", "date": "2025-12-31", "type": "Audit"},
                    {"name": "Conformité RGAA niveau A", "date": "2026-03-31", "type": "Review"}
                ],
                "timeline": {
                    "start": "2025-09-01",
                    "end": "2026-03-31",
                    "phases": ["Analysis", "Implementation", "Testing", "Deployment"]
                }
            }

    def structured_report_to_markdown(self, structured_report: Dict) -> str:
        """Convert structured report dictionary to markdown string"""
        
        # Build markdown report
        metadata = structured_report["metadata"]
        report = f"""# {metadata['title']}

**Date d'audit**: {metadata['date']}
**Système analysé**: {metadata['system_summary']}
**Réglementations**: {', '.join(metadata['regulations'])}

---

"""

        # Process each section
        for section_title, section_data in structured_report["sections"].items():
            report += f"\n## {section_title}\n\n"
            
            # Process each element in the section
            for element_title, element_data in section_data["elements"].items():
                report += f"### {element_title}\n\n"
                report += f"{element_data['content']}\n\n"

        report += "\n---\n*Rapport généré automatiquement par le système d'audit de conformité*"
        
        return report

    def analyze_si_compliance(
        self,
        apps_df: pd.DataFrame,
        links_df: pd.DataFrame,
        regulations: List[str] = ["RGPD", "PSSI", "RGAA"],
    ) -> str:
        """Main method to analyze SI compliance and generate report"""
        logger.info(
            f"Starting compliance analysis for SI with {len(apps_df)} applications"
        )

        # Setup and load vector database
        if not self.setup_models():
            raise Exception("Failed to setup models")

        if not self.load_vector_db():
            raise Exception("Failed to load vector database")

        # Generate structured report (as dict)
        structured_report = self.generate_full_report(apps_df, links_df, regulations)
        
        # Convert to markdown string
        report = self.structured_report_to_markdown(structured_report)

        return report


def create_sample_dataframes():
    """Create sample DataFrames for testing"""
    # Sample applications DataFrame with extended columns
    apps_data = {
        "nom_application": ["SIFAC", "Apogée", "Moodle", "LDAP", "SharePoint"],
        "type_application": ["ERP", "ERP", "LMS", "Directory", "Portal"],
        "fonction": [
            "Gestion financière",
            "Gestion scolarité",
            "Plateforme pédagogique",
            "Annuaire",
            "Collaboration",
        ],
        "technologie": ["Java", "Java", "PHP", "C", ".NET"],
        "architecture": ["Web", "Client-serveur", "Web", "Client-serveur", "Web"],
        "base_donnees": ["Oracle", "Oracle", "MySQL", "LDAP", "SQL Server"],
        "environnement": ["On-premise", "On-premise", "Cloud", "On-premise", "Hybrid"],
        "secteur_utilisation": [
            "Administrative",
            "Academic",
            "Academic",
            "Administrative",
            "Administrative",
        ],
        "target_users": [
            "Personnel administratif",
            "Étudiants, Personnel",
            "Étudiants, Enseignants",
            "Tous",
            "Personnel",
        ],
        "license_type": [
            "Commercial",
            "Commercial",
            "Open Source",
            "Open Source",
            "Commercial",
        ],
        "protocoles_supportes": [
            "SOAP, REST",
            "SOAP",
            "REST, LDAP",
            "LDAP",
            "REST, SOAP",
        ],
        "formats_donnees_supportes": [
            "XML, JSON",
            "XML",
            "JSON, XML",
            "LDIF",
            "JSON, XML",
        ],
        "integration_capabilities": ["High", "Medium", "High", "High", "High"],
        # Extended columns for compliance
        "donnees_personnelles": [True, True, True, True, False],
        "niveau_criticite": ["High", "Critical", "Medium", "High", "Medium"],
        "niveau_conformite_rgaa": ["NC", "NC", "AA", "NA", "A"],
        "localisation_donnees": ["EU", "EU", "EU", "EU", "Mixte"],
        "date_derniere_revision": [
            "2023-06-01",
            "2023-03-15",
            "2023-12-01",
            "2023-09-10",
            "2023-07-20",
        ],
    }

    apps_df = pd.DataFrame(apps_data)

    # Sample links DataFrame with extended columns
    links_data = {
        "source_app": ["SIFAC", "Apogée", "Moodle", "LDAP"],
        "target_app": ["LDAP", "LDAP", "LDAP", "SharePoint"],
        "pattern_integration": [
            "Point-to-Point",
            "Point-to-Point",
            "LDAP Auth",
            "API Gateway",
        ],
        "mode_communication": ["Synchrone", "Synchrone", "Synchrone", "Asynchrone"],
        "protocole_transport": ["LDAP", "LDAP", "LDAP", "HTTPS"],
        "format_donnees": ["LDIF", "LDIF", "LDIF", "JSON"],
        "criticite_liaison": ["High", "Critical", "Medium", "Medium"],
        "authentification": ["LDAP", "LDAP", "LDAP", "OAuth"],
        "chiffrement": ["TLS", "TLS", "TLS", "TLS"],
        # Extended columns for compliance
        "donnees_sensibles": [True, True, False, False],
        "supervision_active": [True, True, True, False],
    }

    links_df = pd.DataFrame(links_data)

    return apps_df, links_df


def main():
    """Example usage of the StructuredComplianceAdvisor"""
    print("🏗️ Structured Compliance Advisory System")
    print("=" * 60)

    try:
        # Create sample data
        apps_df, links_df = create_sample_dataframes()
        print(f"📊 Sample SI: {len(apps_df)} applications, {len(links_df)} links")

        # Example 1: Using local models (default)
        print("\n🔧 Example 1: Using Local Models (Ollama)")
        advisor_local = StructuredComplianceAdvisor(use_api=False)

        # Example 2: Using OpenAI API
        print("\n🌐 Example 2: Using OpenAI API")
        api_config_openai = {
            "provider": "openai",
            "api_key": "your_API_key_here",
            "chat_model": "o4-mini",
            "embedding_model": "text-embedding-3-small",
        }
        advisor_api_openai = StructuredComplianceAdvisor(
            use_api=True, api_config=api_config_openai
        )

        # Example 3: Using Anthropic API
        print("\n🤖 Example 3: Using Anthropic API")
        api_config_anthropic = {
            "provider": "anthropic",
            "api_key": "your-anthropic-api-key-here",
            "openai_api_key": "YOUR_OPENAI_API_KEY",  # For embeddings
            "chat_model": "claude-3-sonnet-20240229",
            "embedding_model": "text-embedding-3-small",
        }
        advisor_api_anthropic = StructuredComplianceAdvisor(
            use_api=True, api_config=api_config_anthropic
        )

        # Use OpenAI API advisor for demo
        advisor = advisor_api_openai

        # Generate complete report
        print("\n⏳ Generating structured compliance report...")
        report = advisor.analyze_si_compliance(apps_df, links_df)

        print("\n" + "=" * 80)
        print(report)
        print("=" * 80)

        print(f"\n✅ Structured report generated successfully!")
        print(f"📋 Questions processed: {len(advisor.question_responses)}")
        print(f"🔧 Model type: {'API' if advisor.use_api else 'Local'}")

    except Exception as e:
        print(f"❌ Error: {str(e)}")
        import traceback

        traceback.print_exc()


if __name__ == "__main__":
    main()
