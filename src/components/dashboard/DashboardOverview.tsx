import React from 'react';
import {
  ArrowRight,
  Camera,
  Clock,
  Keyboard,
  Layers,
  MessageSquareCode,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import type { AppView, BackendHealth, LocalMentorSession } from '@/types';
import { useAuth } from '@/contexts/AuthContext';

interface DashboardOverviewProps {
  health: BackendHealth | null;
  history: LocalMentorSession[];
  onNavigate: (view: AppView) => void;
  onToggleOverlay: () => void;
  onOpenAuth: () => void;
  onSelectSession: (session: LocalMentorSession) => void;
}

export function DashboardOverview({
  health,
  history,
  onNavigate,
  onToggleOverlay,
  onOpenAuth,
  onSelectSession,
}: DashboardOverviewProps) {
  const { user, profile } = useAuth();

  return (
    <div className="h-full overflow-y-auto p-6 lg:p-8 space-y-7 animate-fade-in">
      {/* Hero Banner */}
      <section className="glass-panel relative overflow-hidden rounded-2xl p-6 lg:p-8 border border-cyan-500/20 shadow-axon-glow">
        <div className="pointer-events-none absolute -right-16 -top-16 h-60 w-60 rounded-full bg-cyan-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 left-20 h-48 w-48 rounded-full bg-blue-600/15 blur-3xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3 py-1 text-[11px] font-medium text-cyan-300">
              <Sparkles className="h-3 w-3" />
              Powered by Google Gemini AI
            </span>
            <h1 className="mt-3 text-2xl lg:text-3xl font-bold tracking-tight text-white">
              Welcome back{user ? `, ${profile?.display_name || user.email?.split('@')[0]}` : ' to Er.AXON'}
            </h1>
            <p className="mt-2 text-sm text-slate-300 leading-relaxed">
              Capture Windows error screenshots, extract text with OCR, and receive safe,
              plain-language troubleshooting guidance — instantly and without login in Error Mentor.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                onClick={() => onNavigate('mentor')}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-axon-glow hover:from-cyan-400 hover:to-blue-500 transition-all"
              >
                <Camera className="h-4 w-4" />
                Open Error Mentor
              </button>
              <button
                onClick={onToggleOverlay}
                className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2.5 text-sm font-medium text-cyan-200 hover:bg-cyan-500/20 hover:text-white transition-all"
              >
                <Layers className="h-4 w-4" />
                Launch Floating Overlay
              </button>
            </div>
          </div>

          {/* System Status Card */}
          <div className="glass-card rounded-xl p-4 min-w-[240px] space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Service Status
            </p>
            <StatusRow
              label="Backend REST API"
              ok={Boolean(health)}
              detail={health ? 'Online' : 'Offline'}
            />
            <StatusRow
              label="Gemini AI Service"
              ok={Boolean(health?.ai?.configured)}
              detail={health?.ai?.configured ? health.ai.model : 'Key needed'}
            />
            <StatusRow
              label="Supabase Auth & DB"
              ok={Boolean(health?.supabase?.configured)}
              detail={health?.supabase?.configured ? 'Connected' : 'Config needed'}
            />
            <StatusRow label="Local Diagnoses" ok={true} detail={`${history.length} saved`} />
          </div>
        </div>
      </section>

      {/* Primary Modules */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <ModuleCard
          icon={ShieldAlert}
          title="Error Mentor"
          badge="No Login"
          badgeColor="emerald"
          description="Screenshot capture, upload, OCR text extraction, structured AI diagnosis, safe commands, and local history."
          cta="Diagnose an Error"
          onClick={() => onNavigate('mentor')}
        />
        <ModuleCard
          icon={MessageSquareCode}
          title="AI Chat"
          badge={user ? 'Unlocked' : 'Auth Required'}
          badgeColor={user ? 'cyan' : 'slate'}
          description="Multi-conversation Gemini assistant for coding, debugging, markdown explanations, syntax highlighting, and file attachments."
          cta={user ? 'Open AI Chat' : 'Sign In to Unlock'}
          onClick={() => (user ? onNavigate('chat') : onOpenAuth())}
        />
        <ModuleCard
          icon={Users}
          title="Team Collaboration"
          badge={user ? 'Unlocked' : 'Auth Required'}
          badgeColor={user ? 'blue' : 'slate'}
          description="Create or join teams via invite codes, share code snippets and files, and collaborate with Supabase Realtime messaging."
          cta={user ? 'Open Teams' : 'Sign In to Unlock'}
          onClick={() => (user ? onNavigate('team') : onOpenAuth())}
        />
      </section>

      {/* Bottom Split: Recent Diagnoses + Keyboard Shortcuts */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-cyan-400" />
              <h2 className="text-sm font-semibold text-white">Recent Local Error Diagnoses</h2>
            </div>
            <button
              onClick={() => onNavigate('mentor')}
              className="text-xs text-cyan-400 hover:text-cyan-300 inline-flex items-center gap-1"
            >
              View all <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          {history.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.02] p-8 text-center">
              <ShieldCheck className="mx-auto h-8 w-8 text-slate-600 mb-2" />
              <p className="text-sm text-slate-400">No troubleshooting sessions yet.</p>
              <p className="text-xs text-slate-500 mt-1">
                Capture or paste your first Windows error in Error Mentor.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {history.slice(0, 4).map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectSession(item);
                    onNavigate('mentor');
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-left hover:border-cyan-500/30 hover:bg-cyan-500/[0.06] transition-all"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-100">{item.title}</p>
                    <p className="truncate text-xs text-slate-400 mt-0.5">
                      {item.analysis.errorCategory} • Severity:{' '}
                      <span className="capitalize">{item.analysis.severityLevel}</span>
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] text-slate-500">
                    {new Date(item.updatedAt).toLocaleDateString()}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <Keyboard className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-semibold text-white">Quick Shortcuts</h2>
          </div>

          <div className="space-y-3 text-xs">
            <ShortcutItem keys="Ctrl + Shift + A" label="Toggle transparent overlay" />
            <ShortcutItem keys="Ctrl + Shift + S" label="Quick screenshot error capture" />
            <ShortcutItem keys="Ctrl + Enter" label="Submit error or chat message" />
          </div>

          <div className="mt-5 rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-3 text-xs text-slate-300 leading-relaxed">
            <strong className="text-cyan-300 block mb-0.5">Safety Promise</strong>
            Er.AXON never silently executes Windows commands or modifies system settings without your explicit action.
          </div>
        </div>
      </section>
    </div>
  );
}

function StatusRow({ label, ok, detail }: { label: string; ok: boolean; detail: string }) {
  return (
    <div className="flex items-center justify-between gap-2 text-xs">
      <span className="text-slate-400">{label}</span>
      <span className={`inline-flex items-center gap-1.5 font-medium ${ok ? 'text-emerald-300' : 'text-amber-300'}`}>
        <span className={`h-1.5 w-1.5 rounded-full ${ok ? 'bg-emerald-400' : 'bg-amber-400'}`} />
        <span className="truncate max-w-[115px]">{detail}</span>
      </span>
    </div>
  );
}

function ModuleCard({
  icon: Icon,
  title,
  badge,
  badgeColor,
  description,
  cta,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  badge: string;
  badgeColor: 'emerald' | 'cyan' | 'blue' | 'slate';
  description: string;
  cta: string;
  onClick: () => void;
}) {
  const badgeStyles = {
    emerald: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    cyan: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300',
    blue: 'border-blue-500/30 bg-blue-500/10 text-blue-300',
    slate: 'border-slate-500/30 bg-slate-500/10 text-slate-300',
  }[badgeColor];

  return (
    <div className="glass-card group flex flex-col rounded-2xl p-5 hover:border-cyan-500/30 transition-all">
      <div className="flex items-start justify-between gap-2">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500/15 to-blue-600/20 border border-cyan-500/25">
          <Icon className="h-5 w-5 text-cyan-300" />
        </div>
        <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${badgeStyles}`}>
          {badge}
        </span>
      </div>
      <h3 className="mt-4 text-base font-semibold text-white">{title}</h3>
      <p className="mt-1.5 flex-1 text-xs text-slate-400 leading-relaxed">{description}</p>
      <button
        onClick={onClick}
        className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 group-hover:text-cyan-200"
      >
        {cta}
        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </button>
    </div>
  );
}

function ShortcutItem({ keys, label }: { keys: string; label: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-slate-400">{label}</span>
      <kbd className="rounded-md border border-white/15 bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] text-cyan-200">
        {keys}
      </kbd>
    </div>
  );
}
