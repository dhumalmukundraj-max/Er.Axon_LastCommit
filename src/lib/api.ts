import type {
  BackendHealth,
  ChatConversation,
  ChatMessage,
  ErrorAnalysisResult,
  GroupMember,
  GroupMessage,
  TeamGroup,
  UserProfile,
} from '@/types';

const API_BASE = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:4000').replace(/\/$/, '');

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  accessToken?: string | null
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      'Unable to connect to the Er.AXON backend server. Ensure it is running on port 4000.',
      0,
      'NETWORK_ERROR'
    );
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(
      data.error || `Request failed with status ${response.status}`,
      response.status,
      data.code
    );
  }
  return data as T;
}

export const api = {
  getApiBase: () => API_BASE,

  health: () => request<BackendHealth>('/api/health'),

  // PUBLIC: Error Mentor (No login required)
  analyzeError: (payload: {
    errorText: string;
    context?: string;
    ocrConfidence?: number;
    imageBase64?: string;
    imageMimeType?: string;
  }) =>
    request<{ analysis: ErrorAnalysisResult; model: string; analyzedAt: string }>(
      '/api/mentor/analyze',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  mentorFollowUp: (payload: {
    question: string;
    previousAnalysis?: ErrorAnalysisResult;
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  }) =>
    request<{ reply: string; model: string; createdAt: string }>('/api/mentor/followup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // PROTECTED: Profile
  getProfile: (token: string) =>
    request<{ profile: UserProfile }>('/api/profile', {}, token),

  updateProfile: (
    token: string,
    payload: { display_name?: string; bio?: string; role_title?: string }
  ) =>
    request<{ profile: UserProfile }>(
      '/api/profile',
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
      token
    ),

  // PROTECTED: AI Chat
  listConversations: (token: string, search?: string) =>
    request<{ conversations: ChatConversation[] }>(
      `/api/chat/conversations${search ? `?q=${encodeURIComponent(search)}` : ''}`,
      {},
      token
    ),

  createConversation: (token: string, title = 'New Conversation') =>
    request<{ conversation: ChatConversation }>(
      '/api/chat/conversations',
      {
        method: 'POST',
        body: JSON.stringify({ title }),
      },
      token
    ),

  renameConversation: (token: string, id: string, title: string) =>
    request<{ conversation: ChatConversation }>(
      `/api/chat/conversations/${id}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ title }),
      },
      token
    ),

  deleteConversation: (token: string, id: string) =>
    request<{ deleted: boolean }>(
      `/api/chat/conversations/${id}`,
      { method: 'DELETE' },
      token
    ),

  getMessages: (token: string, conversationId: string) =>
    request<{ messages: ChatMessage[] }>(
      `/api/chat/conversations/${conversationId}/messages`,
      {},
      token
    ),

  sendChatMessage: (
    token: string,
    conversationId: string,
    message: string,
    attachment?: File | null
  ) => {
    const formData = new FormData();
    formData.append('message', message);
    if (attachment) {
      formData.append('attachment', attachment);
    }
    return request<{ userMessage: ChatMessage; assistantMessage: ChatMessage }>(
      `/api/chat/conversations/${conversationId}/messages`,
      {
        method: 'POST',
        body: formData,
      },
      token
    );
  },

  // PROTECTED: Team Collaboration
  listGroups: (token: string) =>
    request<{ groups: TeamGroup[] }>('/api/groups', {}, token),

  createGroup: (token: string, name: string, description = '') =>
    request<{ group: TeamGroup }>(
      '/api/groups',
      {
        method: 'POST',
        body: JSON.stringify({ name, description }),
      },
      token
    ),

  joinGroup: (token: string, inviteCode: string) =>
    request<{ group: TeamGroup; alreadyMember: boolean }>(
      '/api/groups/join',
      {
        method: 'POST',
        body: JSON.stringify({ inviteCode }),
      },
      token
    ),

  regenerateInviteCode: (token: string, groupId: string) =>
    request<{ inviteCode: string }>(
      `/api/groups/${groupId}/invite-code`,
      { method: 'POST' },
      token
    ),

  getGroupMembers: (token: string, groupId: string) =>
    request<{ members: GroupMember[] }>(`/api/groups/${groupId}/members`, {}, token),

  removeGroupMember: (token: string, groupId: string, memberUserId: string) =>
    request<{ removed: boolean; leftGroup: boolean }>(
      `/api/groups/${groupId}/members/${memberUserId}`,
      { method: 'DELETE' },
      token
    ),

  getGroupMessages: (token: string, groupId: string) =>
    request<{ messages: GroupMessage[] }>(`/api/groups/${groupId}/messages`, {}, token),

  postGroupMessage: (
    token: string,
    groupId: string,
    payload: { content: string; messageType?: 'text' | 'code' | 'system'; codeLanguage?: string }
  ) =>
    request<{ message: GroupMessage }>(
      `/api/groups/${groupId}/messages`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    ),

  uploadGroupFile: (token: string, groupId: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return request<{ message: GroupMessage }>(
      `/api/groups/${groupId}/files`,
      {
        method: 'POST',
        body: formData,
      },
      token
    );
  },
};
