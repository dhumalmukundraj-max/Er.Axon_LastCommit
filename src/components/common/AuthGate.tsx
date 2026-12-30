import React from 'react';
import { Lock, LogIn, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

export function AuthGate({
  featureName,
  description,
  onOpenAuth,
}: {
  featureName: string;
  description: string;
  onOpenAuth: () => void;
}) {
  const { configured } = useAuth();

  return (
    <div className="flex h-full items-center justify-center p-6">
      <div className="glass-panel max-w-md w-full rounded-2xl p-8 text-center shadow-axon-glow animate-fade-in">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500/20 to-blue-600/20 border border-cyan-400/30">
          <Lock className="h-7 w-7 text-cyan-300" />
        </div>

        <h2 className="text-xl font-semibold text-white">Sign in to access {featureName}</h2>
        <p className="mt-2 text-sm text-slate-400 leading-relaxed">{description}</p>

        {!configured && (
          <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-left text-xs text-amber-200 leading-relaxed">
            <strong className="block text-amber-100 mb-0.5">Supabase not configured</strong>
            Add <code className="font-mono text-amber-300">VITE_SUPABASE_URL</code> and{' '}
            <code className="font-mono text-amber-300">VITE_SUPABASE_ANON_KEY</code> to your{' '}
            <code className="font-mono">.env</code> file to enable accounts and real-time sync.
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            onClick={onOpenAuth}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-axon-glow hover:from-cyan-400 hover:to-blue-500 transition-all"
          >
            <LogIn className="h-4 w-4" />
            Sign In or Create Account
          </button>
          <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 mt-1">
            <ShieldCheck className="h-3.5 w-3.5 text-cyan-500/70" />
            Secured with Supabase Auth & Row Level Security
          </p>
        </div>

        <div className="mt-5 pt-4 border-t border-white/10 text-xs text-slate-400 flex items-center justify-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
          <span>Tip: Error Mentor works immediately without login!</span>
        </div>
      </div>
    </div>
  );
}
