#!/bin/bash
echo "🚀 TNP SI Smart Launcher"
echo "========================"

echo "📦 Step 1: Starting Docker backend..."
docker-compose up -d

echo "⏳ Waiting for backend to be ready..."
sleep 8

echo "🔍 Step 2: Checking Node.js installation..."

# Check if Node.js is installed
if command -v node >/dev/null 2>&1; then
    echo "✅ Node.js is already installed ($(node --version))"
else
    echo "⚠️  Node.js not found. Installing Node.js..."

    # Detect OS
    if [[ "$OSTYPE" == "linux-gnu"* ]]; then
        # Linux
        echo "📥 Installing Node.js on Linux..."
        if command -v apt >/dev/null 2>&1; then
            # Ubuntu/Debian
            sudo apt update
            sudo apt install -y nodejs npm
        elif command -v yum >/dev/null 2>&1; then
            # CentOS/RHEL
            sudo yum install -y nodejs npm
        elif command -v dnf >/dev/null 2>&1; then
            # Fedora
            sudo dnf install -y nodejs npm
        else
            echo "❌ Unsupported Linux distribution"
            echo "Please install Node.js manually: https://nodejs.org"
            exit 1
        fi
    elif [[ "$OSTYPE" == "darwin"* ]]; then
        # macOS
        echo "📥 Installing Node.js on macOS..."
        if command -v brew >/dev/null 2>&1; then
            brew install node
        else
            echo "Installing Homebrew first..."
            /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
            brew install node
        fi
    else
        echo "❌ Unsupported operating system: $OSTYPE"
        echo "Please install Node.js manually: https://nodejs.org"
        exit 1
    fi

    # Verify installation
    if command -v node >/dev/null 2>&1; then
        echo "✅ Node.js installed successfully! ($(node --version))"
    else
        echo "❌ Node.js installation failed"
        echo "Please install Node.js manually: https://nodejs.org"
        exit 1
    fi
fi

echo "📁 Step 3: Installing app dependencies..."
cd front-end

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "Installing npm packages..."
    npm install
    if [ $? -ne 0 ]; then
        echo "❌ Failed to install dependencies"
        exit 1
    fi
else
    echo "✅ Dependencies already installed"
fi

echo "🖥️ Step 4: Launching TNP SI Desktop App..."
npm run dev

echo "🛑 App closed. Stopping backend..."
cd ..
docker-compose down

echo "✅ TNP SI has been shut down completely."