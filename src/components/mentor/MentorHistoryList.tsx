import React from 'react';
import { History, Plus, Search, Trash2 } from 'lucide-react';
import type { LocalMentorSession } from '@/types';

interface MentorHistoryListProps {
  sessions: LocalMentorSession[];
  activeId: string | null;
  search: string;
  onSearchChange: (q: string) => void;
  onSelect: (session: LocalMentorSession) => void;
  onDelete: (id: string) => void;
  onNew: () => void;
}

export function MentorHistoryList({
  sessions,
  activeId,
  search,
  onSearchChange,
  onSelect,
  onDelete,
  onNew,
}: MentorHistoryListProps) {
  const filtered = sessions.filter((s) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      s.title.toLowerCase().includes(q) ||
      s.inputText.toLowerCase().includes(q) ||
      s.analysis.errorCategory.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex h-full w-64 shrink-0 flex-col border-r border-white/[0.07] bg-[#080c14]/70">
      <div className="p-3 border-b border-white/[0.06] space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <History className="h-3.5 w-3.5 text-cyan-400" />
            Local History
          </span>
          <button
            onClick={onNew}
            className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 px-2 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/25 transition-colors"
          >
            <Plus className="h-3 w-3" />
            New
          </button>
        </div>

        <div className="relative">
          <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
          <input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search errors..."
            className="w-full rounded-lg border border-white/10 bg-black/30 py-1.5 pl-8 pr-2.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-cyan-500/50 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {filtered.length === 0 ? (
          <p className="px-3 py-8 text-center text-xs text-slate-500">
            {sessions.length === 0 ? 'No saved diagnoses yet.' : 'No matching errors.'}
          </p>
        ) : (
          filtered.map((item) => {
            const isActive = item.id === activeId;
            return (
              <div
                key={item.id}
                className={`group flex items-start gap-2 rounded-xl px-2.5 py-2 transition-all cursor-pointer border ${
                  isActive
                    ? 'border-cyan-500/30 bg-cyan-500/10 text-white'
                    : 'border-transparent hover:bg-white/[0.04] text-slate-300'
                }`}
                onClick={() => onSelect(item)}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium">{item.title}</p>
                  <p className="truncate text-[10px] text-slate-500 mt-0.5">
                    {item.analysis.errorCategory} • {new Date(item.updatedAt).toLocaleDateString()}
                  </p>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(item.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 rounded p-1 text-slate-500 hover:bg-rose-500/20 hover:text-rose-300 transition-all"
                  title="Delete from local history"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            );
          })
        )}
      </div>

      <div className="border-t border-white/[0.06] px-3 py-2 text-[10px] text-slate-500 text-center">
        Stored locally • No account required
      </div>
    </div>
  );
}
