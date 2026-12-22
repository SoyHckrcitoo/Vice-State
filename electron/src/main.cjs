'use strict';
// VICE STATE — app de escritorio (mismo patrón que UMBRA Drive).
// Sirve el juego en local con puerto fijo para que localStorage
// (la partida guardada) se conserve entre arranques.
const { app, BrowserWindow, Menu, shell } = require('electron');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = 47842;
let server;
let mainWindow;

app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (process.env.VICE_SOFTWARE_GL === '1') app.disableHardwareAcceleration();

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function gameDirectory() {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'game')
    : path.join(__dirname, '..', 'game');
}

function startLocalServer(root) {
  return new Promise((resolve, reject) => {
    server = http.createServer((request, response) => {
      let pathname;
      try {
        pathname = decodeURIComponent(new URL(request.url || '/', 'http://127.0.0.1').pathname);
      } catch {
        response.writeHead(400); response.end(); return;
      }
      if (pathname === '/') pathname = '/index.html';
      const rootPath = path.resolve(root);
      const candidate = path.resolve(rootPath, pathname.replace(/^[/\\]+/, ''));
      if (candidate !== rootPath && !candidate.startsWith(rootPath + path.sep)) {
        response.writeHead(403); response.end(); return;
      }
      fs.stat(candidate, (error, stats) => {
        if (error || !stats.isFile()) {
          response.writeHead(404); response.end(); return;
        }
        const types = {
          '.html': 'text/html; charset=utf-8',
          '.js': 'text/javascript; charset=utf-8',
          '.css': 'text/css; charset=utf-8',
          '.json': 'application/json; charset=utf-8',
          '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
          '.ico': 'image/x-icon', '.svg': 'image/svg+xml'
        };
        response.writeHead(200, {
          'Content-Type': types[path.extname(candidate).toLowerCase()] || 'application/octet-stream',
          'Content-Length': stats.size,
          'Cache-Control': 'no-cache'
        });
        fs.createReadStream(candidate).pipe(response);
      });
    });
    server.once('error', reject);
    server.listen(PORT, '127.0.0.1', () => resolve(`http://127.0.0.1:${PORT}/`));
  });
}

async function createWindow() {
  const root = gameDirectory();
  if (!fs.existsSync(path.join(root, 'index.html'))) {
    throw new Error('No se encuentra el juego (game/index.html)');
  }
  const url = server && server.listening ? `http://127.0.0.1:${PORT}/` : await startLocalServer(root);

  Menu.setApplicationMenu(null);
  mainWindow = new BrowserWindow({
    width: 1600,
    height: 900,
    minWidth: 960,
    minHeight: 540,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#160b24',
    title: 'VICE STATE',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url: target }) => {
    if (/^https?:\/\//i.test(target) && !target.startsWith(`http://127.0.0.1:${PORT}`)) {
      shell.openExternal(target);
    }
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, target) => {
    if (!target.startsWith(`http://127.0.0.1:${PORT}`)) {
      event.preventDefault();
      if (/^https?:\/\//i.test(target)) shell.openExternal(target);
    }
  });

  // F11 pantalla completa, Esc sale. Ctrl+WASD y demás atajos con
  // Ctrl quedan dentro del juego (agacharse), nunca fuera.
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.control || input.meta) {
      // Se deja pasar la tecla al juego pero sin acción del sistema:
      // Electron no tiene menú (Menu null), así que Ctrl+W/A/S no
      // cierra ni selecciona nada fuera de la ventana.
      if (['w','a','s','d','q','r','t','n','p'].includes(String(input.key).toLowerCase()))
        event.preventDefault();
    }
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') {
      mainWindow.setFullScreen(!mainWindow.isFullScreen());
      event.preventDefault();
    } else if (input.key === 'Escape' && mainWindow.isFullScreen()) {
      mainWindow.setFullScreen(false);
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.maximize();
    mainWindow.show();
  });
  mainWindow.on('closed', () => { mainWindow = null; });
  await mainWindow.loadURL(url);
}

app.whenReady().then(() => createWindow()).catch((error) => {
  console.error('No se pudo iniciar VICE STATE:', error);
  app.quit();
});

app.on('activate', () => {
  if (!mainWindow && server) createWindow().catch((error) => console.error(error));
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    if (server) server.close();
    app.quit();
  }
});

app.on('before-quit', () => { if (server) server.close(); });
