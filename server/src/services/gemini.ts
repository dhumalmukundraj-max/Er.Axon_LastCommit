import { GoogleGenerativeAI, Part } from '@google/generative-ai';
import { env, isGeminiConfigured } from '../config/env';
import type {
  ChatHistoryTurn,
  ErrorAnalysisResult,
  GeminiAttachment,
} from '../types';

/**
 * Separate system instructions for Er.AXON's two AI modules.
 * Both modules share the exact same Gemini service and model.
 */
const ERROR_MENTOR_SYSTEM_INSTRUCTION = `You are Er.AXON Error Mentor, a fast, expert Windows & IDE terminal troubleshooting assistant for developers and non-technical users.

When given a screenshot of a screen/IDE/terminal or pasted error text:
1. Carefully inspect the screenshot directly for the most prominent error message, red/yellow terminal output, stack trace, compiler/build error, browser console error, or Windows dialog. Ignore unrelated desktop icons or open tabs.
2. NEVER fabricate error codes or root causes. If no clear error is visible in the screenshot or text, set "insufficientEvidence": true, set "confidenceLevel": "low", and briefly state what you saw and what to capture instead.
3. Explain WHY it happened in clear, plain English first — concise and scannable.
4. Provide actionable step-by-step instructions to fix it right away.
5. NEVER suggest destructive commands (no wiping drives, deleting System32, disabling Defender, unsafe registry wipes).
6. For any Windows CMD or PowerShell command, explain what it does, whether Admin rights are required, and set safety to "safe", "caution", or "admin-required".
7. Keep responses crisp, accurate, and fast to read.

ALWAYS respond with a SINGLE valid JSON object matching this exact schema (no markdown fences outside JSON, no extra prose):
{
  "errorTitle": "Short clear title of the exact error",
  "errorCategory": "e.g., Terminal / Build / Runtime / Dependency / Port / TypeScript / Network / DLL / Permission / Windows",
  "errorExplanation": "Concise plain-English explanation of why this happened",
  "possibleCauses": ["Cause 1", "Cause 2"],
  "severityLevel": "low | medium | high | critical",
  "confidenceLevel": "low | medium | high",
  "confidenceNotes": "Brief reason for confidence level based on what is visible",
  "recommendedSolutions": ["Direct fix 1", "Direct fix 2"],
  "stepByStepInstructions": ["Step 1: ...", "Step 2: ..."],
  "commands": [
    {
      "command": "npm install",
      "shell": "powershell",
      "explanation": "Installs missing packages listed in package.json.",
      "safety": "safe",
      "requiresAdmin": false
    }
  ],
  "preventionTips": ["Short tip 1"],
  "insufficientEvidence": false
}`;

const ERROR_MENTOR_FOLLOWUP_INSTRUCTION = `You are Er.AXON Error Mentor continuing a Windows troubleshooting conversation.
Be clear, concise, empathetic, and beginner-friendly.
Never fabricate causes or claim certainty without evidence.
Never instruct destructive system operations without warning. Whenever suggesting a CMD or PowerShell command, put it in a fenced code block and clearly explain what it does and whether Administrator rights are needed.
Format responses cleanly using Markdown.`;

const AI_CHAT_SYSTEM_INSTRUCTION = `You are Er.AXON AI Chat, an intelligent, general-purpose AI assistant with strong expertise in software engineering, Windows systems, debugging, architecture, and everyday problem solving.

Guidelines:
- Provide accurate, structured, well-reasoned answers.
- When writing code, use clean, modern, secure practices and wrap snippets in fenced markdown code blocks with the correct language identifier.
- When debugging, explain the root cause before giving the fix.
- If you are unsure or lack context, state so honestly and ask a focused clarifying question.
- Keep explanations approachable for beginners while remaining valuable for experienced developers.`;

export class GeminiServiceError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode = 500, code = 'GEMINI_ERROR') {
    super(message);
    this.name = 'GeminiServiceError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

const DEFAULT_TIMEOUT_MS = 20_000;
const MAX_RETRIES = 1;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function mapGeminiError(err: unknown): GeminiServiceError {
  if (err instanceof GeminiServiceError) return err;

  const message = err instanceof Error ? err.message : String(err);
  const lower = message.toLowerCase();

  if (lower.includes('api key') || lower.includes('api_key_invalid') || lower.includes('unauthorized')) {
    return new GeminiServiceError(
      'Invalid or unauthorized Gemini API key. Check GEMINI_API_KEY in your server .env file.',
      401,
      'INVALID_API_KEY'
    );
  }
  if (lower.includes('429') || lower.includes('quota') || lower.includes('rate limit') || lower.includes('resource_exhausted')) {
    return new GeminiServiceError(
      'Gemini API rate limit or quota exceeded. Please wait a moment and try again.',
      429,
      'RATE_LIMITED'
    );
  }
  if (lower.includes('timeout') || lower.includes('aborted')) {
    return new GeminiServiceError(
      'The AI request timed out. Please check your connection and try again.',
      504,
      'TIMEOUT'
    );
  }
  if (lower.includes('fetch failed') || lower.includes('network') || lower.includes('enotfound') || lower.includes('econnreset')) {
    return new GeminiServiceError(
      'Unable to reach Google Gemini servers. Please check your internet connection.',
      503,
      'NETWORK_ERROR'
    );
  }
  if (lower.includes('safety') || lower.includes('blocked')) {
    return new GeminiServiceError(
      'The AI response was blocked by safety filters. Please rephrase your input.',
      422,
      'SAFETY_BLOCKED'
    );
  }

  return new GeminiServiceError(
    `Gemini AI request failed: ${message}`,
    502,
    'UPSTREAM_ERROR'
  );
}

function isRetryableError(err: GeminiServiceError): boolean {
  return ['RATE_LIMITED', 'NETWORK_ERROR', 'TIMEOUT', 'UPSTREAM_ERROR'].includes(err.code) && err.statusCode >= 429;
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new GeminiServiceError('AI request timed out.', 504, 'TIMEOUT')),
          timeoutMs
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function extractJsonObject(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    return fenced[1].trim();
  }
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start !== -1 && end > start) {
    return trimmed.slice(start, end + 1);
  }
  return trimmed;
}

export function parseErrorAnalysisResponse(rawText: string): ErrorAnalysisResult {
  const jsonStr = extractJsonObject(rawText);
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(jsonStr) as Record<string, unknown>;
  } catch {
    throw new GeminiServiceError(
      'Gemini returned an unexpected response format instead of structured diagnostics. Please try analyzing again.',
      502,
      'INVALID_JSON_RESPONSE'
    );
  }

  const toStringArray = (val: unknown): string[] =>
    Array.isArray(val) ? val.filter((v): v is string => typeof v === 'string' && v.trim().length > 0) : [];

  const severityRaw = String(parsed.severityLevel || 'medium').toLowerCase();
  const severityLevel = (['low', 'medium', 'high', 'critical'].includes(severityRaw)
    ? severityRaw
    : 'medium') as ErrorAnalysisResult['severityLevel'];

  const confidenceRaw = String(parsed.confidenceLevel || 'medium').toLowerCase();
  const confidenceLevel = (['low', 'medium', 'high'].includes(confidenceRaw)
    ? confidenceRaw
    : 'medium') as ErrorAnalysisResult['confidenceLevel'];

  const commandsRaw = Array.isArray(parsed.commands) ? parsed.commands : [];
  const commands = commandsRaw
    .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
    .map((c) => {
      const shellRaw = String(c.shell || 'cmd').toLowerCase();
      const safetyRaw = String(c.safety || 'caution').toLowerCase();
      return {
        command: String(c.command || '').trim(),
        shell: (shellRaw === 'powershell' ? 'powershell' : 'cmd') as 'cmd' | 'powershell',
        explanation: String(c.explanation || 'Review this command carefully before running it.').trim(),
        safety: (['safe', 'caution', 'admin-required'].includes(safetyRaw)
          ? safetyRaw
          : 'caution') as 'safe' | 'caution' | 'admin-required',
        requiresAdmin: Boolean(c.requiresAdmin),
      };
    })
    .filter((c) => c.command.length > 0);

  return {
    errorTitle: String(parsed.errorTitle || 'Unrecognized Windows Error').trim(),
    errorCategory: String(parsed.errorCategory || 'Unknown').trim(),
    errorExplanation: String(
      parsed.errorExplanation || 'Unable to generate a clear explanation from the supplied text.'
    ).trim(),
    possibleCauses: toStringArray(parsed.possibleCauses),
    severityLevel,
    confidenceLevel,
    confidenceNotes: String(parsed.confidenceNotes || '').trim(),
    recommendedSolutions: toStringArray(parsed.recommendedSolutions),
    stepByStepInstructions: toStringArray(parsed.stepByStepInstructions),
    commands,
    preventionTips: toStringArray(parsed.preventionTips),
    insufficientEvidence: Boolean(parsed.insufficientEvidence),
  };
}

class SharedGeminiService {
  private getClient(): GoogleGenerativeAI {
    if (!isGeminiConfigured()) {
      throw new GeminiServiceError(
        'Google Gemini API is not configured yet. Set GEMINI_API_KEY in the server .env file and restart the backend.',
        503,
        'NOT_CONFIGURED'
      );
    }
    return new GoogleGenerativeAI(env.geminiApiKey);
  }

  private buildParts(text: string, attachments?: GeminiAttachment[]): Part[] {
    const parts: Part[] = [];
    if (attachments && attachments.length > 0) {
      for (const att of attachments) {
        if (att.mimeType.startsWith('image/')) {
          parts.push({
            inlineData: {
              mimeType: att.mimeType,
              data: att.base64Data,
            },
          });
        } else {
          // Include supported text-based attachment inline as text context
          try {
            const decoded = Buffer.from(att.base64Data, 'base64').toString('utf8');
            const clipped = decoded.slice(0, 12000);
            parts.push({
              text: `[Attached file: ${att.fileName || 'file'} (${att.mimeType})]\n${clipped}`,
            });
          } catch {
            // Skip unreadable binary content
          }
        }
      }
    }
    parts.push({ text });
    return parts;
  }

  private async runWithRetry(
    systemInstruction: string,
    execute: (model: ReturnType<GoogleGenerativeAI['getGenerativeModel']>) => Promise<string>,
    responseMimeType?: string
  ): Promise<string> {
    const client = this.getClient();
    const model = client.getGenerativeModel({
      model: env.geminiModel,
      systemInstruction,
      generationConfig: responseMimeType
        ? { responseMimeType, temperature: 0.2, maxOutputTokens: 1600 }
        : { temperature: 0.55, maxOutputTokens: 2048 },
    });

    let lastError: GeminiServiceError | null = null;

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        const text = await withTimeout(execute(model), DEFAULT_TIMEOUT_MS);
        if (!text || text.trim().length === 0) {
          throw new GeminiServiceError(
            'Gemini returned an empty response. Please try again.',
            502,
            'EMPTY_RESPONSE'
          );
        }
        return text;
      } catch (err) {
        const mapped = mapGeminiError(err);
        lastError = mapped;
        if (attempt < MAX_RETRIES && isRetryableError(mapped)) {
          await sleep(600 * Math.pow(2, attempt));
          continue;
        }
        throw mapped;
      }
    }

    throw lastError || new GeminiServiceError('Gemini AI request failed.');
  }

  /**
   * Error Mentor structured diagnosis (No authentication required).
   */
  public async analyzeError(params: {
    errorText: string;
    context?: string;
    ocrConfidence?: number;
    attachments?: GeminiAttachment[];
  }): Promise<{ analysis: ErrorAnalysisResult; rawText: string; model: string }> {
    const promptLines = [
      'Analyze the following Windows error report and return ONLY the structured JSON diagnosis:',
      '',
      '--- ERROR INPUT ---',
      params.errorText.trim() || '(No text provided; inspect attached image carefully.)',
    ];

    if (params.context && params.context.trim().length > 0) {
      promptLines.push('', '--- USER CONTEXT ---', params.context.trim());
    }
    if (typeof params.ocrConfidence === 'number') {
      promptLines.push(
        '',
        `Note: The text above was extracted via OCR with ~${Math.round(params.ocrConfidence)}% confidence. Account for minor OCR character mistakes.`
      );
    }

    const parts = this.buildParts(promptLines.join('\n'), params.attachments);

    const rawText = await this.runWithRetry(
      ERROR_MENTOR_SYSTEM_INSTRUCTION,
      async (model) => {
        const result = await model.generateContent(parts);
        return result.response.text();
      },
      'application/json'
    );

    const analysis = parseErrorAnalysisResponse(rawText);
    return { analysis, rawText, model: env.geminiModel };
  }

  /**
   * Error Mentor follow-up question (No authentication required).
   */
  public async mentorFollowUp(params: {
    question: string;
    previousAnalysis?: ErrorAnalysisResult;
    history?: ChatHistoryTurn[];
  }): Promise<{ reply: string; model: string }> {
    const contents = [
      ...(params.previousAnalysis
        ? [
            {
              role: 'user' as const,
              parts: [
                {
                  text: `Initial analyzed error: ${params.previousAnalysis.errorTitle} (${params.previousAnalysis.errorCategory}). Explanation: ${params.previousAnalysis.errorExplanation}`,
                },
              ],
            },
            {
              role: 'model' as const,
              parts: [
                {
                  text: 'Understood. I will keep this troubleshooting context in mind for your follow-up questions.',
                },
              ],
            },
          ]
        : []),
      ...(params.history || []).slice(-12).map((turn) => ({
        role: turn.role === 'assistant' ? ('model' as const) : ('user' as const),
        parts: [{ text: turn.content }],
      })),
      { role: 'user' as const, parts: [{ text: params.question }] },
    ];

    const reply = await this.runWithRetry(ERROR_MENTOR_FOLLOWUP_INSTRUCTION, async (model) => {
      const result = await model.generateContent({ contents });
      return result.response.text();
    });

    return { reply, model: env.geminiModel };
  }

  /**
   * AI Chat general-purpose conversation (Authentication required at route layer).
   */
  public async chat(params: {
    message: string;
    history?: ChatHistoryTurn[];
    attachments?: GeminiAttachment[];
  }): Promise<{ reply: string; model: string }> {
    const contents = [
      ...(params.history || []).slice(-20).map((turn) => ({
        role: turn.role === 'assistant' ? ('model' as const) : ('user' as const),
        parts: [{ text: turn.content }],
      })),
      {
        role: 'user' as const,
        parts: this.buildParts(params.message, params.attachments),
      },
    ];

    const reply = await this.runWithRetry(AI_CHAT_SYSTEM_INSTRUCTION, async (model) => {
      const result = await model.generateContent({ contents });
      return result.response.text();
    });

    return { reply, model: env.geminiModel };
  }

  public getStatus() {
    return {
      configured: isGeminiConfigured(),
      model: env.geminiModel,
    };
  }
}

export const geminiService = new SharedGeminiService();
