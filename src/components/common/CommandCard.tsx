import React, { useState } from 'react';
import { AlertTriangle, Check, Copy, ShieldAlert, ShieldCheck, Terminal } from 'lucide-react';
import type { SuggestedCommand } from '@/types';

export function CommandCard({ command }: { command: SuggestedCommand }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(command.command);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  };

  const badge = {
    safe: {
      label: 'Safe to Inspect',
      icon: ShieldCheck,
      className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    },
    caution: {
      label: 'Review Before Running',
      icon: AlertTriangle,
      className: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    },
    'admin-required': {
      label: 'Requires Administrator',
      icon: ShieldAlert,
      className: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    },
  }[command.safety];

  const BadgeIcon = badge.icon;

  return (
    <div className="rounded-xl border border-cyan-500/20 bg-[#070b12]/90 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-white/[0.03] px-3.5 py-2">
        <div className="flex items-center gap-2">
          <Terminal className="h-3.5 w-3.5 text-cyan-400" />
          <span className="font-mono text-[11px] uppercase tracking-wider text-slate-300">
            {command.shell === 'powershell' ? 'PowerShell' : 'Command Prompt (CMD)'}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${badge.className}`}
          >
            <BadgeIcon className="h-3 w-3" />
            {badge.label}
          </span>
        </div>

        <button
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-cyan-500/20 hover:border-cyan-400/40 hover:text-white transition-all"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              <span className="text-emerald-300">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      <div className="px-3.5 py-2.5 font-mono text-xs text-cyan-200 overflow-x-auto select-all">
        <code>{command.command}</code>
      </div>

      <div className="border-t border-white/5 bg-white/[0.02] px-3.5 py-2 text-xs text-slate-300 leading-relaxed">
        <span className="font-medium text-slate-200">What this does: </span>
        {command.explanation}
      </div>
    </div>
  );
}
