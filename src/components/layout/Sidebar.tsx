import React from 'react';
import {
  Info,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  MessageSquareCode,
  Settings,
  ShieldAlert,
  Users,
} from 'lucide-react';
import type { AppView } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';

interface SidebarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenAuth: () => void;
  backendOnline: boolean | null;
}

const NAV_ITEMS: Array<{
  id: AppView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  requiresAuth?: boolean;
  badge?: string;
}> = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'mentor', label: 'Error Mentor', icon: ShieldAlert, badge: 'Free' },
  { id: 'chat', label: 'AI Chat', icon: MessageSquareCode, requiresAuth: true },
  { id: 'team', label: 'Team Collab', icon: Users, requiresAuth: true },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'about', label: 'About', icon: Info },
];

export function Sidebar({ activeView, onNavigate, onOpenAuth, backendOnline }: SidebarProps) {
  const { user, profile, signOut } = useAuth();
  const toast = useToast();

  const handleLogout = async () => {
    try {
      await signOut();
      toast.info('Signed out', 'Error Mentor remains available without login.');
    } catch (err) {
      toast.error('Logout failed', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-white/[0.08] bg-[#080c14]/95">
      {/* Branding */}
      <div className="px-4 py-5 border-b border-white/[0.06]">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 via-sky-500 to-blue-600 shadow-axon-glow">
            <span className="text-sm font-black tracking-tight text-slate-950">EA</span>
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-white">
              Er.<span className="text-cyan-400">AXON</span>
            </h1>
            <p className="text-[11px] text-slate-400 leading-none">AI Error Intelligence</p>
          </div>
        </div>

        <div className="mt-3.5 flex items-center gap-2 rounded-lg bg-white/[0.03] px-2.5 py-1.5 border border-white/[0.05]">
          <span
            className={`h-2 w-2 rounded-full ${
              backendOnline === true
                ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                : backendOnline === false
                ? 'bg-rose-400'
                : 'bg-amber-400 animate-pulse'
            }`}
          />
          <span className="text-[11px] text-slate-300">
            {backendOnline === true
              ? 'API Engine Online'
              : backendOnline === false
              ? 'API Engine Offline'
              : 'Connecting...'}
          </span>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                isActive
                  ? 'bg-gradient-to-r from-cyan-500/20 to-blue-600/15 text-cyan-200 border border-cyan-500/30 shadow-axon-glow'
                  : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon
                  className={`h-4 w-4 ${
                    isActive ? 'text-cyan-300' : 'text-slate-400 group-hover:text-cyan-300'
                  }`}
                />
                {item.label}
              </span>

              {item.badge && (
                <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300 border border-emerald-500/25">
                  {item.badge}
                </span>
              )}
              {item.requiresAuth && !user && (
                <Lock className="h-3.5 w-3.5 text-slate-500" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Profile / Auth Footer */}
      <div className="border-t border-white/[0.08] p-3">
        {user ? (
          <div className="rounded-xl bg-white/[0.03] p-2.5 border border-white/[0.06]">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500/30 to-blue-600/30 text-xs font-bold text-cyan-200 border border-cyan-400/25">
                {(profile?.display_name || user.email || 'U')[0].toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-white">
                  {profile?.display_name || user.email?.split('@')[0]}
                </p>
                <p className="truncate text-[10px] text-slate-400">{user.email}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] py-1.5 text-xs text-slate-300 hover:bg-rose-500/15 hover:border-rose-500/30 hover:text-rose-200 transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        ) : (
          <button
            onClick={onOpenAuth}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-3 py-2.5 text-xs font-semibold text-white shadow-axon-glow hover:from-cyan-400 hover:to-blue-500 transition-all"
          >
            <LogIn className="h-3.5 w-3.5" />
            Sign In / Register
          </button>
        )}
      </div>
    </aside>
  );
}
