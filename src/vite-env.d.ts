/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface Window {
  erAxon?: {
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
  };
}
