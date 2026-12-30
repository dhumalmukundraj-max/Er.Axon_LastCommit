import React, { createContext, useCallback, useContext, useState } from 'react';
import { AppSettings, loadSettings, saveSettings } from '@/lib/storage';

interface SettingsContextValue {
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      if (patch.overlayOpacity !== undefined && window.erAxon?.overlay) {
        void window.erAxon.overlay.setOpacity(patch.overlayOpacity);
      }
      if (patch.overlayAlwaysOnTop !== undefined && window.erAxon?.overlay) {
        void window.erAxon.overlay.setAlwaysOnTop(patch.overlayAlwaysOnTop);
      }
      return next;
    });
  }, []);

  return (
    <SettingsContext.Provider value={{ settings, updateSettings }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used within SettingsProvider');
  return ctx;
}
