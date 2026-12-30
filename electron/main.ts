import {
  app,
  BrowserWindow,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  Notification,
  shell,
  Tray,
} from 'electron';
import path from 'path';
import { ChildProcess, fork } from 'child_process';
import { captureSourceById, listCaptureSources } from './capture';
import {
  createOverlayWindow,
  getOverlayState,
  getOverlayWindow,
  setOverlayAlwaysOnTop,
  setOverlayExpanded,
  setOverlayOpacity,
  toggleOverlayWindow,
} from './overlay';

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
const DEV_URL = process.env.VITE_DEV_SERVER_URL || 'http://127.0.0.1:5173';
const PRELOAD_PATH = path.join(__dirname, 'preload.js');

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let serverProcess: ChildProcess | null = null;
let isQuitting = false;

const overlayOpts = {
  isDev,
  devUrl: DEV_URL,
  preloadPath: PRELOAD_PATH,
};

function startEmbeddedBackendIfPackaged() {
  if (isDev) return;
  const serverEntry = path.join(__dirname, '../dist-server/index.js');
  try {
    serverProcess = fork(serverEntry, [], {
      env: { ...process.env, NODE_ENV: 'production' },
      stdio: 'pipe',
    });
    serverProcess.on('error', (err) => {
      console.error('[Er.AXON] Embedded server error:', err.message);
    });
  } catch (err) {
    console.error('[Er.AXON] Could not start embedded backend:', err);
  }
}

function stopEmbeddedBackend() {
  if (serverProcess && !serverProcess.killed) {
    serverProcess.kill('SIGTERM');
    serverProcess = null;
  }
}

function createMainWindow(): BrowserWindow {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.show();
    mainWindow.focus();
    return mainWindow;
  }

  mainWindow = new BrowserWindow({
    width: 1320,
    height: 840,
    minWidth: 980,
    minHeight: 640,
    frame: false,
    backgroundColor: '#06080d',
    title: 'Er.AXON – AI-Powered Windows Error Assistant',
    show: false,
    webPreferences: {
      preload: PRELOAD_PATH,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const targetUrl = isDev
    ? DEV_URL
    : `file://${path.join(__dirname, '../dist/index.html')}`;

  mainWindow.loadURL(targetUrl);

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting && tray) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  return mainWindow;
}

function createTray() {
  // Simple crisp cyan-accent tray icon generated via SVG data URL (no external file dependency)
  const svgIcon = `
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
      <rect width="32" height="32" rx="8" fill="#06080d"/>
      <rect x="2" y="2" width="28" height="28" rx="6" fill="none" stroke="#22d3ee" stroke-width="2"/>
      <path d="M16 7L24 22H8L16 7Z" fill="none" stroke="#22d3ee" stroke-width="2.2" stroke-linejoin="round"/>
      <circle cx="16" cy="18" r="2" fill="#3b82f6"/>
    </svg>`;
  const icon = nativeImage.createFromDataURL(
    `data:image/svg+xml;base64,${Buffer.from(svgIcon).toString('base64')}`
  );

  tray = new Tray(icon.resize({ width: 16, height: 16 }));
  tray.setToolTip('Er.AXON – Windows Error Assistant');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Open Er.AXON Dashboard',
      click: () => createMainWindow(),
    },
    {
      label: 'Toggle Floating Overlay (Ctrl+Shift+A)',
      click: () => toggleOverlayWindow(overlayOpts),
    },
    {
      label: 'Quick Error Capture (Ctrl+Shift+S)',
      click: () => triggerQuickCapture(),
    },
    { type: 'separator' },
    {
      label: 'Quit Er.AXON',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
  tray.on('double-click', () => createMainWindow());
}

async function triggerQuickCapture() {
  const overlay = getOverlayWindow();
  const main = mainWindow && !mainWindow.isDestroyed() ? mainWindow : null;

  const wasOverlayVisible = Boolean(overlay && overlay.isVisible());
  const wasMainVisible = Boolean(main && main.isVisible());

  if (wasOverlayVisible) overlay?.hide();
  if (wasMainVisible) main?.hide();

  // Wait briefly so windows disappear before screenshot
  await new Promise((resolve) => setTimeout(resolve, 180));

  try {
    const capture = await captureSourceById();
    if (wasMainVisible) {
      main?.show();
      main?.webContents.send('shortcut:quick-capture', {
        dataUrl: capture.dataUrl,
        sourceName: capture.sourceName,
      });
    }
    const targetOverlay = overlay || createOverlayWindow(overlayOpts);
    targetOverlay.show();
    targetOverlay.webContents.send('shortcut:quick-capture', {
      dataUrl: capture.dataUrl,
      sourceName: capture.sourceName,
    });
  } catch (err) {
    console.error('[Er.AXON] Quick capture failed:', err);
    if (wasMainVisible) main?.show();
    if (wasOverlayVisible) overlay?.show();
  }
}

function registerIpcHandlers() {
  ipcMain.handle('window:minimize', (event) => {
    BrowserWindow.fromWebContents(event.sender)?.minimize();
  });

  ipcMain.handle('window:maximize-toggle', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) return false;
    if (win.isMaximized()) {
      win.unmaximize();
      return false;
    }
    win.maximize();
    return true;
  });

  ipcMain.handle('window:close', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) return;
    if (win === getOverlayWindow() && mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible()) {
      win.hide();
    } else if (win === getOverlayWindow()) {
      isQuitting = true;
      app.quit();
    } else {
      win.close();
    }
  });

  ipcMain.handle('window:focus-dashboard', () => {
    createMainWindow();
  });

  ipcMain.handle('overlay:toggle', () => toggleOverlayWindow(overlayOpts));
  ipcMain.handle('overlay:show', () => {
    const win = createOverlayWindow(overlayOpts);
    win.show();
    win.focus();
  });
  ipcMain.handle('overlay:hide', () => getOverlayWindow()?.hide());
  ipcMain.handle('overlay:set-opacity', (_event, opacity: number) => setOverlayOpacity(opacity));
  ipcMain.handle('overlay:set-always-on-top', (_event, flag: boolean) => setOverlayAlwaysOnTop(flag));
  ipcMain.handle('overlay:set-expanded', (_event, expanded: boolean) => setOverlayExpanded(expanded));
  ipcMain.handle('overlay:get-state', () => getOverlayState());

  ipcMain.handle('capture:list-sources', async () => {
    return await listCaptureSources();
  });

  ipcMain.handle('capture:capture-source', async (_event, sourceId?: string) => {
    const overlay = getOverlayWindow();
    const wasVisible = Boolean(overlay && overlay.isVisible());
    if (wasVisible) {
      overlay?.hide();
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    try {
      return await captureSourceById(sourceId);
    } finally {
      if (wasVisible) overlay?.show();
    }
  });

  ipcMain.handle('shell:open-external', async (_event, url: string) => {
    if (typeof url === 'string' && (url.startsWith('https://') || url.startsWith('http://'))) {
      await shell.openExternal(url);
      return true;
    }
    return false;
  });

  ipcMain.handle('app:notify', (_event, title: string, body: string) => {
    if (Notification.isSupported()) {
      new Notification({ title, body }).show();
    }
  });
}

function registerShortcuts() {
  globalShortcut.register('CommandOrControl+Shift+A', () => {
    toggleOverlayWindow(overlayOpts);
  });
  globalShortcut.register('CommandOrControl+Shift+S', () => {
    void triggerQuickCapture();
  });
}

// Single-instance lock
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    createMainWindow();
  });

  app.whenReady().then(() => {
    startEmbeddedBackendIfPackaged();
    registerIpcHandlers();
    // Launch directly into the compact transparent floating Er.AXON Error Mentor window
    createOverlayWindow(overlayOpts);
    createTray();
    registerShortcuts();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createOverlayWindow(overlayOpts);
      }
    });
  });
}

app.on('before-quit', () => {
  isQuitting = true;
  globalShortcut.unregisterAll();
  stopEmbeddedBackend();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && isQuitting) {
    app.quit();
  }
});
