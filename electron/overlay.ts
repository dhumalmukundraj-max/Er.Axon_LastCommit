import { BrowserWindow, screen } from 'electron';
import path from 'path';

export interface OverlayOptions {
  isDev: boolean;
  devUrl: string;
  preloadPath: string;
}

const DEFAULT_WIDTH = 460;
const DEFAULT_HEIGHT = 590;
const COMPACT_WIDTH = 320;
const COMPACT_HEIGHT = 64;

let overlayWindow: BrowserWindow | null = null;
let currentOpacity = 0.92;
let currentAlwaysOnTop = true;
let isExpanded = true;

export function getOverlayWindow(): BrowserWindow | null {
  return overlayWindow && !overlayWindow.isDestroyed() ? overlayWindow : null;
}

export function createOverlayWindow(opts: OverlayOptions): BrowserWindow {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.show();
    overlayWindow.focus();
    return overlayWindow;
  }

  const primary = screen.getPrimaryDisplay();
  const workArea = primary.workArea;
  const startX = Math.round(workArea.x + (workArea.width - DEFAULT_WIDTH) / 2);
  const startY = Math.round(workArea.y + (workArea.height - DEFAULT_HEIGHT) / 2);

  overlayWindow = new BrowserWindow({
    width: DEFAULT_WIDTH,
    height: DEFAULT_HEIGHT,
    x: startX,
    y: startY,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    alwaysOnTop: currentAlwaysOnTop,
    skipTaskbar: false,
    resizable: true,
    minimizable: true,
    maximizable: false,
    hasShadow: false,
    thickFrame: false,
    minWidth: 340,
    minHeight: 420,
    title: 'Er.AXON AI',
    webPreferences: {
      preload: opts.preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  overlayWindow.setOpacity(currentOpacity);
  overlayWindow.setAlwaysOnTop(currentAlwaysOnTop, 'floating');

  const targetUrl = opts.isDev
    ? `${opts.devUrl}#/overlay`
    : `file://${path.join(__dirname, '../dist/index.html')}#/overlay`;

  overlayWindow.loadURL(targetUrl);

  overlayWindow.on('closed', () => {
    overlayWindow = null;
  });

  return overlayWindow;
}

export function toggleOverlayWindow(opts: OverlayOptions): boolean {
  const win = getOverlayWindow();
  if (!win) {
    createOverlayWindow(opts);
    return true;
  }
  if (win.isVisible()) {
    win.hide();
    return false;
  }
  win.show();
  win.focus();
  return true;
}

export function setOverlayOpacity(opacity: number): number {
  currentOpacity = Math.max(0.25, Math.min(1, Number(opacity) || 0.92));
  const win = getOverlayWindow();
  if (win) {
    win.setOpacity(currentOpacity);
  }
  return currentOpacity;
}

export function setOverlayAlwaysOnTop(flag: boolean): boolean {
  currentAlwaysOnTop = Boolean(flag);
  const win = getOverlayWindow();
  if (win) {
    win.setAlwaysOnTop(currentAlwaysOnTop, 'floating');
  }
  return currentAlwaysOnTop;
}

export function setOverlayExpanded(expanded: boolean): boolean {
  isExpanded = Boolean(expanded);
  const win = getOverlayWindow();
  if (!win) return isExpanded;

  const [x, y] = win.getPosition();
  if (isExpanded) {
    win.setMinimumSize(340, 420);
    win.setSize(DEFAULT_WIDTH, DEFAULT_HEIGHT, true);
  } else {
    win.setMinimumSize(280, 56);
    win.setSize(COMPACT_WIDTH, COMPACT_HEIGHT, true);
  }
  win.setPosition(x, y);
  return isExpanded;
}

export function getOverlayState() {
  const win = getOverlayWindow();
  return {
    visible: Boolean(win && win.isVisible()),
    opacity: currentOpacity,
    alwaysOnTop: currentAlwaysOnTop,
    expanded: isExpanded,
  };
}
