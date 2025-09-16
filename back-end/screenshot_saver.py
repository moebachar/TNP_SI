"""
Screenshot Saver Service
Handles saving base64 images to the frontend assets folder
"""
import os
import base64
from flask import Flask, request, jsonify
from flask_cors import CORS
import logging

app = Flask(__name__)
CORS(app)

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Path to frontend assets
FRONTEND_ASSETS_PATH = os.path.join(os.path.dirname(__file__), '..', 'front-end', 'src', 'assets', 'screenshots')

@app.route('/save-screenshot', methods=['POST'])
def save_screenshot():
    """Save base64 image to frontend assets folder"""
    try:
        data = request.get_json()
        filename = data.get('filename')
        base64_data = data.get('base64Data')
        
        if not filename or not base64_data:
            return jsonify({'error': 'Missing filename or base64Data'}), 400
        
        # Remove data:image/png;base64, prefix if present
        if ',' in base64_data:
            base64_data = base64_data.split(',')[1]
        
        # Create screenshots directory if it doesn't exist
        os.makedirs(FRONTEND_ASSETS_PATH, exist_ok=True)
        
        # Decode base64 and save
        image_data = base64.b64decode(base64_data)
        file_path = os.path.join(FRONTEND_ASSETS_PATH, filename)
        
        with open(file_path, 'wb') as f:
            f.write(image_data)
        
        logger.info(f"Screenshot saved: {file_path}")
        
        return jsonify({
            'success': True,
            'path': f"src/assets/screenshots/{filename}",
            'message': f'Screenshot saved successfully: {filename}'
        })
        
    except Exception as e:
        logger.error(f"Error saving screenshot: {str(e)}")
        return jsonify({'error': str(e)}), 500

@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({'status': 'ok', 'service': 'screenshot-saver'})

if __name__ == '__main__':
    logger.info("Starting Screenshot Saver Service on port 5001...")
    app.run(debug=True, port=5001, host='0.0.0.0')