import React, { useEffect, useState } from 'react';
import { AuthProvider } from '@/contexts/AuthContext';
import { SettingsProvider, useSettings } from '@/contexts/SettingsContext';
import { ToastProvider, useToast } from '@/contexts/ToastContext';
import { api } from '@/lib/api';
import { loadMentorHistory } from '@/lib/storage';
import type { AppView, BackendHealth, LocalMentorSession } from '@/types';
import { TitleBar } from '@/components/layout/TitleBar';
import { Sidebar } from '@/components/layout/Sidebar';
import { DashboardOverview } from '@/components/dashboard/DashboardOverview';
import { ErrorMentorView } from '@/components/mentor/ErrorMentorView';
import { AIChatView } from '@/components/chat/AIChatView';
import { TeamCollabView } from '@/components/team/TeamCollabView';
import { SettingsView } from '@/components/settings/SettingsView';
import { AboutView } from '@/components/settings/AboutView';
import { AuthModal } from '@/components/auth/AuthModal';
import { OnboardingModal } from '@/components/common/OnboardingModal';
import { OverlayApp } from '@/components/overlay/OverlayApp';

function DashboardShell() {
  const { settings, updateSettings } = useSettings();
  const toast = useToast();

  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(!settings.onboardingCompleted);

  const [health, setHealth] = useState<BackendHealth | null>(null);
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);

  const [mentorHistory, setMentorHistory] = useState<LocalMentorSession[]>(() =>
    loadMentorHistory()
  );
  const [activeMentorSession, setActiveMentorSession] = useState<LocalMentorSession | null>(null);

  useEffect(() => {
    const checkHealth = async () => {
      try {
        const res = await api.health();
        setHealth(res);
        setBackendOnline(true);
      } catch {
        setHealth(null);
        setBackendOnline(false);
      }
    };
    void checkHealth();
    const timer = setInterval(checkHealth, 30_000);
    return () => clearInterval(timer);
  }, []);

  const handleToggleOverlay = async () => {
    if (!window.erAxon?.overlay) {
      toast.info(
        'Desktop Overlay',
        'Run the Electron desktop app to launch the floating transparent Windows overlay.'
      );
      return;
    }
    const visible = await window.erAxon.overlay.toggle();
    if (visible) {
      toast.success('Overlay active', 'Use Ctrl+Shift+A anytime to toggle it.');
    }
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden cyber-grid-bg text-white">
      <TitleBar onToggleOverlay={() => void handleToggleOverlay()} />

      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          activeView={activeView}
          onNavigate={setActiveView}
          onOpenAuth={() => setShowAuthModal(true)}
          backendOnline={backendOnline}
        />

        <main className="flex-1 overflow-hidden">
          {activeView === 'dashboard' && (
            <DashboardOverview
              health={health}
              history={mentorHistory}
              onNavigate={setActiveView}
              onToggleOverlay={() => void handleToggleOverlay()}
              onOpenAuth={() => setShowAuthModal(true)}
              onSelectSession={(s) => setActiveMentorSession(s)}
            />
          )}

          {activeView === 'mentor' && (
            <ErrorMentorView
              history={mentorHistory}
              onHistoryChange={setMentorHistory}
              activeSession={activeMentorSession}
              onActiveSessionChange={setActiveMentorSession}
            />
          )}

          {activeView === 'chat' && (
            <AIChatView onOpenAuth={() => setShowAuthModal(true)} />
          )}

          {activeView === 'team' && (
            <TeamCollabView onOpenAuth={() => setShowAuthModal(true)} />
          )}

          {activeView === 'settings' && (
            <SettingsView
              onClearLocalHistory={() => {
                setMentorHistory([]);
                setActiveMentorSession(null);
              }}
              onShowOnboarding={() => setShowOnboarding(true)}
            />
          )}

          {activeView === 'about' && <AboutView health={health} />}
        </main>
      </div>

      {showAuthModal && <AuthModal onClose={() => setShowAuthModal(false)} />}

      {showOnboarding && (
        <OnboardingModal
          onComplete={() => {
            setShowOnboarding(false);
            updateSettings({ onboardingCompleted: true });
          }}
        />
      )}
    </div>
  );
}

export default function App() {
  const [isOverlayRoute, setIsOverlayRoute] = useState(
    () => window.location.hash.startsWith('#/overlay')
  );

  useEffect(() => {
    const onHashChange = () => {
      setIsOverlayRoute(window.location.hash.startsWith('#/overlay'));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  return (
    <ToastProvider>
      <SettingsProvider>
        <AuthProvider>{isOverlayRoute ? <OverlayApp /> : <DashboardShell />}</AuthProvider>
      </SettingsProvider>
    </ToastProvider>
  );
}
