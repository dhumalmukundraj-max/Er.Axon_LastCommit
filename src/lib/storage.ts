import type { LocalMentorSession } from '@/types';

const MENTOR_HISTORY_KEY = 'er_axon_mentor_history_v1';
const SETTINGS_KEY = 'er_axon_settings_v1';
const MAX_LOCAL_SESSIONS = 40;

export interface AppSettings {
  overlayOpacity: number;
  overlayAlwaysOnTop: boolean;
  accentTheme: 'cyan' | 'blue' | 'emerald';
  onboardingCompleted: boolean;
  compactMode: boolean;
}

export const defaultSettings: AppSettings = {
  overlayOpacity: 0.94,
  overlayAlwaysOnTop: true,
  accentTheme: 'cyan',
  onboardingCompleted: false,
  compactMode: false,
};

export function loadMentorHistory(): LocalMentorSession[] {
  try {
    const raw = localStorage.getItem(MENTOR_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveMentorHistory(sessions: LocalMentorSession[]): void {
  try {
    // Strip oversized screenshot previews if localStorage nears quota
    const trimmed = sessions.slice(0, MAX_LOCAL_SESSIONS).map((s, idx) => ({
      ...s,
      screenshotPreview: idx < 10 ? s.screenshotPreview : undefined,
    }));
    localStorage.setItem(MENTOR_HISTORY_KEY, JSON.stringify(trimmed));
  } catch {
    try {
      const noImages = sessions
        .slice(0, MAX_LOCAL_SESSIONS)
        .map((s) => ({ ...s, screenshotPreview: undefined }));
      localStorage.setItem(MENTOR_HISTORY_KEY, JSON.stringify(noImages));
    } catch {
      // Ignore storage quota failure gracefully
    }
  }
}

export function upsertMentorSession(session: LocalMentorSession): LocalMentorSession[] {
  const existing = loadMentorHistory();
  const filtered = existing.filter((s) => s.id !== session.id);
  const next = [session, ...filtered].slice(0, MAX_LOCAL_SESSIONS);
  saveMentorHistory(next);
  return next;
}

export function deleteMentorSession(id: string): LocalMentorSession[] {
  const next = loadMentorHistory().filter((s) => s.id !== id);
  saveMentorHistory(next);
  return next;
}

export function clearMentorHistory(): void {
  localStorage.removeItem(MENTOR_HISTORY_KEY);
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...defaultSettings };
    return { ...defaultSettings, ...JSON.parse(raw) };
  } catch {
    return { ...defaultSettings };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage failure
  }
}
