export type SeverityLevel = 'low' | 'medium' | 'high' | 'critical';
export type ConfidenceLevel = 'low' | 'medium' | 'high';
export type CommandSafety = 'safe' | 'caution' | 'admin-required';

export interface SuggestedCommand {
  command: string;
  shell: 'cmd' | 'powershell';
  explanation: string;
  safety: CommandSafety;
  requiresAdmin: boolean;
}

export interface ErrorAnalysisResult {
  errorTitle: string;
  errorCategory: string;
  errorExplanation: string;
  possibleCauses: string[];
  severityLevel: SeverityLevel;
  confidenceLevel: ConfidenceLevel;
  confidenceNotes: string;
  recommendedSolutions: string[];
  stepByStepInstructions: string[];
  commands: SuggestedCommand[];
  preventionTips: string[];
  insufficientEvidence: boolean;
}

export interface GeminiAttachment {
  mimeType: string;
  base64Data: string;
  fileName?: string;
}

export interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}
