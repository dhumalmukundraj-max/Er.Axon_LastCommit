import React from 'react';
import { Award, Cpu, Database, Layers, ShieldCheck, Sparkles } from 'lucide-react';
import type { BackendHealth } from '@/types';

export function AboutView({ health }: { health: BackendHealth | null }) {
  const electronVersions = window.erAxon?.versions;

  return (
    <div className="h-full overflow-y-auto p-6 lg:p-8 max-w-4xl space-y-6 animate-fade-in">
      <div className="glass-panel rounded-2xl p-7 border border-cyan-500/25 shadow-axon-glow">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 via-sky-500 to-blue-600 text-2xl font-black text-slate-950 shadow-axon-glow">
            EA
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">
              Er.<span className="text-cyan-400">AXON</span>
            </h1>
            <p className="text-xs text-slate-300 mt-0.5">
              AI-Powered Transparent Windows Error Assistant • Version 1.0.0
            </p>
            <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 text-[10px] font-medium text-cyan-300">
              <Award className="h-3 w-3" />
              Built for Goa Buildathon 2027
            </span>
          </div>
        </div>

        <p className="mt-5 text-sm text-slate-300 leading-relaxed">
          Er.AXON makes Windows troubleshooting calm, visual, and accessible for everyone. By combining
          Electron's transparent always-on-top overlay, client-side OCR via Tesseract.js, a secure Node.js
          backend powered by Google Gemini AI, and Supabase Auth/Realtime collaboration, Er.AXON turns
          cryptic Windows errors into clear, actionable guidance.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <InfoCard icon={Cpu} title="Runtime & Architecture">
          <ul className="space-y-1.5 text-xs text-slate-300">
            <li>App Version: <span className="font-mono text-cyan-300">1.0.0</span></li>
            <li>Environment: <span className="font-mono text-cyan-300">{electronVersions ? 'Electron Desktop' : 'Web Renderer'}</span></li>
            {electronVersions && (
              <>
                <li>Electron: <span className="font-mono text-slate-200">{electronVersions.electron}</span></li>
                <li>Chromium: <span className="font-mono text-slate-200">{electronVersions.chrome}</span></li>
                <li>Node.js: <span className="font-mono text-slate-200">{electronVersions.node}</span></li>
              </>
            )}
          </ul>
        </InfoCard>

        <InfoCard icon={Sparkles} title="AI & Backend Engine">
          <ul className="space-y-1.5 text-xs text-slate-300">
            <li>Shared Service: <span className="text-cyan-300">Google Gemini API</span></li>
            <li>Active Model: <span className="font-mono text-slate-200">{health?.ai?.model || 'gemini-2.5-flash'}</span></li>
            <li>API Status: <span className={health ? 'text-emerald-300' : 'text-amber-300'}>{health ? 'Connected' : 'Offline'}</span></li>
            <li>Key Handling: <span className="text-slate-200">Backend-only (never exposed in UI)</span></li>
          </ul>
        </InfoCard>

        <InfoCard icon={Database} title="Data & Collaboration">
          <ul className="space-y-1.5 text-xs text-slate-300">
            <li>Database: Supabase PostgreSQL with RLS</li>
            <li>Auth: Supabase Auth (Error Mentor stays public)</li>
            <li>Realtime: Supabase Realtime Postgres Changes</li>
            <li>Local Persistence: Browser localStorage for Mentor history</li>
          </ul>
        </InfoCard>

        <InfoCard icon={ShieldCheck} title="Security & Update Strategy">
          <ul className="space-y-1.5 text-xs text-slate-300">
            <li>No silent command execution or registry edits</li>
            <li>Strict contextIsolation & sandboxed Electron windows</li>
            <li>Validated file uploads & per-route rate limiting</li>
            <li>Packaging: NSIS & Portable Windows x64 builds via electron-builder</li>
          </ul>
        </InfoCard>
      </div>

      <div className="glass-card rounded-2xl p-4 flex items-center gap-3 text-xs text-slate-400">
        <Layers className="h-4 w-4 text-cyan-400 shrink-0" />
        <span>
          Update Strategy: Configured for generic release hosting in <code className="font-mono text-slate-300">electron-builder.yml</code>. New signed Windows installers can be published to your release endpoint without breaking local user history.
        </span>
      </div>
    </div>
  );
}

function InfoCard({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="glass-card rounded-2xl p-5">
      <div className="flex items-center gap-2 mb-3">
        <Icon className="h-4 w-4 text-cyan-400" />
        <h2 className="text-sm font-semibold text-white">{title}</h2>
      </div>
      {children}
    </div>
  );
}
