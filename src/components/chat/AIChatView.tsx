import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Edit3,
  Loader2,
  MessageSquarePlus,
  Paperclip,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import type { ChatConversation, ChatMessage } from '@/types';
import { AuthGate } from '@/components/common/AuthGate';
import { MarkdownRenderer } from '@/components/common/MarkdownRenderer';

export function AIChatView({ onOpenAuth }: { onOpenAuth: () => void }) {
  const { user, accessToken } = useAuth();
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [search, setSearch] = useState('');
  const [loadingConvs, setLoadingConvs] = useState(false);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [sending, setSending] = useState(false);

  const [input, setInput] = useState('');
  const [attachment, setAttachment] = useState<File | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const loadConversations = useCallback(async (q?: string) => {
    if (!accessToken) return;
    setLoadingConvs(true);
    try {
      const res = await api.listConversations(accessToken, q);
      setConversations(res.conversations);
    } catch (err) {
      toast.error('Failed to load chats', err instanceof Error ? err.message : undefined);
    } finally {
      setLoadingConvs(false);
    }
  }, [accessToken]);

  useEffect(() => {
    if (user && accessToken) {
      void loadConversations(search);
    }
  }, [user, accessToken, search]);

  useEffect(() => {
    if (!accessToken || !activeConvId) {
      setMessages([]);
      return;
    }
    setLoadingMsgs(true);
    api
      .getMessages(accessToken, activeConvId)
      .then((res) => setMessages(res.messages))
      .catch((err) => toast.error('Failed to load messages', err.message))
      .finally(() => setLoadingMsgs(false));
  }, [accessToken, activeConvId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending]);

  if (!user || !accessToken) {
    return (
      <AuthGate
        featureName="AI Chat"
        description="Sign in to start multi-conversation Gemini AI chats with full history, code generation, syntax highlighting, and file attachments."
        onOpenAuth={onOpenAuth}
      />
    );
  }

  const handleNewChat = async () => {
    try {
      const res = await api.createConversation(accessToken, 'New Conversation');
      setConversations((prev) => [res.conversation, ...prev]);
      setActiveConvId(res.conversation.id);
      setMessages([]);
    } catch (err) {
      toast.error('Could not create conversation', err instanceof Error ? err.message : undefined);
    }
  };

  const handleRename = async (id: string) => {
    const title = editingTitle.trim();
    if (!title) {
      setEditingId(null);
      return;
    }
    try {
      const res = await api.renameConversation(accessToken, id, title);
      setConversations((prev) => prev.map((c) => (c.id === id ? res.conversation : c)));
      setEditingId(null);
      toast.success('Renamed conversation');
    } catch (err) {
      toast.error('Rename failed', err instanceof Error ? err.message : undefined);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteConversation(accessToken, id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConvId === id) {
        setActiveConvId(null);
        setMessages([]);
      }
      toast.info('Conversation deleted');
    } catch (err) {
      toast.error('Delete failed', err instanceof Error ? err.message : undefined);
    }
  };

  const handleSend = async () => {
    const trimmed = input.trim();
    if ((!trimmed && !attachment) || sending) return;

    setSending(true);
    try {
      let targetId = activeConvId;
      if (!targetId) {
        const created = await api.createConversation(
          accessToken,
          trimmed.slice(0, 48) || 'New Conversation'
        );
        targetId = created.conversation.id;
        setConversations((prev) => [created.conversation, ...prev]);
        setActiveConvId(targetId);
      }

      const fileToSend = attachment;
      setInput('');
      setAttachment(null);

      const res = await api.sendChatMessage(accessToken, targetId, trimmed, fileToSend);
      setMessages((prev) => [...prev, res.userMessage, res.assistantMessage]);
      void loadConversations(search);
    } catch (err) {
      toast.error('Message failed', err instanceof Error ? err.message : undefined);
      setInput(trimmed);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex h-full overflow-hidden">
      {/* Conversations Sidebar */}
      <aside className="flex w-64 shrink-0 flex-col border-r border-white/[0.07] bg-[#080c14]/70">
        <div className="p-3 border-b border-white/[0.06] space-y-2.5">
          <button
            onClick={() => void handleNewChat()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500/20 to-blue-600/20 border border-cyan-500/35 py-2 text-xs font-semibold text-cyan-200 hover:from-cyan-500/30 hover:to-blue-600/30 transition-all"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            New Chat
          </button>

          <div className="relative">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search chat history..."
              className="w-full rounded-lg border border-white/10 bg-black/30 py-1.5 pl-8 pr-2.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-cyan-500/50 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {loadingConvs ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-cyan-400" />
            </div>
          ) : conversations.length === 0 ? (
            <p className="px-3 py-8 text-center text-xs text-slate-500">
              No conversations yet. Start a new chat!
            </p>
          ) : (
            conversations.map((conv) => {
              const isActive = conv.id === activeConvId;
              return (
                <div
                  key={conv.id}
                  onClick={() => setActiveConvId(conv.id)}
                  className={`group flex items-center gap-1.5 rounded-xl px-2.5 py-2 cursor-pointer border transition-all ${
                    isActive
                      ? 'border-cyan-500/30 bg-cyan-500/10 text-white'
                      : 'border-transparent hover:bg-white/[0.04] text-slate-300'
                  }`}
                >
                  {editingId === conv.id ? (
                    <div
                      className="flex flex-1 items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        autoFocus
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') void handleRename(conv.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        className="flex-1 rounded bg-black/50 px-1.5 py-0.5 text-xs text-white border border-cyan-500/50 focus:outline-none"
                      />
                      <button
                        onClick={() => void handleRename(conv.id)}
                        className="p-0.5 text-emerald-400 hover:text-emerald-300"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="flex-1 truncate text-xs font-medium">{conv.title}</span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingId(conv.id);
                          setEditingTitle(conv.title);
                        }}
                        className="opacity-0 group-hover:opacity-100 rounded p-1 text-slate-500 hover:text-cyan-300"
                        title="Rename"
                      >
                        <Edit3 className="h-3 w-3" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDelete(conv.id);
                        }}
                        className="opacity-0 group-hover:opacity-100 rounded p-1 text-slate-500 hover:text-rose-300"
                        title="Delete"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Main Chat Pane */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex items-center justify-between border-b border-white/[0.07] px-6 py-3.5 bg-[#080c14]/50">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-cyan-400" />
            <div>
              <h1 className="text-sm font-semibold text-white">
                {conversations.find((c) => c.id === activeConvId)?.title || 'Er.AXON AI Chat'}
              </h1>
              <p className="text-[11px] text-slate-400">
                Shared Google Gemini service • Coding, debugging & general Q&A
              </p>
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {loadingMsgs ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-cyan-400" />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center max-w-md mx-auto">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-500/15 border border-cyan-500/30 mb-4">
                <Sparkles className="h-6 w-6 text-cyan-300" />
              </div>
              <h2 className="text-base font-semibold text-white">Ask Er.AXON anything</h2>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                Generate code, debug stack traces, attach screenshots or logs, or brainstorm architecture ideas.
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-br from-cyan-500/20 to-blue-600/20 border border-cyan-500/30 text-white'
                      : 'glass-card text-slate-100'
                  }`}
                >
                  {msg.metadata?.attachment && (
                    <div className="mb-2 inline-flex items-center gap-1.5 rounded-lg bg-black/30 px-2.5 py-1 text-[11px] text-cyan-200 border border-white/10">
                      <Paperclip className="h-3 w-3" />
                      {msg.metadata.attachment.fileName}
                    </div>
                  )}
                  {msg.role === 'assistant' ? (
                    <MarkdownRenderer content={msg.content} />
                  ) : (
                    <p className="whitespace-pre-wrap text-xs leading-relaxed">{msg.content}</p>
                  )}
                  <p className="mt-1.5 text-[10px] text-slate-500">
                    {new Date(msg.created_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
              </div>
            ))
          )}

          {sending && (
            <div className="flex justify-start">
              <div className="glass-card inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-xs text-cyan-200">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
                Er.AXON is thinking...
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Composer */}
        <div className="border-t border-white/[0.07] p-4 bg-[#080c14]/70">
          {attachment && (
            <div className="mb-2.5 inline-flex items-center gap-2 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs text-cyan-200">
              <Paperclip className="h-3.5 w-3.5" />
              <span className="max-w-[240px] truncate">{attachment.name}</span>
              <button onClick={() => setAttachment(null)} className="hover:text-white">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-end gap-2">
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setAttachment(f);
                e.target.value = '';
              }}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/10 hover:text-cyan-300 transition-colors"
              title="Attach image or code file"
            >
              <Paperclip className="h-4 w-4" />
            </button>

            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend();
                }
              }}
              rows={1}
              placeholder="Message Er.AXON AI Chat... (Enter to send, Shift+Enter for new line)"
              className="flex-1 max-h-36 rounded-xl border border-white/10 bg-[#05080f] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-500/50 focus:outline-none resize-none"
            />

            <button
              onClick={() => void handleSend()}
              disabled={sending || (!input.trim() && !attachment)}
              className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 text-xs font-semibold text-white shadow-axon-glow hover:from-cyan-400 hover:to-blue-500 disabled:opacity-50"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
