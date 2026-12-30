import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Crosshair,
  ImagePlus,
  LayoutGrid,
  Loader2,
  Minus,
  Pin,
  Send,
  Settings,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';
import { fileToDataUrl } from '@/lib/ocr';
import { upsertMentorSession } from '@/lib/storage';
import type { ErrorAnalysisResult, MentorFollowUpMessage } from '@/types';
import { CommandCard } from '@/components/common/CommandCard';
import { MarkdownRenderer } from '@/components/common/MarkdownRenderer';

const QUICK_PROMPTS = [
  { label: 'Snap & Diagnose Screen', action: 'capture' as const },
  {
    label: 'JS Undefined Error',
    action: 'prompt' as const,
    text: 'TypeError: Cannot read properties of undefined (reading "map") in a React app. Why does this happen and how do I fix it step by step?',
  },
  {
    label: 'Stack Trace Guide',
    action: 'prompt' as const,
    text: 'How do I quickly read a terminal stack trace in VS Code to find the root cause of an error?',
  },
];

const FOLLOW_UP_SUGGESTIONS = [
  'Show exact code fix',
  'Explain more simply',
  'How do I prevent this?',
];

export function OverlayApp() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const [alwaysOnTop, setAlwaysOnTop] = useState(true);
  const [windowOpacity, setWindowOpacity] = useState(0.92);
  const [glassOpacity, setGlassOpacity] = useState(0.46);
  const [showSettingsPopover, setShowSettingsPopover] = useState(false);

  const [input, setInput] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastPreview, setLastPreview] = useState<string | null>(null);

  const [analysis, setAnalysis] = useState<ErrorAnalysisResult | null>(null);
  const [followUps, setFollowUps] = useState<MentorFollowUpMessage[]>([]);

  useEffect(() => {
    if (!window.erAxon?.overlay) return;
    window.erAxon.overlay.getState().then((s) => {
      setAlwaysOnTop(s.alwaysOnTop);
      setWindowOpacity(s.opacity);
    });
  }, []);

  useEffect(() => {
    if (!window.erAxon?.onQuickCapture) return;
    return window.erAxon.onQuickCapture(async ({ dataUrl }) => {
      await analyzeScreenshotDirect(dataUrl, 'image/jpeg');
    });
  }, []);

  useEffect(() => {
    if (!analyzing) {
      setElapsedSec(0);
      return;
    }
    const start = Date.now();
    const timer = setInterval(() => {
      setElapsedSec((Date.now() - start) / 1000);
    }, 100);
    return () => clearInterval(timer);
  }, [analyzing]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [analysis, followUps.length, analyzing]);

  const handleTogglePin = async () => {
    const next = !alwaysOnTop;
    setAlwaysOnTop(next);
    await window.erAxon?.overlay.setAlwaysOnTop(next);
  };

  const handleGlassOpacityChange = async (value: number) => {
    setGlassOpacity(value);
    const nextWinOpacity = Math.max(0.45, Math.min(1, value + 0.44));
    setWindowOpacity(nextWinOpacity);
    await window.erAxon?.overlay.setOpacity(nextWinOpacity);
  };

  const handleWindowOpacityChange = async (value: number) => {
    setWindowOpacity(value);
    await window.erAxon?.overlay.setOpacity(value);
  };

  const handleReset = () => {
    setAnalysis(null);
    setFollowUps([]);
    setErrorMsg(null);
    setStatusMsg(null);
    setLastPreview(null);
    setInput('');
  };

  /**
   * FAST PATH: Sends optimized JPEG directly to Gemini Vision without slow blocking WASM OCR.
   * Reduces snap-to-answer time from 25-40s down to ~2-4 seconds while reading terminal errors accurately.
   */
  const analyzeScreenshotDirect = async (dataUrl: string, mimeType = 'image/jpeg') => {
    setErrorMsg(null);
    setLastPreview(dataUrl);
    setAnalysis(null);
    setFollowUps([]);
    setStatusMsg('Inspecting IDE/terminal error with Gemini Vision...');
    setAnalyzing(true);
    try {
      const res = await api.analyzeError({
        errorText:
          'Analyze the error visible in this developer screen/IDE/terminal screenshot. Focus on the exact error message or stack trace, explain why it happened in plain English, and give step-by-step instructions and safe commands to fix it.',
        imageBase64: dataUrl,
        imageMimeType: mimeType,
      });
      setAnalysis(res.analysis);
      const now = new Date().toISOString();
      upsertMentorSession({
        id: `overlay-${Date.now()}`,
        title: res.analysis.errorTitle,
        inputText: '(Instant screen snap diagnosis)',
        screenshotPreview: dataUrl,
        analysis: res.analysis,
        followUps: [],
        model: res.model,
        createdAt: now,
        updatedAt: now,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to analyze captured screen.');
    } finally {
      setStatusMsg(null);
      setAnalyzing(false);
    }
  };

  const handleQuickCapture = async () => {
    if (!window.erAxon?.capture) {
      setErrorMsg('Screen capture requires the Er.AXON desktop app.');
      return;
    }
    setCapturing(true);
    setErrorMsg(null);
    try {
      const cap = await window.erAxon.capture.captureSource();
      const detectedMime = cap.dataUrl.startsWith('data:image/jpeg') ? 'image/jpeg' : 'image/png';
      await analyzeScreenshotDirect(cap.dataUrl, detectedMime);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Screen capture failed.');
    } finally {
      setCapturing(false);
    }
  };

  const handleUploadImage = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a PNG, JPG, or WebP screenshot image.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('Screenshot must be 10 MB or smaller.');
      return;
    }
    const dataUrl = await fileToDataUrl(file);
    await analyzeScreenshotDirect(dataUrl, file.type);
  };

  const handleSubmit = async (customText?: string) => {
    const query = (customText ?? input).trim();
    if (!query || analyzing) return;

    setInput('');
    setErrorMsg(null);
    setAnalyzing(true);

    try {
      if (!analysis) {
        setStatusMsg('Diagnosing error with Gemini AI...');
        const res = await api.analyzeError({ errorText: query });
        setAnalysis(res.analysis);
        setFollowUps([]);
        const now = new Date().toISOString();
        upsertMentorSession({
          id: `overlay-${Date.now()}`,
          title: res.analysis.errorTitle,
          inputText: query,
          analysis: res.analysis,
          followUps: [],
          model: res.model,
          createdAt: now,
          updatedAt: now,
        });
      } else {
        setStatusMsg('Thinking...');
        const userMsg: MentorFollowUpMessage = {
          id: `u-${Date.now()}`,
          role: 'user',
          content: query,
          createdAt: new Date().toISOString(),
        };
        const res = await api.mentorFollowUp({
          question: query,
          previousAnalysis: analysis,
          history: followUps.map((m) => ({ role: m.role, content: m.content })),
        });
        const aiMsg: MentorFollowUpMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          createdAt: res.createdAt,
        };
        setFollowUps((prev) => [...prev, userMsg, aiMsg]);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach Gemini AI.');
      if (!customText) setInput(query);
    } finally {
      setStatusMsg(null);
      setAnalyzing(false);
    }
  };

  return (
    <div className="h-screen w-screen bg-transparent p-1.5">
      <div
        className="relative flex h-full w-full flex-col overflow-hidden rounded-2xl text-white border border-white/15 shadow-2xl transition-colors"
        style={{
          backgroundColor: `rgba(12, 18, 28, ${glassOpacity})`,
          backdropFilter: 'blur(22px) saturate(135%)',
          WebkitBackdropFilter: 'blur(22px) saturate(135%)',
        }}
      >
        {/* Minimal Draggable Header */}
        <header className="app-drag flex h-11 shrink-0 items-center justify-between px-3.5 select-none">
          <div className="flex items-center gap-2">
            <Crosshair className="h-4 w-4 text-cyan-400" />
            <span className="text-xs font-semibold tracking-wide text-white/95">Er.Axon</span>
            <span className="text-[10px] font-medium text-cyan-300/90 tracking-wider">AI</span>
          </div>

          <div className="app-no-drag flex items-center gap-0.5">
            <button
              onClick={handleTogglePin}
              className={`rounded-lg p-1.5 transition-colors ${
                alwaysOnTop
                  ? 'text-cyan-300 bg-cyan-500/15'
                  : 'text-white/55 hover:text-white hover:bg-white/10'
              }`}
              title={alwaysOnTop ? 'Always on top: ON' : 'Always on top: OFF'}
            >
              <Pin className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setShowSettingsPopover((v) => !v)}
              className={`rounded-lg p-1.5 transition-colors ${
                showSettingsPopover
                  ? 'text-cyan-300 bg-white/10'
                  : 'text-white/55 hover:text-white hover:bg-white/10'
              }`}
              title="Transparency & Window Settings"
            >
              <Settings className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => void window.erAxon?.window.minimize()}
              className="rounded-lg p-1.5 text-white/55 hover:text-white hover:bg-white/10 transition-colors"
              title="Minimize"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => void window.erAxon?.window.close()}
              className="rounded-lg p-1.5 text-white/55 hover:text-white hover:bg-rose-500/70 transition-colors"
              title="Close"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        {/* Live Transparency Popover */}
        {showSettingsPopover && (
          <div className="app-no-drag absolute right-3 top-12 z-30 w-60 rounded-xl border border-white/15 bg-slate-950/90 p-3.5 shadow-2xl backdrop-blur-xl space-y-3 animate-fade-in">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-white">Glass Transparency</span>
              <button
                onClick={() => setShowSettingsPopover(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[10px] text-slate-300">
                <span>Background tint</span>
                <span className="font-mono text-cyan-300">{Math.round(glassOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.12}
                max={0.92}
                step={0.02}
                value={glassOpacity}
                onChange={(e) => void handleGlassOpacityChange(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[10px] text-slate-300">
                <span>Window opacity</span>
                <span className="font-mono text-cyan-300">{Math.round(windowOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.35}
                max={1}
                step={0.02}
                value={windowOpacity}
                onChange={(e) => void handleWindowOpacityChange(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </div>

            <button
              onClick={() => {
                setShowSettingsPopover(false);
                void window.erAxon?.window.focusDashboard();
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/15 py-1.5 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/25"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Open Full Dashboard
            </button>
          </div>
        )}

        {/* Main Body */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 pb-3">
          {!analysis && !analyzing && !errorMsg ? (
            <div className="flex h-full flex-col items-center justify-center text-center px-3">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full border border-cyan-400/40 bg-cyan-500/15 shadow-[0_0_24px_rgba(34,211,238,0.35)]">
                <Crosshair className="h-5 w-5 text-cyan-300" />
              </div>

              <h1 className="text-sm font-semibold text-white tracking-tight">
                Er.Axon Error Mentor
              </h1>
              <p className="mt-2 max-w-[300px] text-[11.5px] leading-relaxed text-white/75">
                Capture your IDE, terminal, or browser error. Er.Axon identifies root causes,
                explains fixes in plain English, and guides verification.
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                {QUICK_PROMPTS.map((chip) => (
                  <button
                    key={chip.label}
                    onClick={() =>
                      chip.action === 'capture'
                        ? void handleQuickCapture()
                        : void handleSubmit(chip.text)
                    }
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.08] px-3 py-1.5 text-[11px] font-medium text-white/90 hover:bg-cyan-500/20 hover:border-cyan-400/40 transition-all backdrop-blur-md"
                  >
                    {chip.action === 'capture' && <Camera className="h-3 w-3 text-cyan-300" />}
                    {chip.label}
                  </button>
                ))}
              </div>
              <p className="mt-4 text-[10px] text-white/45">
                Shortcut: <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-cyan-200/90">Ctrl+Shift+S</kbd> to snap screen instantly
              </p>
            </div>
          ) : (
            <div className="space-y-3 py-2">
              {lastPreview && (
                <div className="overflow-hidden rounded-xl border border-white/12 bg-black/40">
                  <img
                    src={lastPreview}
                    alt="Snapped screen preview"
                    className="max-h-28 w-full object-cover object-center opacity-90"
                  />
                </div>
              )}

              {errorMsg && (
                <div className="rounded-xl border border-rose-400/35 bg-rose-950/65 px-3.5 py-2.5 text-[11px] text-rose-100 backdrop-blur-md">
                  {errorMsg}
                </div>
              )}

              {analysis && (
                <div className="space-y-2.5 animate-fade-in">
                  <div className="rounded-xl border border-cyan-400/25 bg-black/50 p-3.5 backdrop-blur-md">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
                        {analysis.errorCategory}
                      </span>
                      <span className="rounded-full border border-amber-400/30 bg-amber-500/15 px-2 py-0.5 text-[9px] font-semibold uppercase text-amber-200">
                        {analysis.severityLevel}
                      </span>
                    </div>
                    <h2 className="text-xs font-bold text-white leading-snug">
                      {analysis.errorTitle}
                    </h2>
                    <p className="mt-1.5 text-[11px] text-slate-200 leading-relaxed">
                      {analysis.errorExplanation}
                    </p>
                  </div>

                  {analysis.possibleCauses.length > 0 && (
                    <div className="rounded-xl border border-white/10 bg-black/40 p-3 backdrop-blur-md">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-white/60 mb-1">
                        Why This Happened
                      </p>
                      <ul className="space-y-1 text-[11px] text-slate-200 list-disc pl-4">
                        {analysis.possibleCauses.slice(0, 4).map((c, i) => (
                          <li key={i}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {analysis.stepByStepInstructions.length > 0 && (
                    <div className="rounded-xl border border-white/10 bg-black/40 p-3 backdrop-blur-md">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-white/60 mb-1">
                        Step-by-Step Fix
                      </p>
                      <ol className="space-y-1 text-[11px] text-slate-200 list-decimal pl-4">
                        {analysis.stepByStepInstructions.slice(0, 5).map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>
                    </div>
                  )}

                  {analysis.commands.slice(0, 2).map((cmd, i) => (
                    <CommandCard key={i} command={cmd} />
                  ))}

                  {/* Suggested quick follow-up replies */}
                  {!analyzing && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {FOLLOW_UP_SUGGESTIONS.map((suggestion) => (
                        <button
                          key={suggestion}
                          onClick={() => void handleSubmit(suggestion)}
                          className="inline-flex items-center gap-1 rounded-full border border-cyan-400/25 bg-cyan-500/10 px-2.5 py-1 text-[10px] font-medium text-cyan-200 hover:bg-cyan-500/20 transition-colors"
                        >
                          <Sparkles className="h-2.5 w-2.5" />
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {followUps.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-xl px-3.5 py-2.5 text-[11px] backdrop-blur-md ${
                    msg.role === 'user'
                      ? 'ml-8 bg-cyan-500/20 border border-cyan-400/30 text-white'
                      : 'mr-4 bg-black/50 border border-white/10 text-slate-200'
                  }`}
                >
                  {msg.role === 'assistant' ? (
                    <MarkdownRenderer content={msg.content} />
                  ) : (
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  )}
                </div>
              ))}

              {analyzing && (
                <div className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/25 bg-black/50 px-3.5 py-2 text-[11px] text-cyan-200 backdrop-blur-md">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-300" />
                  <span>
                    {statusMsg || 'Thinking...'}{' '}
                    <span className="font-mono text-cyan-300/80">{elapsedSec.toFixed(1)}s</span>
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Floating Composer Dock */}
        <footer className="shrink-0 p-3 pt-1">
          <div className="rounded-xl border border-white/12 bg-black/30 p-2 backdrop-blur-xl">
            <div className="flex items-center gap-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSubmit();
                  }
                }}
                placeholder={
                  analysis
                    ? 'Ask a follow-up question...'
                    : 'Ask an error question or capture screen...'
                }
                className="flex-1 bg-transparent px-1.5 py-1 text-xs text-white placeholder:text-white/50 focus:outline-none"
              />
              <button
                onClick={() => void handleSubmit()}
                disabled={analyzing || !input.trim()}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-400/85 text-slate-950 hover:bg-emerald-300 transition-colors disabled:opacity-45"
                title="Send"
              >
                {analyzing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            {/* Bottom Tool Row */}
            <div className="mt-1.5 flex items-center justify-between pt-1.5 border-t border-white/[0.08]">
              <div className="flex items-center gap-1">
                <button
                  onClick={() => void handleQuickCapture()}
                  disabled={capturing || analyzing}
                  className="rounded-lg p-1.5 text-white/60 hover:text-cyan-300 hover:bg-white/10 transition-colors"
                  title="Snap & Diagnose Screen (Ctrl+Shift+S)"
                >
                  {capturing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Camera className="h-3.5 w-3.5" />
                  )}
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadImage(f);
                    e.target.value = '';
                  }}
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={analyzing}
                  className="rounded-lg p-1.5 text-white/60 hover:text-cyan-300 hover:bg-white/10 transition-colors"
                  title="Upload Error Screenshot"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                </button>

                <button
                  onClick={() => void window.erAxon?.window.focusDashboard()}
                  className="rounded-lg p-1.5 text-white/60 hover:text-cyan-300 hover:bg-white/10 transition-colors"
                  title="Open Full Dashboard (AI Chat, Teams & History)"
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1">
                {(analysis || followUps.length > 0 || errorMsg) && (
                  <button
                    onClick={handleReset}
                    className="rounded-lg p-1.5 text-white/55 hover:text-rose-300 hover:bg-white/10 transition-colors"
                    title="Clear conversation"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  onClick={() => setShowSettingsPopover((v) => !v)}
                  className="rounded-lg p-1.5 text-white/55 hover:text-white hover:bg-white/10 transition-colors"
                  title="Adjust Transparency"
                >
                  <Settings className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
