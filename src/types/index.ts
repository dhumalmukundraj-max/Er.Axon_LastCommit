export type AppView =
  | 'dashboard'
  | 'mentor'
  | 'chat'
  | 'team'
  | 'settings'
  | 'about';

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

export interface MentorFollowUpMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface LocalMentorSession {
  id: string;
  title: string;
  inputText: string;
  screenshotPreview?: string;
  ocrConfidence?: number;
  analysis: ErrorAnalysisResult;
  followUps: MentorFollowUpMessage[];
  model?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  display_name: string;
  avatar_url?: string | null;
  bio?: string;
  role_title?: string;
  created_at?: string;
  updated_at?: string;
}

export interface ChatConversation {
  id: string;
  title: string;
  module: string;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  metadata?: {
    model?: string;
    attachment?: {
      fileName: string;
      mimeType: string;
      sizeBytes: number;
    };
  };
  created_at: string;
}

export interface TeamGroup {
  id: string;
  name: string;
  description: string;
  invite_code: string;
  created_by: string;
  myRole: 'admin' | 'member';
  created_at: string;
  updated_at?: string;
  joinedAt?: string;
}

export interface GroupMember {
  id: string;
  role: 'admin' | 'member';
  joined_at: string;
  user_id: string;
  profiles?: UserProfile;
}

export interface GroupMessage {
  id: string;
  group_id: string;
  user_id: string;
  content: string;
  message_type: 'text' | 'code' | 'file' | 'system';
  code_language?: string | null;
  metadata?: {
    fileName?: string;
    mimeType?: string;
    sizeBytes?: number;
    downloadUrl?: string | null;
    storagePath?: string;
  };
  created_at: string;
  profiles?: UserProfile;
}

export interface BackendHealth {
  status: string;
  service: string;
  version: string;
  timestamp: string;
  ai: {
    configured: boolean;
    model: string;
  };
  supabase: {
    configured: boolean;
  };
}

export interface CaptureSource {
  id: string;
  name: string;
  type: 'screen' | 'window';
  thumbnailDataUrl: string;
  appIconDataUrl: string | null;
}
