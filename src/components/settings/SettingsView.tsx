import React, { useState } from 'react';
import {
  Keyboard,
  Layers,
  Loader2,
  Save,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useSettings } from '@/contexts/SettingsContext';
import { useToast } from '@/contexts/ToastContext';
import { clearMentorHistory } from '@/lib/storage';

export function SettingsView({
  onClearLocalHistory,
  onShowOnboarding,
}: {
  onClearLocalHistory: () => void;
  onShowOnboarding: () => void;
}) {
  const { user, profile, updateProfile } = useAuth();
  const { settings, updateSettings } = useSettings();
  const toast = useToast();

  const [displayName, setDisplayName] = useState(profile?.display_name || '');
  const [roleTitle, setRoleTitle] = useState(profile?.role_title || 'Developer');
  const [bio, setBio] = useState(profile?.bio || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    try {
      await updateProfile({
        display_name: displayName.trim(),
        role_title: roleTitle.trim(),
        bio: bio.trim(),
      });
      toast.success('Profile updated');
    } catch (err) {
      toast.error('Failed to update profile', err instanceof Error ? err.message : undefined);
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto p-6 lg:p-8 max-w-4xl space-y-6 animate-fade-in">
      <div>
        <h1 className="text-xl font-bold text-white">Settings</h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Customize your transparent overlay, keyboard shortcuts, local data, and profile.
        </p>
      </div>

      {/* Overlay Controls */}
      <section className="glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-cyan-400" />
          <h2 className="text-sm font-semibold text-white">Transparent Floating Overlay</h2>
        </div>

        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-300">Overlay Transparency / Opacity</span>
              <span className="font-mono text-cyan-300">
                {Math.round(settings.overlayOpacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.4}
              max={1}
              step={0.02}
              value={settings.overlayOpacity}
              onChange={(e) => updateSettings({ overlayOpacity: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>

          <label className="flex items-center justify-between cursor-pointer rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
            <div>
              <p className="text-xs font-medium text-white">Always on Top</p>
              <p className="text-[11px] text-slate-400">
                Keep the floating Error Mentor overlay above other Windows apps.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.overlayAlwaysOnTop}
              onChange={(e) => updateSettings({ overlayAlwaysOnTop: e.target.checked })}
              className="h-4 w-4 accent-cyan-400"
            />
          </label>
        </div>
      </section>

      {/* Profile Settings (if logged in) */}
      {user && (
        <section className="glass-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-semibold text-white">Account Profile</h2>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Display Name</label>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#05080f] px-3 py-2 text-xs text-white focus:border-cyan-500/50 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Role / Title</label>
                <input
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#05080f] px-3 py-2 text-xs text-white focus:border-cyan-500/50 focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Bio</label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#05080f] px-3 py-2 text-xs text-white focus:border-cyan-500/50 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/35 px-4 py-2 text-xs font-medium text-cyan-200 hover:bg-cyan-500/30"
            >
              {savingProfile ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save Profile
            </button>
          </form>
        </section>
      )}

      {/* Shortcuts & Data */}
      <section className="glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Keyboard className="h-4 w-4 text-cyan-400" />
          <h2 className="text-sm font-semibold text-white">Keyboard Shortcuts & Maintenance</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 flex items-center justify-between">
            <span className="text-slate-300">Toggle Overlay</span>
            <kbd className="rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] text-cyan-200">
              Ctrl+Shift+A
            </kbd>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 flex items-center justify-between">
            <span className="text-slate-300">Quick Screen Capture</span>
            <kbd className="rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] text-cyan-200">
              Ctrl+Shift+S
            </kbd>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-white/10">
          <button
            onClick={() => {
              clearMentorHistory();
              onClearLocalHistory();
              toast.info('Local Error Mentor history cleared');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/20"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Local Mentor History
          </button>

          <button
            onClick={onShowOnboarding}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/10"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
            Replay Onboarding Tour
          </button>
        </div>
      </section>
    </div>
  );
}
