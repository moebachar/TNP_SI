# Multi-stage Docker build for TNP SI Full-Stack App
FROM node:18-alpine AS frontend

# Setup frontend
WORKDIR /app/frontend
COPY front-end/package*.json ./
RUN npm install
COPY front-end/ ./

# Python backend stage
FROM python:3.11-slim

# Install system dependencies
RUN apt-get update && apt-get install -y \
    build-essential \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Set working directory
WORKDIR /app

# Copy and install Python dependencies
COPY back-end/requirements.txt ./

# Install most dependencies from PyPI first
RUN pip install --no-cache-dir \
    flask==3.1.2 \
    flask-cors==6.0.1 \
    pandas==2.3.2 \
    numpy==1.26.4 \
    scikit-learn==1.7.1 \
    networkx==3.5 \
    node2vec==0.5.0 \
    openai==1.102.0 \
    anthropic==0.64.0 \
    ollama==0.5.3 \
    chromadb==1.0.20 \
    transformers==4.56.0 \
    PyPDF2==3.0.1 \
    reportlab==4.4.3 \
    matplotlib==3.10.6 \
    seaborn==0.13.2 \
    pillow==11.3.0 \
    requests==2.32.5 \
    python-dateutil==2.9.0.post0 \
    tqdm==4.67.1 \
    pyyaml==6.0.2 \
    werkzeug==3.1.3 \
    psutil==7.0.0 \
    tensorboard==2.20.0

# Install CPU-only PyTorch separately
RUN pip install --no-cache-dir \
    torch==2.8.0+cpu \
    torchvision==0.23.0+cpu \
    torchaudio==2.8.0+cpu \
    --index-url https://download.pytorch.org/whl/cpu

# Copy backend code
COPY back-end/ ./backend/

# Copy frontend source from previous stage
COPY --from=frontend /app/frontend ./frontend/

# Create necessary directories
RUN mkdir -p /app/backend/chroma_db

# Install Node.js for running React dev server
RUN apt-get update && apt-get install -y nodejs npm && rm -rf /var/lib/apt/lists/*

# Expose both ports
EXPOSE 5000 3000

# Set environment variables
ENV PYTHONPATH=/app/backend
ENV FLASK_APP=backend/server.py
ENV FLASK_ENV=production

# Health check - comprehensive check for both API and frontend
HEALTHCHECK --interval=30s --timeout=15s --start-period=30s --retries=3 \
    CMD curl -f http://localhost:5000/health && \
        curl -f http://localhost:5000/ && \
        curl -f http://localhost:5000/datasets || exit 1

# Create startup script
RUN echo '#!/bin/bash\n\
cd /app/frontend && npm start &\n\
cd /app/backend && python server.py' > /app/start.sh && chmod +x /app/start.sh

# Run both frontend and backend
WORKDIR /app
CMD ["/bin/bash", "/app/start.sh"]