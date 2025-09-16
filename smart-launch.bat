@echo off
echo 🚀 TNP SI Smart Launcher
echo ========================

echo 📦 Step 1: Starting Docker backend...
docker-compose up -d

echo ⏳ Waiting for backend to be ready...
timeout /t 8 /nobreak >nul

echo 🔍 Step 2: Checking Node.js installation...

REM Check if Node.js is installed
node --version >nul 2>&1
if %errorlevel% == 0 (
    echo ✅ Node.js is already installed
    goto :run_app
)

echo ⚠️  Node.js not found. Installing Node.js...
echo 📥 Downloading Node.js installer...

REM Create temp directory
if not exist "%TEMP%\tnp-setup" mkdir "%TEMP%\tnp-setup"
cd /d "%TEMP%\tnp-setup"

REM Download Node.js LTS (Windows x64)
echo Downloading Node.js LTS...
powershell -Command "Invoke-WebRequest -Uri 'https://nodejs.org/dist/v18.19.0/node-v18.19.0-x64.msi' -OutFile 'nodejs.msi'"

if not exist "nodejs.msi" (
    echo ❌ Failed to download Node.js installer
    echo Please install Node.js manually from https://nodejs.org
    pause
    exit /b 1
)

echo 🔧 Installing Node.js (this may take a few minutes)...
echo Please follow the installation wizard that will appear.
msiexec /i nodejs.msi /quiet /norestart

echo ⏳ Waiting for installation to complete...
timeout /t 30 /nobreak >nul

REM Refresh environment variables
echo 🔄 Refreshing environment...
for /f "tokens=2*" %%a in ('reg query "HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment" /v PATH 2^>nul') do set "PATH=%%b"
for /f "tokens=2*" %%a in ('reg query "HKCU\Environment" /v PATH 2^>nul') do set "PATH=%PATH%;%%b"

REM Clean up
cd /d "%~dp0"
rmdir /s /q "%TEMP%\tnp-setup"

REM Verify installation
node --version >nul 2>&1
if %errorlevel% == 0 (
    echo ✅ Node.js installed successfully!
) else (
    echo ❌ Node.js installation failed or requires system restart
    echo Please restart your computer and try again, or install Node.js manually
    pause
    exit /b 1
)

:run_app
echo 📁 Step 3: Installing app dependencies...
cd front-end

REM Check if node_modules exists
if not exist "node_modules" (
    echo Installing npm packages...
    npm install
    if %errorlevel% neq 0 (
        echo ❌ Failed to install dependencies
        pause
        exit /b 1
    )
) else (
    echo ✅ Dependencies already installed
)

echo 🖥️ Step 4: Launching TNP SI Desktop App...
npm run dev

echo 🛑 App closed. Stopping backend...
cd ..
docker-compose down

echo ✅ TNP SI has been shut down completely.
pause