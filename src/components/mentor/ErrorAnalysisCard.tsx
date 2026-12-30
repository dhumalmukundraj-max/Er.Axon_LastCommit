import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  HelpCircle,
  Lightbulb,
  ListChecks,
  Shield,
  ShieldAlert,
  Terminal,
  Wrench,
} from 'lucide-react';
import type { ErrorAnalysisResult } from '@/types';
import { CommandCard } from '@/components/common/CommandCard';

export function ErrorAnalysisCard({ analysis }: { analysis: ErrorAnalysisResult }) {
  const [copiedAll, setCopiedAll] = useState(false);

  const severityStyles = {
    low: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
    medium: 'border-amber-500/35 bg-amber-500/15 text-amber-300',
    high: 'border-orange-500/35 bg-orange-500/15 text-orange-300',
    critical: 'border-rose-500/35 bg-rose-500/15 text-rose-300',
  }[analysis.severityLevel];

  const confidenceStyles = {
    low: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
    medium: 'border-sky-500/35 bg-sky-500/10 text-sky-300',
    high: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
  }[analysis.confidenceLevel];

  const handleCopySummary = async () => {
    const lines = [
      `Error Title: ${analysis.errorTitle}`,
      `Category: ${analysis.errorCategory}`,
      `Severity: ${analysis.severityLevel.toUpperCase()} | Confidence: ${analysis.confidenceLevel.toUpperCase()}`,
      '',
      `Explanation:\n${analysis.errorExplanation}`,
      '',
      ...(analysis.possibleCauses.length
        ? ['Possible Causes:', ...analysis.possibleCauses.map((c) => `- ${c}`), '']
        : []),
      ...(analysis.stepByStepInstructions.length
        ? ['Step-by-Step Instructions:', ...analysis.stepByStepInstructions.map((s, i) => `${i + 1}. ${s}`), '']
        : []),
      ...(analysis.commands.length
        ? ['Commands:', ...analysis.commands.map((c) => `[${c.shell}] ${c.command} — ${c.explanation}`), '']
        : []),
      ...(analysis.preventionTips.length
        ? ['Prevention Tips:', ...analysis.preventionTips.map((t) => `- ${t}`)]
        : []),
    ];

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="space-y-4 animate-slide-up">
      {/* Header Summary Card */}
      <div className="glass-panel rounded-2xl p-5 border border-cyan-500/25 shadow-axon-glow">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-2 flex-1 min-w-[200px]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 text-[11px] font-medium text-cyan-300">
                {analysis.errorCategory}
              </span>
              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase ${severityStyles}`}>
                Severity: {analysis.severityLevel}
              </span>
              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${confidenceStyles}`}>
                Confidence: {analysis.confidenceLevel}
              </span>
            </div>
            <h2 className="text-xl font-bold text-white leading-snug">{analysis.errorTitle}</h2>
          </div>

          <button
            onClick={handleCopySummary}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-cyan-500/20 hover:border-cyan-400/40 hover:text-white transition-all"
          >
            {copiedAll ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-emerald-300">Copied Solution</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy Full Report</span>
              </>
            )}
          </button>
        </div>

        <p className="mt-3 text-sm text-slate-200 leading-relaxed">{analysis.errorExplanation}</p>

        {analysis.insufficientEvidence && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-300" />
            <div>
              <strong className="text-amber-100">Limited Evidence Detected:</strong>{' '}
              {analysis.confidenceNotes ||
                'Provide a fuller error message, Event Viewer log, or clearer screenshot for higher accuracy.'}
            </div>
          </div>
        )}

        {!analysis.insufficientEvidence && analysis.confidenceNotes && (
          <p className="mt-2.5 text-xs text-slate-400 italic">
            Confidence note: {analysis.confidenceNotes}
          </p>
        )}
      </div>

      {/* Possible Causes & Recommended Solutions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SectionCard icon={HelpCircle} title="Possible Causes" accent="amber">
          {analysis.possibleCauses.length > 0 ? (
            <ul className="space-y-2 text-xs text-slate-200">
              {analysis.possibleCauses.map((cause, idx) => (
                <li key={idx} className="flex items-start gap-2 leading-relaxed">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                  <span>{cause}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-400">No specific causes could be confirmed.</p>
          )}
        </SectionCard>

        <SectionCard icon={Wrench} title="Recommended Solutions" accent="cyan">
          {analysis.recommendedSolutions.length > 0 ? (
            <ul className="space-y-2 text-xs text-slate-200">
              {analysis.recommendedSolutions.map((sol, idx) => (
                <li key={idx} className="flex items-start gap-2 leading-relaxed">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5 text-cyan-400" />
                  <span>{sol}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-400">No solutions listed.</p>
          )}
        </SectionCard>
      </div>

      {/* Step-by-Step Instructions */}
      {analysis.stepByStepInstructions.length > 0 && (
        <SectionCard icon={ListChecks} title="Step-by-Step Instructions" accent="blue">
          <ol className="space-y-2.5 text-xs text-slate-200">
            {analysis.stepByStepInstructions.map((step, idx) => (
              <li key={idx} className="flex items-start gap-3 leading-relaxed">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-500/20 border border-blue-400/30 text-[10px] font-bold text-blue-300">
                  {idx + 1}
                </span>
                <span className="pt-0.5">{step}</span>
              </li>
            ))}
          </ol>
        </SectionCard>
      )}

      {/* Safe Windows Commands */}
      {analysis.commands.length > 0 && (
        <SectionCard icon={Terminal} title="Suggested Windows Commands" accent="cyan">
          <div className="mb-3 flex items-center gap-2 rounded-lg border border-blue-500/20 bg-blue-500/10 px-3 py-2 text-[11px] text-blue-200">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            <span>
              Commands are never executed automatically. Read each explanation carefully before copying or running it.
            </span>
          </div>
          <div className="space-y-3">
            {analysis.commands.map((cmd, idx) => (
              <CommandCard key={`${cmd.command}-${idx}`} command={cmd} />
            ))}
          </div>
        </SectionCard>
      )}

      {/* Prevention Tips */}
      {analysis.preventionTips.length > 0 && (
        <SectionCard icon={Lightbulb} title="Prevention Tips" accent="emerald">
          <ul className="space-y-1.5 text-xs text-slate-200">
            {analysis.preventionTips.map((tip, idx) => (
              <li key={idx} className="flex items-start gap-2 leading-relaxed">
                <Shield className="h-3.5 w-3.5 shrink-0 mt-0.5 text-emerald-400" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
    </div>
  );
}

function SectionCard({
  icon: Icon,
  title,
  accent,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  accent: 'cyan' | 'blue' | 'amber' | 'emerald';
  children: React.ReactNode;
}) {
  const iconColor = {
    cyan: 'text-cyan-400',
    blue: 'text-blue-400',
    amber: 'text-amber-400',
    emerald: 'text-emerald-400',
  }[accent];

  return (
    <div className="glass-card rounded-2xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <Icon className={`h-4 w-4 ${iconColor}`} />
        <h3 className="text-sm font-semibold text-white">{title}</h3>
      </div>
      {children}
    </div>
  );
}
