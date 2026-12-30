import React, { useState } from 'react';
import { Loader2, Lock, Mail, User, X, ArrowLeft, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';

type AuthMode = 'login' | 'register' | 'reset';

export function AuthModal({ onClose }: { onClose: () => void }) {
  const { signIn, signUp, resetPassword, configured } = useAuth();
  const toast = useToast();

  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      if (mode === 'login') {
        await signIn(email.trim(), password);
        toast.success('Welcome back!', 'You are now signed in to Er.AXON.');
        onClose();
      } else if (mode === 'register') {
        const res = await signUp(email.trim(), password, displayName);
        if (res.needsVerification) {
          setNotice(
            'Account created! Please check your email inbox to verify your address before signing in.'
          );
          setMode('login');
        } else {
          toast.success('Account created', 'Welcome to Er.AXON!');
          onClose();
        }
      } else {
        await resetPassword(email.trim());
        setNotice('Password reset link sent! Please check your email.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-fade-in">
      <div className="glass-panel relative max-w-md w-full rounded-2xl p-7 border border-cyan-500/30 shadow-axon-glow-lg">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          aria-label="Close authentication modal"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-3 mb-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 font-black text-slate-950 shadow-axon-glow">
            EA
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">
              {mode === 'login'
                ? 'Sign In to Er.AXON'
                : mode === 'register'
                ? 'Create Account'
                : 'Reset Password'}
            </h2>
            <p className="text-xs text-slate-400">
              {mode === 'reset'
                ? 'Receive a password reset email'
                : 'Unlock AI Chat & Team Collaboration'}
            </p>
          </div>
        </div>

        {!configured && (
          <div className="mb-4 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200 leading-relaxed">
            <strong>Configuration required:</strong> Add{' '}
            <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
            <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> to <code className="font-mono">.env</code>.
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}

        {notice && (
          <div className="mb-4 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
            {notice}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Display Name</label>
              <div className="relative">
                <User className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your name"
                  className="w-full rounded-xl border border-white/10 bg-[#05080f] py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-600 focus:border-cyan-500/50 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-white/10 bg-[#05080f] py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-600 focus:border-cyan-500/50 focus:outline-none"
              />
            </div>
          </div>

          {mode !== 'reset' && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full rounded-xl border border-white/10 bg-[#05080f] py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-600 focus:border-cyan-500/50 focus:outline-none"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !configured}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 py-2.5 text-sm font-semibold text-white shadow-axon-glow hover:from-cyan-400 hover:to-blue-500 transition-all disabled:opacity-50"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'login'
              ? 'Sign In'
              : mode === 'register'
              ? 'Create Account'
              : 'Send Reset Link'}
          </button>
        </form>

        <div className="mt-5 flex flex-col gap-2 text-center text-xs text-slate-400">
          {mode === 'login' && (
            <>
              <button
                onClick={() => {
                  setError(null);
                  setMode('reset');
                }}
                className="text-cyan-400 hover:text-cyan-300"
              >
                Forgot password?
              </button>
              <p>
                New to Er.AXON?{' '}
                <button
                  onClick={() => {
                    setError(null);
                    setMode('register');
                  }}
                  className="font-semibold text-cyan-300 hover:text-cyan-200"
                >
                  Create an account
                </button>
              </p>
            </>
          )}

          {mode === 'register' && (
            <p>
              Already have an account?{' '}
              <button
                onClick={() => {
                  setError(null);
                  setMode('login');
                }}
                className="font-semibold text-cyan-300 hover:text-cyan-200"
              >
                Sign in
              </button>
            </p>
          )}

          {mode === 'reset' && (
            <button
              onClick={() => {
                setError(null);
                setMode('login');
              }}
              className="inline-flex items-center justify-center gap-1 text-cyan-300 hover:text-cyan-200"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to sign in
            </button>
          )}
        </div>

        <p className="mt-5 pt-4 border-t border-white/10 flex items-center justify-center gap-1.5 text-[10px] text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-cyan-500/70" />
          Protected by Supabase Authentication
        </p>
      </div>
    </div>
  );
}
