import React, { useEffect, useState } from 'react';
import { Monitor, RefreshCw, X, AppWindow, Loader2 } from 'lucide-react';
import type { CaptureSource } from '@/types';

interface ScreenCaptureModalProps {
  onSelect: (dataUrl: string, sourceName: string) => void;
  onClose: () => void;
}

export function ScreenCaptureModal({ onSelect, onClose }: ScreenCaptureModalProps) {
  const [sources, setSources] = useState<CaptureSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [capturingId, setCapturingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSources = async () => {
    setLoading(true);
    setError(null);
    try {
      if (!window.erAxon?.capture) {
        setError('Native screen capture is available in the Er.AXON Windows Desktop app.');
        return;
      }
      const list = await window.erAxon.capture.listSources();
      setSources(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to enumerate screens and windows.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSources();
  }, []);

  const handleCapture = async (source: CaptureSource) => {
    setCapturingId(source.id);
    setError(null);
    try {
      const result = await window.erAxon!.capture.captureSource(source.id);
      onSelect(result.dataUrl, result.sourceName);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to capture screen.');
    } finally {
      setCapturingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-fade-in">
      <div className="glass-panel max-w-3xl w-full max-h-[82vh] flex flex-col rounded-2xl border border-cyan-500/30 shadow-axon-glow-lg overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-white">Capture Windows Error Screenshot</h2>
            <p className="text-xs text-slate-400">
              Choose a screen or application window containing the error message
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={loadSources}
              className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:text-white hover:bg-white/10"
              title="Refresh sources"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              aria-label="Close capture modal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {error && (
            <div className="mb-4 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400">
              <Loader2 className="h-7 w-7 animate-spin text-cyan-400 mb-2" />
              <p className="text-xs">Scanning available displays and windows...</p>
            </div>
          ) : sources.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-400">
              No capture sources found. You can also upload a screenshot manually.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {sources.map((src) => (
                <button
                  key={src.id}
                  onClick={() => handleCapture(src)}
                  disabled={Boolean(capturingId)}
                  className="group relative flex flex-col overflow-hidden rounded-xl border border-white/10 bg-white/[0.03] text-left hover:border-cyan-400/50 hover:bg-cyan-500/10 transition-all disabled:opacity-60"
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-black/50">
                    <img
                      src={src.thumbnailDataUrl}
                      alt={src.name}
                      className="h-full w-full object-cover group-hover:scale-[1.02] transition-transform"
                    />
                    {capturingId === src.id && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                        <Loader2 className="h-6 w-6 animate-spin text-cyan-400" />
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 px-3 py-2">
                    {src.type === 'screen' ? (
                      <Monitor className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                    ) : (
                      <AppWindow className="h-3.5 w-3.5 shrink-0 text-blue-400" />
                    )}
                    <span className="truncate text-xs text-slate-200">{src.name}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
