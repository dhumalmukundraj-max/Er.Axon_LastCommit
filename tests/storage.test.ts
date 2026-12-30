import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearMentorHistory,
  deleteMentorSession,
  loadMentorHistory,
  loadSettings,
  saveSettings,
  upsertMentorSession,
} from '../src/lib/storage';
import type { LocalMentorSession } from '../src/types';

const memoryStorage = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (key: string) => memoryStorage.get(key) ?? null,
    setItem: (key: string, value: string) => {
      memoryStorage.set(key, value);
    },
    removeItem: (key: string) => {
      memoryStorage.delete(key);
    },
    clear: () => {
      memoryStorage.clear();
    },
  },
  configurable: true,
});

const sampleSession: LocalMentorSession = {
  id: 's1',
  title: 'DLL Not Found',
  inputText: 'VCRUNTIME140.dll missing',
  analysis: {
    errorTitle: 'DLL Not Found',
    errorCategory: 'DLL',
    errorExplanation: 'Missing runtime library',
    possibleCauses: ['Missing VC++ package'],
    severityLevel: 'medium',
    confidenceLevel: 'high',
    confidenceNotes: 'Exact match',
    recommendedSolutions: ['Install VC++'],
    stepByStepInstructions: ['Download and install'],
    commands: [],
    preventionTips: ['Keep Windows updated'],
    insufficientEvidence: false,
  },
  followUps: [],
  createdAt: '2026-12-30T00:00:00.000Z',
  updatedAt: '2026-12-30T00:00:00.000Z',
};

describe('Local Storage Persistence', () => {
  beforeEach(() => {
    memoryStorage.clear();
  });

  it('saves, updates, deletes, and clears Error Mentor history', () => {
    expect(loadMentorHistory()).toEqual([]);

    upsertMentorSession(sampleSession);
    expect(loadMentorHistory()).toHaveLength(1);
    expect(loadMentorHistory()[0].title).toBe('DLL Not Found');

    upsertMentorSession({ ...sampleSession, title: 'Updated DLL Title' });
    expect(loadMentorHistory()).toHaveLength(1);
    expect(loadMentorHistory()[0].title).toBe('Updated DLL Title');

    deleteMentorSession('s1');
    expect(loadMentorHistory()).toEqual([]);

    upsertMentorSession(sampleSession);
    clearMentorHistory();
    expect(loadMentorHistory()).toEqual([]);
  });

  it('persists app settings with defaults', () => {
    const defaults = loadSettings();
    expect(defaults.overlayOpacity).toBe(0.94);
    expect(defaults.overlayAlwaysOnTop).toBe(true);

    saveSettings({ ...defaults, overlayOpacity: 0.75, onboardingCompleted: true });
    const updated = loadSettings();
    expect(updated.overlayOpacity).toBe(0.75);
    expect(updated.onboardingCompleted).toBe(true);
  });
});
