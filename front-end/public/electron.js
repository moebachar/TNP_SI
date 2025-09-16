const { app, BrowserWindow, Menu, dialog, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");
const { spawn } = require("child_process");
const isDev = require("electron-is-dev");

let mainWindow;
let backendProcess;

function createApplicationMenu() {
  const template = [
    {
      label: 'Fichier',
      submenu: [
        {
          label: 'Nouveau Fichier',
          accelerator: 'CmdOrCtrl+N',
          click: () => {
            // Send message to renderer process
            mainWindow.webContents.send('menu-action', { action: 'new-file' });
          }
        },
        {
          label: 'Importer un Fichier',
          accelerator: 'CmdOrCtrl+O',
          click: () => {
            // Send message to renderer process
            mainWindow.webContents.send('menu-action', { action: 'import-file' });
          }
        },
        { type: 'separator' },
        {
          label: 'Sauvegarder',
          accelerator: 'CmdOrCtrl+S',
          click: () => {
            mainWindow.webContents.send('menu-action', { action: 'save' });
          }
        },
        {
          label: 'Sauvegarder sous...',
          accelerator: 'CmdOrCtrl+Shift+S',
          click: () => {
            mainWindow.webContents.send('menu-action', { action: 'save-as' });
          }
        },
        { type: 'separator' },
        {
          label: 'Exporter',
          submenu: [
            {
              label: 'Exporter en XML',
              click: () => {
                mainWindow.webContents.send('menu-action', { action: 'export-xml' });
              }
            },
            {
              label: 'Exporter en PNG',
              click: () => {
                mainWindow.webContents.send('menu-action', { action: 'export-png' });
              }
            },
            {
              label: 'Exporter en PDF',
              click: () => {
                mainWindow.webContents.send('menu-action', { action: 'export-pdf' });
              }
            }
          ]
        },
        { type: 'separator' },
        {
          label: 'Quitter',
          accelerator: process.platform === 'darwin' ? 'Cmd+Q' : 'Ctrl+Q',
          click: () => {
            app.quit();
          }
        }
      ]
    },
    {
      label: 'Édition',
      submenu: [
        {
          label: 'Annuler',
          accelerator: 'CmdOrCtrl+Z',
          click: () => {
            mainWindow.webContents.send('menu-action', { action: 'undo' });
          }
        },
        {
          label: 'Refaire',
          accelerator: 'CmdOrCtrl+Y',
          click: () => {
            mainWindow.webContents.send('menu-action', { action: 'redo' });
          }
        },
        { type: 'separator' },
        {
          label: 'Copier',
          accelerator: 'CmdOrCtrl+C',
          role: 'copy'
        },
        {
          label: 'Coller',
          accelerator: 'CmdOrCtrl+V',
          role: 'paste'
        },
        { type: 'separator' },
        {
          label: 'Sélectionner tout',
          accelerator: 'CmdOrCtrl+A',
          role: 'selectall'
        }
      ]
    },
    {
      label: 'Affichage',
      submenu: [
        {
          label: 'Zoom avant',
          accelerator: 'CmdOrCtrl+Plus',
          click: () => {
            mainWindow.webContents.send('menu-action', { action: 'zoom-in' });
          }
        },
        {
          label: 'Zoom arrière',
          accelerator: 'CmdOrCtrl+-',
          click: () => {
            mainWindow.webContents.send('menu-action', { action: 'zoom-out' });
          }
        },
        {
          label: 'Zoom normal',
          accelerator: 'CmdOrCtrl+0',
          click: () => {
            mainWindow.webContents.send('menu-action', { action: 'zoom-reset' });
          }
        },
        {
          label: 'Ajuster à la fenêtre',
          accelerator: 'CmdOrCtrl+F',
          click: () => {
            mainWindow.webContents.send('menu-action', { action: 'fit-view' });
          }
        },
        { type: 'separator' },
        {
          label: 'Plein écran',
          accelerator: process.platform === 'darwin' ? 'Ctrl+Cmd+F' : 'F11',
          click: () => {
            const isFullScreen = mainWindow.isFullScreen();
            mainWindow.setFullScreen(!isFullScreen);
          }
        },
        { type: 'separator' },
        {
          label: 'Outils de développement',
          accelerator: process.platform === 'darwin' ? 'Alt+Cmd+I' : 'Ctrl+Shift+I',
          click: () => {
            mainWindow.webContents.toggleDevTools();
          }
        }
      ]
    },
    {
      label: 'Fenêtre',
      submenu: [
        {
          label: 'Réduire',
          accelerator: 'CmdOrCtrl+M',
          role: 'minimize'
        },
        {
          label: 'Fermer',
          accelerator: 'CmdOrCtrl+W',
          role: 'close'
        }
      ]
    },
    {
      label: 'Aide',
      submenu: [
        {
          label: 'À propos de TNP SI',
          click: () => {
            mainWindow.webContents.send('menu-action', { action: 'about' });
          }
        },
        {
          label: 'Documentation',
          click: () => {
            mainWindow.webContents.send('menu-action', { action: 'documentation' });
          }
        }
      ]
    }
  ];

  // macOS specific menu adjustments
  if (process.platform === 'darwin') {
    template.unshift({
      label: 'TNP SI',
      submenu: [
        {
          label: 'À propos de TNP SI',
          click: () => {
            mainWindow.webContents.send('menu-action', { action: 'about' });
          }
        },
        { type: 'separator' },
        {
          label: 'Services',
          role: 'services'
        },
        { type: 'separator' },
        {
          label: 'Masquer TNP SI',
          accelerator: 'Command+H',
          role: 'hide'
        },
        {
          label: 'Masquer les autres',
          accelerator: 'Command+Shift+H',
          role: 'hideothers'
        },
        {
          label: 'Tout afficher',
          role: 'unhide'
        },
        { type: 'separator' },
        {
          label: 'Quitter',
          accelerator: 'Command+Q',
          click: () => {
            app.quit();
          }
        }
      ]
    });
  }

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

function startBackend() {
  return new Promise((resolve, reject) => {
    console.log("🚀 Starting TNP SI Backend Server...");

    let backendPath;
    let pythonCmd;

    if (isDev) {
      // Development mode: use source files with tnpc environment
      backendPath = path.join(__dirname, "../../back-end/server.py");
      pythonCmd = "C:/Users/hp/anaconda3/envs/tnpc/python.exe";
    } else {
      // Production mode: use bundled backend
      const resourcesPath = process.resourcesPath;
      backendPath = path.join(resourcesPath, "backend/server.py");

      // Try to find Python in common locations, prioritizing anaconda tnpc environment
      const pythonPaths = [
        "C:/Users/hp/anaconda3/envs/tnpc/python.exe", // Your working environment
        "python",
        "python3",
        path.join(resourcesPath, "python/python.exe"),
        path.join(process.cwd(), "python/python.exe")
      ];

      pythonCmd = pythonPaths.find(cmd => {
        try {
          const result = spawn.sync(cmd, ["--version"], { stdio: "ignore" });
          return result.status === 0;
        } catch {
          return false;
        }
      }) || "python";
    }

    if (!fs.existsSync(backendPath)) {
      console.error(`❌ Backend server not found at: ${backendPath}`);
      resolve(false);
      return;
    }

    try {
      console.log(`🔧 Starting backend: ${pythonCmd} ${backendPath}`);

      backendProcess = spawn(pythonCmd, [backendPath], {
        cwd: path.dirname(backendPath),
        stdio: ["ignore", "pipe", "pipe"]
      });

      backendProcess.stdout.on("data", (data) => {
        console.log(`Backend stdout: ${data}`);
      });

      backendProcess.stderr.on("data", (data) => {
        console.error(`Backend stderr: ${data}`);
      });

      backendProcess.on("error", (error) => {
        console.error(`❌ Backend error: ${error}`);
        resolve(false);
      });

      backendProcess.on("exit", (code) => {
        console.log(`Backend exited with code: ${code}`);
        if (code !== 0) {
          resolve(false);
        }
      });

      // Wait a moment for the server to start
      setTimeout(() => {
        console.log("✅ Backend server started successfully");
        resolve(true);
      }, 3000);

    } catch (error) {
      console.error(`❌ Error starting backend: ${error}`);
      resolve(false);
    }
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    title: "TNP Information Systems",
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      enableRemoteModule: true,
    },
    icon: path.join(__dirname, "TNP.png"),
    show: false // Don't show until backend is ready
  });

  // Show window when ready to prevent white screen
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Charger l'app React
  mainWindow.loadURL(
    isDev
      ? "http://localhost:3000"
      : `file://${path.join(__dirname, "../build/index.html")}`
  );

  // Ouvrir DevTools en dev
  if (isDev) {
    mainWindow.webContents.openDevTools();
  }
}

app.whenReady().then(async () => {
  createApplicationMenu();

  // Start backend server first
  console.log("🔧 Initializing TNP SI Desktop Application...");
  const backendStarted = await startBackend();

  if (!backendStarted && !isDev) {
    console.error("❌ Failed to start backend server. App may not function correctly.");

    // Show error dialog
    const { response } = await dialog.showMessageBox({
      type: 'error',
      title: 'TNP SI - Backend Error',
      message: 'Failed to start the backend server',
      detail: 'The application backend could not be started. Some features may not work correctly.',
      buttons: ['Continue Anyway', 'Exit'],
      defaultId: 1
    });

    if (response === 1) {
      app.quit();
      return;
    }
  }

  // Create main window
  createWindow();

  // Register IPC handlers after app is ready
  setupIpcHandlers();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  // Cleanup backend process when app is closing
  if (backendProcess) {
    console.log("🔧 Stopping backend server...");
    backendProcess.kill('SIGTERM');
    backendProcess = null;
  }

  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", () => {
  // Force cleanup on app quit
  if (backendProcess) {
    console.log("🔧 Force stopping backend server...");
    backendProcess.kill('SIGKILL');
    backendProcess = null;
  }
});

// Setup IPC handlers for file operations
function setupIpcHandlers() {
  ipcMain.handle('open-file-dialog', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Ouvrir un projet POS',
      filters: [
        { name: 'Fichiers XML', extensions: ['xml'] },
        { name: 'Tous les fichiers', extensions: ['*'] }
      ],
      properties: ['openFile']
    });

    if (!result.canceled && result.filePaths.length > 0) {
      try {
        const filePath = result.filePaths[0];
        const fileContent = fs.readFileSync(filePath, 'utf8');
        return {
          success: true,
          filePath,
          fileName: path.basename(filePath),
          content: fileContent
        };
      } catch (error) {
        return {
          success: false,
          error: error.message
        };
      }
    }

    return {
      success: false,
      canceled: true
    };
  });

  ipcMain.handle('save-file-dialog', async (event, { content, defaultName = 'projet-pos.xml' }) => {
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Sauvegarder le projet POS',
      defaultPath: defaultName,
      filters: [
        { name: 'Fichiers XML', extensions: ['xml'] },
        { name: 'Tous les fichiers', extensions: ['*'] }
      ]
    });

    if (!result.canceled && result.filePath) {
      try {
        fs.writeFileSync(result.filePath, content, 'utf8');
        return {
          success: true,
          filePath: result.filePath,
          fileName: path.basename(result.filePath)
        };
      } catch (error) {
        return {
          success: false,
          error: error.message
        };
      }
    }

    return {
      success: false,
      canceled: true
    };
  });

  // Handler for direct file save (used by menu save action)
  ipcMain.handle('save-to-file', async (event, { filePath, content }) => {
    try {
      fs.writeFileSync(filePath, content, 'utf8');
      return {
        success: true,
        filePath: filePath,
        fileName: path.basename(filePath)
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  });
}
