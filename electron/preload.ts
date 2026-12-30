import { contextBridge, ipcRenderer } from 'electron';

export interface ElectronAPI {
  isElectron: true;
  platform: string;
  versions: {
    electron: string;
    chrome: string;
    node: string;
    app: string;
  };
  window: {
    minimize: () => Promise<void>;
    maximizeToggle: () => Promise<boolean>;
    close: () => Promise<void>;
    focusDashboard: () => Promise<void>;
  };
  overlay: {
    toggle: () => Promise<boolean>;
    show: () => Promise<void>;
    hide: () => Promise<void>;
    setOpacity: (opacity: number) => Promise<number>;
    setAlwaysOnTop: (flag: boolean) => Promise<boolean>;
    setExpanded: (expanded: boolean) => Promise<boolean>;
    getState: () => Promise<{
      visible: boolean;
      opacity: number;
      alwaysOnTop: boolean;
      expanded: boolean;
    }>;
  };
  capture: {
    listSources: () => Promise<
      Array<{
        id: string;
        name: string;
        type: 'screen' | 'window';
        thumbnailDataUrl: string;
        appIconDataUrl: string | null;
      }>
    >;
    captureSource: (sourceId?: string) => Promise<{
      dataUrl: string;
      mimeType: string;
      width: number;
      height: number;
      sourceName: string;
    }>;
  };
  onQuickCapture: (callback: (payload: { dataUrl: string; sourceName: string }) => void) => () => void;
  openExternal: (url: string) => Promise<boolean>;
  showNotification: (title: string, body: string) => Promise<void>;
}

const api: ElectronAPI = {
  isElectron: true,
  platform: process.platform,
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
    app: '1.0.0',
  },
  window: {
    minimize: () => ipcRenderer.invoke('window:minimize'),
    maximizeToggle: () => ipcRenderer.invoke('window:maximize-toggle'),
    close: () => ipcRenderer.invoke('window:close'),
    focusDashboard: () => ipcRenderer.invoke('window:focus-dashboard'),
  },
  overlay: {
    toggle: () => ipcRenderer.invoke('overlay:toggle'),
    show: () => ipcRenderer.invoke('overlay:show'),
    hide: () => ipcRenderer.invoke('overlay:hide'),
    setOpacity: (opacity: number) => ipcRenderer.invoke('overlay:set-opacity', opacity),
    setAlwaysOnTop: (flag: boolean) => ipcRenderer.invoke('overlay:set-always-on-top', flag),
    setExpanded: (expanded: boolean) => ipcRenderer.invoke('overlay:set-expanded', expanded),
    getState: () => ipcRenderer.invoke('overlay:get-state'),
  },
  capture: {
    listSources: () => ipcRenderer.invoke('capture:list-sources'),
    captureSource: (sourceId?: string) => ipcRenderer.invoke('capture:capture-source', sourceId),
  },
  onQuickCapture: (callback) => {
    const handler = (_event: Electron.IpcRendererEvent, payload: { dataUrl: string; sourceName: string }) => {
      callback(payload);
    };
    ipcRenderer.on('shortcut:quick-capture', handler);
    return () => ipcRenderer.removeListener('shortcut:quick-capture', handler);
  },
  openExternal: (url: string) => ipcRenderer.invoke('shell:open-external', url),
  showNotification: (title: string, body: string) => ipcRenderer.invoke('app:notify', title, body),
};

contextBridge.exposeInMainWorld('erAxon', api);
