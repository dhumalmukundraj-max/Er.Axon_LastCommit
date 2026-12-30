import React, { useState } from 'react';
import {
  Camera,
  ChevronRight,
  Layers,
  MessageSquareCode,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';

const STEPS = [
  {
    icon: Sparkles,
    title: 'Welcome to Er.AXON',
    description:
      'Your intelligent, transparent Windows Error Assistant powered by Google Gemini AI. Understand any Windows error clearly and safely.',
    badge: 'Goa Buildathon 2027 Edition',
  },
  {
    icon: Camera,
    title: 'Instant Error Mentor (No Login)',
    description:
      'Capture any screen or upload a screenshot, extract text via built-in OCR, or paste error logs. Get plain-language causes, steps, and safe commands immediately.',
    badge: 'Always Accessible',
  },
  {
    icon: Layers,
    title: 'Floating Transparent Overlay',
    description:
      'Toggle the always-on-top glassmorphic overlay with Ctrl+Shift+A or trigger quick capture with Ctrl+Shift+S while working in any Windows app.',
    badge: 'Native Electron Overlay',
  },
  {
    icon: MessageSquareCode,
    title: 'AI Chat & Team Collaboration',
    description:
      'Sign in with Supabase Auth to unlock persistent multi-conversation Gemini AI Chat and real-time Team Collaboration with invite codes and file sharing.',
    badge: 'Secured with RLS',
  },
];

export function OnboardingModal({ onComplete }: { onComplete: () => void }) {
  const [stepIndex, setStepIndex] = useState(0);
  const current = STEPS[stepIndex];
  const Icon = current.icon;
  const isLast = stepIndex === STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in">
      <div className="glass-panel relative max-w-lg w-full rounded-2xl p-7 shadow-axon-glow-lg border border-cyan-500/30">
        <button
          onClick={onComplete}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
          aria-label="Skip onboarding"
        >
          <X className="h-4 w-4" />
        </button>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-[11px] font-medium text-cyan-300">
          <ShieldCheck className="h-3 w-3" />
          {current.badge}
        </span>

        <div className="mt-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500/20 to-blue-600/25 border border-cyan-400/30">
          <Icon className="h-7 w-7 text-cyan-300" />
        </div>

        <h2 className="mt-4 text-2xl font-semibold tracking-tight text-white">{current.title}</h2>
        <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">{current.description}</p>

        <div className="mt-6 flex items-center gap-2 text-xs text-slate-400">
          <Users className="h-3.5 w-3.5 text-cyan-400/80" />
          <span>Commands are never executed automatically — safety comes first.</span>
        </div>

        <div className="mt-7 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            {STEPS.map((s, idx) => (
              <button
                key={s.title}
                onClick={() => setStepIndex(idx)}
                className={`h-1.5 rounded-full transition-all ${
                  idx === stepIndex ? 'w-7 bg-cyan-400' : 'w-2 bg-white/20 hover:bg-white/35'
                }`}
                aria-label={`Go to step ${idx + 1}`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onComplete}
              className="rounded-xl px-3.5 py-2 text-xs font-medium text-slate-400 hover:text-white transition-colors"
            >
              Skip
            </button>
            <button
              onClick={() => (isLast ? onComplete() : setStepIndex((i) => i + 1))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-2 text-xs font-semibold text-white shadow-axon-glow hover:from-cyan-400 hover:to-blue-500 transition-all"
            >
              {isLast ? 'Launch Er.AXON' : 'Next'}
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
