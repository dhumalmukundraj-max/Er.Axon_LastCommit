import React, { useState } from 'react';
import { Layers, Minus, Square, X, Copy } from 'lucide-react';

export function TitleBar({ onToggleOverlay }: { onToggleOverlay: () => void }) {
  const [maximized, setMaximized] = useState(false);

  const handleMinimize = () => void window.erAxon?.window.minimize();
  const handleMaximize = async () => {
    if (window.erAxon) {
      const next = await window.erAxon.window.maximizeToggle();
      setMaximized(next);
    }
  };
  const handleClose = () => void window.erAxon?.window.close();

  return (
    <header className="app-drag flex h-10 shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#060910]/95 px-3 select-none">
      <div className="flex items-center gap-2.5">
        <div className="flex h-5 w-5 items-center justify-center rounded-md bg-gradient-to-br from-cyan-400 to-blue-600 text-[10px] font-bold text-slate-950 shadow-axon-glow">
          A
        </div>
        <span className="text-xs font-semibold tracking-wider text-slate-200">
          Er.<span className="text-cyan-400">AXON</span>
        </span>
        <span className="hidden sm:inline-block rounded-full border border-cyan-500/20 bg-cyan-500/10 px-2 py-0.5 text-[10px] text-cyan-300/90 font-medium">
          Windows Error Assistant
        </span>
      </div>

      <div className="app-no-drag flex items-center gap-1">
        <button
          onClick={onToggleOverlay}
          title="Toggle Floating Overlay (Ctrl+Shift+A)"
          className="inline-flex items-center gap-1.5 rounded-md border border-cyan-500/25 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/20 hover:text-white transition-colors mr-2"
        >
          <Layers className="h-3 w-3" />
          <span className="hidden sm:inline">Overlay</span>
        </button>

        {window.erAxon && (
          <>
            <button
              onClick={handleMinimize}
              className="flex h-7 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
              aria-label="Minimize window"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={handleMaximize}
              className="flex h-7 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
              aria-label="Maximize window"
            >
              {maximized ? <Copy className="h-3 w-3" /> : <Square className="h-3 w-3" />}
            </button>
            <button
              onClick={handleClose}
              className="flex h-7 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-rose-500/80 hover:text-white transition-colors"
              aria-label="Close window"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </>
        )}
      </div>
    </header>
  );
}
