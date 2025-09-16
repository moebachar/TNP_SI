const fs = require('fs-extra');
const path = require('path');
const { execSync } = require('child_process');

console.log('🔧 Preparing backend for desktop distribution...');

const backendSrc = path.join(__dirname, '../../back-end');
const frontendRoot = path.join(__dirname, '..');
const buildResourcesDir = path.join(frontendRoot, 'build-resources');

// Create build resources directory
fs.ensureDirSync(buildResourcesDir);

// Copy critical backend files to build resources
console.log('📁 Copying backend files...');

const filesToCopy = [
  'server.py',
  'requirements.txt',
  'clean_data/',
  'reg/',
  '*.pth',
  '*.pkl',
  '*.json',
  '*.csv',
  'inference.py',
  'inference_anomaly.py',
  'inference_link_predictor.py',
  'structured_compliance_advisor.py',
  'interoperability_scoring.py',
  'improved_pdf_generator.py'
];

// Copy each file/directory
filesToCopy.forEach(item => {
  const srcPath = path.join(backendSrc, item);
  const destPath = path.join(buildResourcesDir, 'backend', item);

  try {
    if (item.includes('*')) {
      // Handle glob patterns
      const glob = require('glob');
      const files = glob.sync(srcPath);
      files.forEach(file => {
        const relativePath = path.relative(backendSrc, file);
        const dest = path.join(buildResourcesDir, 'backend', relativePath);
        fs.copySync(file, dest);
      });
    } else if (fs.existsSync(srcPath)) {
      fs.copySync(srcPath, destPath);
      console.log(`✅ Copied: ${item}`);
    } else {
      console.log(`⚠️  Not found: ${item}`);
    }
  } catch (error) {
    console.error(`❌ Error copying ${item}:`, error.message);
  }
});

// Create a minimal Python requirements file for bundling
const minimalRequirements = `
flask==2.3.3
flask-cors==4.0.0
pandas==2.1.1
numpy==1.24.3
torch==2.1.0
scikit-learn==1.3.0
ollama==0.1.7
openai==1.3.0
anthropic==0.7.7
chromadb==0.4.15
PyPDF2==3.0.1
reportlab==3.6.0
`.trim();

fs.writeFileSync(
  path.join(buildResourcesDir, 'backend', 'requirements-minimal.txt'),
  minimalRequirements
);

// Create backend startup script
const startupScript = `
import os
import sys
import subprocess
from pathlib import Path

def start_backend():
    """Start the Flask backend server"""

    # Get the backend directory
    if hasattr(sys, '_MEIPASS'):
        # Running from PyInstaller bundle
        backend_dir = Path(sys._MEIPASS)
    else:
        # Running from source
        backend_dir = Path(__file__).parent

    server_path = backend_dir / 'server.py'

    if not server_path.exists():
        print(f"❌ Backend server not found at: {server_path}")
        return False

    try:
        # Change to backend directory
        os.chdir(backend_dir)

        # Start the Flask server
        print("🚀 Starting TNP SI Backend Server...")
        subprocess.run([sys.executable, str(server_path)], check=True)
        return True

    except Exception as e:
        print(f"❌ Error starting backend: {e}")
        return False

if __name__ == "__main__":
    start_backend()
`;

fs.writeFileSync(
  path.join(buildResourcesDir, 'backend', 'start_backend.py'),
  startupScript
);

console.log('✅ Backend preparation completed!');
console.log(`📦 Backend files prepared in: ${buildResourcesDir}`);