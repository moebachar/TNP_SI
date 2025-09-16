# TNP SI - Docker Deployment

## Quick Start

### Prerequisites
- Docker and Docker Compose installed
- At least 4GB RAM available for the container

### Running the Application

1. **Clone and build:**
```bash
git clone <your-repo-url>
cd TNP_SI
docker-compose up --build
```

2. **Access the application:**
- Open your browser to: `http://localhost:5000`
- The React frontend is served by the Flask backend

3. **Stop the application:**
```bash
docker-compose down
```

## Development Mode

### Build only:
```bash
docker build -t tnp-si .
```

### Run with custom port:
```bash
docker run -p 8000:5000 tnp-si
```

### Run with volume mounts for development:
```bash
docker run -p 5000:5000 \
  -v $(pwd)/back-end:/app/backend \
  -v tnp_data:/app/backend/clean_data \
  tnp-si
```

## Features Included

✅ **Full Stack Application:**
- React frontend (pre-built and served by Flask)
- Flask API backend with all ML capabilities
- All Python dependencies installed

✅ **Persistent Data:**
- Vector database (ChromaDB) persisted in Docker volume
- Application data preserved between container restarts

✅ **Health Monitoring:**
- Built-in health checks
- Automatic restart on failure

✅ **Production Ready:**
- Multi-stage build for optimized image size
- Proper error handling and logging

## API Endpoints

Once running, the following endpoints are available:
- `GET /` - Health check and API documentation
- `POST /predict` - Application predictions
- `POST /anomaly` - Anomaly detection
- `POST /links/predict` - Link predictions
- `POST /compliance` - Compliance reports
- `POST /generate-report` - PDF report generation

## Troubleshooting

### Container won't start:
```bash
docker-compose logs tnp-si
```

### Reset all data:
```bash
docker-compose down -v
docker-compose up --build
```

### Check container health:
```bash
docker-compose ps
```

## Resource Requirements

- **RAM:** Minimum 4GB (8GB recommended for ML models)
- **CPU:** 2+ cores recommended
- **Storage:** ~2GB for image + data volumes
- **Ports:** 5000 (configurable via docker-compose.yml)