import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Loader2,
  ScanText,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X,
  MessageSquare,
} from 'lucide-react';
import { api } from '@/lib/api';
import { extractTextFromImage, fileToDataUrl } from '@/lib/ocr';
import { deleteMentorSession, upsertMentorSession } from '@/lib/storage';
import { useToast } from '@/contexts/ToastContext';
import type { LocalMentorSession, MentorFollowUpMessage } from '@/types';
import { ErrorAnalysisCard } from './ErrorAnalysisCard';
import { MentorHistoryList } from './MentorHistoryList';
import { ScreenCaptureModal } from './ScreenCaptureModal';
import { MarkdownRenderer } from '@/components/common/MarkdownRenderer';

interface ErrorMentorViewProps {
  history: LocalMentorSession[];
  onHistoryChange: (next: LocalMentorSession[]) => void;
  activeSession: LocalMentorSession | null;
  onActiveSessionChange: (session: LocalMentorSession | null) => void;
}

export function ErrorMentorView({
  history,
  onHistoryChange,
  activeSession,
  onActiveSessionChange,
}: ErrorMentorViewProps) {
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState('');
  const [errorText, setErrorText] = useState('');
  const [extraContext, setExtraContext] = useState('');
  const [screenshotDataUrl, setScreenshotDataUrl] = useState<string | null>(null);
  const [screenshotMime, setScreenshotMime] = useState<string>('image/png');
  const [ocrProgress, setOcrProgress] = useState<{ pct: number; status: string } | null>(null);
  const [ocrConfidence, setOcrConfidence] = useState<number | undefined>(undefined);
  const [analyzing, setAnalyzing] = useState(false);
  const [showCaptureModal, setShowCaptureModal] = useState(false);

  const [followUpInput, setFollowUpInput] = useState('');
  const [followUpLoading, setFollowUpLoading] = useState(false);

  // Sync form when user clicks a history item
  useEffect(() => {
    if (activeSession) {
      setErrorText(activeSession.inputText);
      setScreenshotDataUrl(activeSession.screenshotPreview || null);
      setOcrConfidence(activeSession.ocrConfidence);
    }
  }, [activeSession?.id]);

  // Listen for global shortcut quick capture
  useEffect(() => {
    if (!window.erAxon?.onQuickCapture) return;
    return window.erAxon.onQuickCapture(({ dataUrl, sourceName }) => {
      onActiveSessionChange(null);
      setScreenshotDataUrl(dataUrl);
      setScreenshotMime('image/png');
      toast.info('Screenshot captured', `Source: ${sourceName}. Running OCR...`);
      void runOcr(dataUrl);
    });
  }, []);

  const runOcr = async (dataUrl: string) => {
    setOcrProgress({ pct: 0, status: 'Initializing OCR engine...' });
    try {
      const result = await extractTextFromImage(dataUrl, (pct, status) => {
        setOcrProgress({ pct, status });
      });
      setOcrConfidence(result.confidence);
      if (result.text) {
        setErrorText((prev) => (prev.trim() ? `${prev}\n\n${result.text}` : result.text));
        toast.success(
          'Text extracted via OCR',
          `Confidence: ${Math.round(result.confidence)}%`
        );
      } else {
        toast.warning(
          'Little text found',
          'Gemini can still inspect the attached screenshot directly.'
        );
      }
    } catch (err) {
      toast.error('OCR failed', err instanceof Error ? err.message : 'Unable to read screenshot.');
    } finally {
      setOcrProgress(null);
    }
  };

  const handleFileUpload = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error('Invalid file', 'Please upload a PNG, JPG, or WebP screenshot image.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('File too large', 'Screenshots must be 10 MB or smaller.');
      return;
    }
    const dataUrl = await fileToDataUrl(file);
    setScreenshotDataUrl(dataUrl);
    setScreenshotMime(file.type);
    await runOcr(dataUrl);
  };

  const handleReset = () => {
    onActiveSessionChange(null);
    setErrorText('');
    setExtraContext('');
    setScreenshotDataUrl(null);
    setOcrConfidence(undefined);
    setFollowUpInput('');
  };

  const handleAnalyze = async () => {
    if (!errorText.trim() && !screenshotDataUrl) {
      toast.warning('Input needed', 'Paste an error message or capture/upload a screenshot first.');
      return;
    }

    setAnalyzing(true);
    try {
      const res = await api.analyzeError({
        errorText,
        context: extraContext || undefined,
        ocrConfidence,
        imageBase64: screenshotDataUrl || undefined,
        imageMimeType: screenshotDataUrl ? screenshotMime : undefined,
      });

      const now = new Date().toISOString();
      const newSession: LocalMentorSession = {
        id: `mentor-${Date.now()}`,
        title: res.analysis.errorTitle,
        inputText: errorText.trim() || '(Screenshot analysis)',
        screenshotPreview: screenshotDataUrl || undefined,
        ocrConfidence,
        analysis: res.analysis,
        followUps: [],
        model: res.model,
        createdAt: now,
        updatedAt: now,
      };

      const nextHistory = upsertMentorSession(newSession);
      onHistoryChange(nextHistory);
      onActiveSessionChange(newSession);
      toast.success('Diagnosis complete', res.analysis.errorTitle);
    } catch (err) {
      toast.error('Analysis failed', err instanceof Error ? err.message : 'Unable to analyze error.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleFollowUp = async () => {
    if (!activeSession || !followUpInput.trim()) return;
    const question = followUpInput.trim();
    setFollowUpInput('');
    setFollowUpLoading(true);

    const userTurn: MentorFollowUpMessage = {
      id: `fu-u-${Date.now()}`,
      role: 'user',
      content: question,
      createdAt: new Date().toISOString(),
    };

    try {
      const res = await api.mentorFollowUp({
        question,
        previousAnalysis: activeSession.analysis,
        history: activeSession.followUps.map((m) => ({
          role: m.role,
          content: m.content,
        })),
      });

      const aiTurn: MentorFollowUpMessage = {
        id: `fu-a-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        createdAt: res.createdAt,
      };

      const updated: LocalMentorSession = {
        ...activeSession,
        followUps: [...activeSession.followUps, userTurn, aiTurn],
        updatedAt: new Date().toISOString(),
      };
      onActiveSessionChange(updated);
      onHistoryChange(upsertMentorSession(updated));
    } catch (err) {
      toast.error('Follow-up failed', err instanceof Error ? err.message : undefined);
      setFollowUpInput(question);
    } finally {
      setFollowUpLoading(false);
    }
  };

  const handleDeleteHistory = (id: string) => {
    const next = deleteMentorSession(id);
    onHistoryChange(next);
    if (activeSession?.id === id) {
      handleReset();
    }
    toast.info('Removed from local history');
  };

  return (
    <div className="flex h-full overflow-hidden">
      <MentorHistoryList
        sessions={history}
        activeId={activeSession?.id || null}
        search={search}
        onSearchChange={setSearch}
        onSelect={(session) => onActiveSessionChange(session)}
        onDelete={handleDeleteHistory}
        onNew={handleReset}
      />

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-white">Error Mentor</h1>
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-medium text-emerald-300">
                No Login Required
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Capture a screenshot, upload an image for OCR, or paste any Windows error message.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowCaptureModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-2 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20 hover:text-white transition-all"
            >
              <Camera className="h-3.5 w-3.5" />
              Capture Screen
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFileUpload(file);
                e.target.value = '';
              }}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 transition-all"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload Screenshot
            </button>
          </div>
        </div>

        {/* Input Panel */}
        <div className="glass-panel rounded-2xl p-5 space-y-4">
          {screenshotDataUrl && (
            <div className="flex items-start gap-4 rounded-xl border border-cyan-500/20 bg-black/40 p-3">
              <img
                src={screenshotDataUrl}
                alt="Captured error preview"
                className="h-24 w-40 rounded-lg object-cover border border-white/10 bg-black"
              />
              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-cyan-300">
                    Screenshot Attached
                    {typeof ocrConfidence === 'number' &&
                      ` • OCR Confidence ${Math.round(ocrConfidence)}%`}
                  </span>
                  <button
                    onClick={() => {
                      setScreenshotDataUrl(null);
                      setOcrConfidence(undefined);
                    }}
                    className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                    title="Remove screenshot"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {ocrProgress ? (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-300">
                      <span className="inline-flex items-center gap-1.5">
                        <Loader2 className="h-3 w-3 animate-spin text-cyan-400" />
                        {ocrProgress.status}
                      </span>
                      <span>{ocrProgress.pct}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full bg-gradient-to-r from-cyan-400 to-blue-500 transition-all"
                        style={{ width: `${ocrProgress.pct}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => void runOcr(screenshotDataUrl)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-cyan-500/15 hover:text-cyan-200 transition-colors"
                  >
                    <ScanText className="h-3.5 w-3.5" />
                    Re-run OCR Text Extraction
                  </button>
                )}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Windows Error Message / OCR Text / Log Snippet
            </label>
            <textarea
              value={errorText}
              onChange={(e) => setErrorText(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  void handleAnalyze();
                }
              }}
              rows={5}
              placeholder="Example: The code execution cannot proceed because VCRUNTIME140.dll was not found. Reinstalling the program may fix this problem..."
              className="w-full rounded-xl border border-white/10 bg-[#05080f] px-3.5 py-2.5 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-cyan-500/50 focus:outline-none resize-y"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
            <div className="flex-1">
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Optional Context (What were you doing when this happened?)
              </label>
              <input
                value={extraContext}
                onChange={(e) => setExtraContext(e.target.value)}
                placeholder="e.g., Windows 11, launching VS Code after system update..."
                className="w-full rounded-xl border border-white/10 bg-[#05080f] px-3 py-2 text-xs text-slate-200 placeholder:text-slate-600 focus:border-cyan-500/50 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2">
              {(errorText || screenshotDataUrl) && (
                <button
                  onClick={handleReset}
                  className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs text-slate-400 hover:text-white hover:bg-white/10"
                  title="Clear input"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <button
                onClick={() => void handleAnalyze()}
                disabled={analyzing || Boolean(ocrProgress)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-2.5 text-xs font-semibold text-white shadow-axon-glow hover:from-cyan-400 hover:to-blue-500 transition-all disabled:opacity-50"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Analyzing with Gemini...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Analyze Error
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Structured AI Diagnosis */}
        {activeSession?.analysis && (
          <div className="space-y-6">
            <ErrorAnalysisCard analysis={activeSession.analysis} />

            {/* Follow-up Troubleshooting Conversation */}
            <div className="glass-panel rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-cyan-400" />
                <h3 className="text-sm font-semibold text-white">Follow-Up Questions</h3>
              </div>

              {activeSession.followUps.length > 0 && (
                <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                  {activeSession.followUps.map((msg) => (
                    <div
                      key={msg.id}
                      className={`rounded-xl px-4 py-3 text-xs ${
                        msg.role === 'user'
                          ? 'ml-8 bg-cyan-500/15 border border-cyan-500/25 text-cyan-50'
                          : 'mr-4 bg-white/[0.04] border border-white/10 text-slate-200'
                      }`}
                    >
                      <p className="text-[10px] font-semibold uppercase tracking-wider mb-1 opacity-70">
                        {msg.role === 'user' ? 'You' : 'Er.AXON Error Mentor'}
                      </p>
                      {msg.role === 'assistant' ? (
                        <MarkdownRenderer content={msg.content} />
                      ) : (
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-2">
                <input
                  value={followUpInput}
                  onChange={(e) => setFollowUpInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleFollowUp();
                    }
                  }}
                  placeholder="Ask a follow-up question (e.g., Is this command safe on Windows 11?)..."
                  className="flex-1 rounded-xl border border-white/10 bg-[#05080f] px-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500/50 focus:outline-none"
                />
                <button
                  onClick={() => void handleFollowUp()}
                  disabled={followUpLoading || !followUpInput.trim()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/35 px-4 py-2.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-50"
                >
                  {followUpLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Ask
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {showCaptureModal && (
        <ScreenCaptureModal
          onClose={() => setShowCaptureModal(false)}
          onSelect={(dataUrl, sourceName) => {
            setShowCaptureModal(false);
            setScreenshotDataUrl(dataUrl);
            setScreenshotMime('image/png');
            toast.info('Captured screen', sourceName);
            void runOcr(dataUrl);
          }}
        />
      )}
    </div>
  );
}
