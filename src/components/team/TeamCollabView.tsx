import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  Loader2,
  LogOut,
  Paperclip,
  Plus,
  RefreshCw,
  Send,
  Shield,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import type { GroupMember, GroupMessage, TeamGroup } from '@/types';
import { AuthGate } from '@/components/common/AuthGate';
import { MarkdownRenderer } from '@/components/common/MarkdownRenderer';

export function TeamCollabView({ onOpenAuth }: { onOpenAuth: () => void }) {
  const { user, accessToken } = useAuth();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const [groups, setGroups] = useState<TeamGroup[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [showMembers, setShowMembers] = useState(true);

  const [loadingGroups, setLoadingGroups] = useState(false);
  const [loadingRoom, setLoadingRoom] = useState(false);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [inviteInput, setInviteInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [messageInput, setMessageInput] = useState('');
  const [isCodeMode, setIsCodeMode] = useState(false);
  const [codeLang, setCodeLang] = useState('typescript');
  const [copiedCode, setCopiedCode] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);

  const activeGroup = groups.find((g) => g.id === activeGroupId) || null;

  const loadGroups = useCallback(async () => {
    if (!accessToken) return;
    setLoadingGroups(true);
    try {
      const res = await api.listGroups(accessToken);
      setGroups(res.groups);
      if (!activeGroupId && res.groups.length > 0) {
        setActiveGroupId(res.groups[0].id);
      }
    } catch (err) {
      toast.error('Failed to load teams', err instanceof Error ? err.message : undefined);
    } finally {
      setLoadingGroups(false);
    }
  }, [accessToken, activeGroupId]);

  useEffect(() => {
    if (user && accessToken) {
      void loadGroups();
    }
  }, [user, accessToken]);

  const loadRoomData = useCallback(async (groupId: string) => {
    if (!accessToken) return;
    setLoadingRoom(true);
    try {
      const [msgRes, memRes] = await Promise.all([
        api.getGroupMessages(accessToken, groupId),
        api.getGroupMembers(accessToken, groupId),
      ]);
      setMessages(msgRes.messages);
      setMembers(memRes.members);
    } catch (err) {
      toast.error('Failed to load team channel', err instanceof Error ? err.message : undefined);
    } finally {
      setLoadingRoom(false);
    }
  }, [accessToken]);

  // Load room data & subscribe to Supabase Realtime updates
  useEffect(() => {
    if (!activeGroupId || !accessToken) return;
    void loadRoomData(activeGroupId);

    if (!supabase) return;
    const channel = supabase
      .channel(`er-axon-group-${activeGroupId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'group_messages',
          filter: `group_id=eq.${activeGroupId}`,
        },
        () => {
          void api
            .getGroupMessages(accessToken, activeGroupId)
            .then((r) => setMessages(r.messages))
            .catch(() => {});
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'group_members',
          filter: `group_id=eq.${activeGroupId}`,
        },
        () => {
          void api
            .getGroupMembers(accessToken, activeGroupId)
            .then((r) => setMembers(r.members))
            .catch(() => {});
        }
      )
      .subscribe();

    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [activeGroupId, accessToken, loadRoomData]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  if (!user || !accessToken) {
    return (
      <AuthGate
        featureName="Team Collaboration"
        description="Sign in to create or join engineering teams, share invite codes, post code snippets and files, and collaborate in real time."
        onOpenAuth={onOpenAuth}
      />
    );
  }

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.createGroup(accessToken, groupName, groupDesc);
      setGroups((prev) => [res.group, ...prev]);
      setActiveGroupId(res.group.id);
      setShowCreateModal(false);
      setGroupName('');
      setGroupDesc('');
      toast.success('Team created', `Invite code: ${res.group.invite_code}`);
    } catch (err) {
      toast.error('Failed to create team', err instanceof Error ? err.message : undefined);
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoinGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.joinGroup(accessToken, inviteInput.trim());
      if (!res.alreadyMember) {
        setGroups((prev) => [res.group, ...prev]);
      }
      setActiveGroupId(res.group.id);
      setShowJoinModal(false);
      setInviteInput('');
      toast.success(
        res.alreadyMember ? 'Already a member' : 'Joined team!',
        res.group.name
      );
    } catch (err) {
      toast.error('Could not join team', err instanceof Error ? err.message : undefined);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendMessage = async () => {
    if (!activeGroupId || !messageInput.trim()) return;
    const content = messageInput.trim();
    setMessageInput('');
    try {
      const res = await api.postGroupMessage(accessToken, activeGroupId, {
        content,
        messageType: isCodeMode ? 'code' : 'text',
        codeLanguage: isCodeMode ? codeLang : undefined,
      });
      setMessages((prev) => {
        if (prev.some((m) => m.id === res.message.id)) return prev;
        return [...prev, res.message];
      });
      setIsCodeMode(false);
    } catch (err) {
      toast.error('Failed to send message', err instanceof Error ? err.message : undefined);
      setMessageInput(content);
    }
  };

  const handleShareFile = async (file: File) => {
    if (!activeGroupId) return;
    setUploadingFile(true);
    try {
      const res = await api.uploadGroupFile(accessToken, activeGroupId, file);
      setMessages((prev) => [...prev, res.message]);
      toast.success('File shared', file.name);
    } catch (err) {
      toast.error('Upload failed', err instanceof Error ? err.message : undefined);
    } finally {
      setUploadingFile(false);
    }
  };

  const handleCopyInvite = async () => {
    if (!activeGroup) return;
    await navigator.clipboard.writeText(activeGroup.invite_code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
    toast.success('Invite code copied', activeGroup.invite_code);
  };

  const handleRegenerateInvite = async () => {
    if (!activeGroup) return;
    try {
      const res = await api.regenerateInviteCode(accessToken, activeGroup.id);
      setGroups((prev) =>
        prev.map((g) => (g.id === activeGroup.id ? { ...g, invite_code: res.inviteCode } : g))
      );
      toast.success('New invite code generated', res.inviteCode);
    } catch (err) {
      toast.error('Action failed', err instanceof Error ? err.message : undefined);
    }
  };

  const handleRemoveMember = async (memberUserId: string, isSelf: boolean) => {
    if (!activeGroup) return;
    try {
      await api.removeGroupMember(accessToken, activeGroup.id, memberUserId);
      if (isSelf) {
        setGroups((prev) => prev.filter((g) => g.id !== activeGroup.id));
        setActiveGroupId(null);
        setMembers([]);
        setMessages([]);
        toast.info('You left the team');
      } else {
        setMembers((prev) => prev.filter((m) => m.user_id !== memberUserId));
        toast.info('Member removed');
      }
    } catch (err) {
      toast.error('Failed to update members', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="flex h-full overflow-hidden">
      {/* Teams Sidebar */}
      <aside className="flex w-60 shrink-0 flex-col border-r border-white/[0.07] bg-[#080c14]/70">
        <div className="p-3 border-b border-white/[0.06] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-cyan-400" />
              Your Teams
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 py-1.5 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/25"
            >
              <Plus className="h-3 w-3" />
              Create
            </button>
            <button
              onClick={() => setShowJoinModal(true)}
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-white/[0.05] border border-white/10 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-white/10"
            >
              <UserPlus className="h-3 w-3" />
              Join
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {loadingGroups ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-cyan-400" />
            </div>
          ) : groups.length === 0 ? (
            <p className="px-3 py-8 text-center text-xs text-slate-500">
              No teams yet. Create a team or join with an invite code.
            </p>
          ) : (
            groups.map((g) => (
              <button
                key={g.id}
                onClick={() => setActiveGroupId(g.id)}
                className={`flex w-full flex-col rounded-xl px-3 py-2.5 text-left border transition-all ${
                  g.id === activeGroupId
                    ? 'border-cyan-500/30 bg-cyan-500/10 text-white'
                    : 'border-transparent hover:bg-white/[0.04] text-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-xs font-semibold">{g.name}</span>
                  {g.myRole === 'admin' && (
                    <Shield className="h-3 w-3 shrink-0 text-cyan-400" />
                  )}
                </div>
                <span className="truncate text-[10px] text-slate-500 mt-0.5 font-mono">
                  {g.invite_code}
                </span>
              </button>
            ))
          )}
        </div>
      </aside>

      {/* Main Channel */}
      {!activeGroup ? (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
          <Users className="h-12 w-12 text-slate-700 mb-3" />
          <h2 className="text-base font-semibold text-white">Select or create a team</h2>
          <p className="mt-1 text-xs text-slate-400 max-w-sm">
            Collaborate on Windows errors in real time, share diagnostic logs, and paste syntax-highlighted code fixes.
          </p>
        </div>
      ) : (
        <div className="flex flex-1 overflow-hidden">
          <div className="flex flex-1 flex-col overflow-hidden">
            {/* Group Header */}
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-5 py-3 bg-[#080c14]/50">
              <div>
                <h1 className="text-sm font-semibold text-white">{activeGroup.name}</h1>
                {activeGroup.description && (
                  <p className="text-[11px] text-slate-400">{activeGroup.description}</p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopyInvite}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-mono text-cyan-200 hover:bg-cyan-500/20"
                  title="Copy invite code"
                >
                  {copiedCode ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  {activeGroup.invite_code}
                </button>
                <button
                  onClick={() => setShowMembers((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] transition-colors ${
                    showMembers
                      ? 'border-cyan-500/30 bg-cyan-500/10 text-cyan-200'
                      : 'border-white/10 bg-white/5 text-slate-300'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  {members.length}
                </button>
              </div>
            </header>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
              {loadingRoom ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-cyan-400" />
                </div>
              ) : messages.length === 0 ? (
                <p className="py-12 text-center text-xs text-slate-500">
                  No messages yet. Start collaborating!
                </p>
              ) : (
                messages.map((m) => {
                  const isSystem = m.message_type === 'system';
                  if (isSystem) {
                    return (
                      <div key={m.id} className="text-center text-[11px] text-slate-500 py-1">
                        {m.content}
                      </div>
                    );
                  }
                  const senderName =
                    m.profiles?.display_name || m.profiles?.email?.split('@')[0] || 'Member';
                  const isMe = m.user_id === user.id;

                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                    >
                      <div className="mb-1 flex items-center gap-2 text-[10px] text-slate-400 px-1">
                        <span className="font-medium text-slate-300">{isMe ? 'You' : senderName}</span>
                        <span>
                          {new Date(m.created_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>

                      <div
                        className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs ${
                          isMe
                            ? 'bg-cyan-500/15 border border-cyan-500/30 text-white'
                            : 'glass-card text-slate-100'
                        }`}
                      >
                        {m.message_type === 'code' ? (
                          <MarkdownRenderer
                            content={`\`\`\`${m.code_language || 'text'}\n${m.content}\n\`\`\``}
                          />
                        ) : m.message_type === 'file' ? (
                          <div className="flex items-center gap-3">
                            <Paperclip className="h-4 w-4 text-cyan-400 shrink-0" />
                            <div className="min-w-0">
                              <p className="truncate font-medium">
                                {m.metadata?.fileName || m.content}
                              </p>
                              {m.metadata?.sizeBytes && (
                                <p className="text-[10px] text-slate-400">
                                  {(m.metadata.sizeBytes / 1024).toFixed(1)} KB
                                </p>
                              )}
                            </div>
                            {m.metadata?.downloadUrl && (
                              <a
                                href={m.metadata.downloadUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-cyan-300 hover:bg-cyan-500/20"
                                title="Download file"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </a>
                            )}
                          </div>
                        ) : (
                          <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {/* Composer */}
            <div className="border-t border-white/[0.07] p-3.5 bg-[#080c14]/70 space-y-2">
              {isCodeMode && (
                <div className="flex items-center justify-between gap-2 text-[11px] text-cyan-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Code2 className="h-3.5 w-3.5" />
                    Sharing Code Snippet
                  </span>
                  <select
                    value={codeLang}
                    onChange={(e) => setCodeLang(e.target.value)}
                    className="rounded border border-white/15 bg-black/50 px-2 py-0.5 text-[11px] text-slate-200 focus:outline-none"
                  >
                    <option value="typescript">TypeScript</option>
                    <option value="javascript">JavaScript</option>
                    <option value="powershell">PowerShell</option>
                    <option value="bash">CMD / Bash</option>
                    <option value="python">Python</option>
                    <option value="json">JSON</option>
                  </select>
                </div>
              )}

              <div className="flex items-end gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleShareFile(f);
                    e.target.value = '';
                  }}
                />
                <button
                  onClick={() => fileRef.current?.click()}
                  disabled={uploadingFile}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 hover:text-cyan-300 hover:bg-white/10"
                  title="Share file"
                >
                  {uploadingFile ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Paperclip className="h-4 w-4" />
                  )}
                </button>
                <button
                  onClick={() => setIsCodeMode((v) => !v)}
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                    isCodeMode
                      ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                      : 'border-white/10 bg-white/[0.04] text-slate-300 hover:text-cyan-300'
                  }`}
                  title="Toggle code snippet mode"
                >
                  <Code2 className="h-4 w-4" />
                </button>

                <textarea
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && !isCodeMode) {
                      e.preventDefault();
                      void handleSendMessage();
                    }
                  }}
                  rows={isCodeMode ? 4 : 1}
                  placeholder={isCodeMode ? 'Paste code snippet...' : 'Send a message to your team...'}
                  className={`flex-1 rounded-xl border border-white/10 bg-[#05080f] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-500/50 focus:outline-none resize-none ${
                    isCodeMode ? 'font-mono' : ''
                  }`}
                />

                <button
                  onClick={() => void handleSendMessage()}
                  disabled={!messageInput.trim()}
                  className="flex h-9 items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-3.5 text-xs font-semibold text-white hover:from-cyan-400 hover:to-blue-500 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Members Drawer */}
          {showMembers && (
            <aside className="flex w-60 shrink-0 flex-col border-l border-white/[0.07] bg-[#080c14]/70">
              <div className="p-3.5 border-b border-white/[0.06] flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">
                  Members ({members.length})
                </span>
                {activeGroup.myRole === 'admin' && (
                  <button
                    onClick={() => void handleRegenerateInvite()}
                    className="inline-flex items-center gap-1 text-[10px] text-cyan-400 hover:text-cyan-300"
                    title="Regenerate invite code"
                  >
                    <RefreshCw className="h-3 w-3" />
                    New Code
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {members.map((mem) => {
                  const name =
                    mem.profiles?.display_name || mem.profiles?.email?.split('@')[0] || 'Member';
                  const isSelf = mem.user_id === user.id;
                  return (
                    <div
                      key={mem.id}
                      className="flex items-center gap-2.5 rounded-xl bg-white/[0.03] px-2.5 py-2 border border-white/[0.05]"
                    >
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cyan-500/20 text-[11px] font-bold text-cyan-200">
                        {name[0].toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-slate-100">
                          {name} {isSelf && '(You)'}
                        </p>
                        <p className="truncate text-[10px] text-slate-500 capitalize">
                          {mem.role} • {mem.profiles?.role_title || 'Member'}
                        </p>
                      </div>
                      {activeGroup.myRole === 'admin' && !isSelf && (
                        <button
                          onClick={() => void handleRemoveMember(mem.user_id, false)}
                          className="rounded p-1 text-slate-500 hover:bg-rose-500/20 hover:text-rose-300"
                          title="Remove member"
                        >
                          <UserMinus className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="border-t border-white/[0.06] p-3">
                <button
                  onClick={() => void handleRemoveMember(user.id, true)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 py-1.5 text-xs text-rose-200 hover:bg-rose-500/20 transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Leave Team
                </button>
              </div>
            </aside>
          )}
        </div>
      )}

      {/* Create Team Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleCreateGroup}
            className="glass-panel max-w-sm w-full rounded-2xl p-6 space-y-4 border border-cyan-500/30"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Create a Team</h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              required
              minLength={2}
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="Team name (e.g., Windows Ops)"
              className="w-full rounded-xl border border-white/10 bg-[#05080f] px-3 py-2 text-xs text-white focus:border-cyan-500/50 focus:outline-none"
            />
            <textarea
              rows={2}
              value={groupDesc}
              onChange={(e) => setGroupDesc(e.target.value)}
              placeholder="Short description (optional)"
              className="w-full rounded-xl border border-white/10 bg-[#05080f] px-3 py-2 text-xs text-white focus:border-cyan-500/50 focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              {submitting ? 'Creating...' : 'Create Team'}
            </button>
          </form>
        </div>
      )}

      {/* Join Team Modal */}
      {showJoinModal && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleJoinGroup}
            className="glass-panel max-w-sm w-full rounded-2xl p-6 space-y-4 border border-cyan-500/30"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Join a Team</h3>
              <button
                type="button"
                onClick={() => setShowJoinModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              required
              value={inviteInput}
              onChange={(e) => setInviteInput(e.target.value.toUpperCase())}
              placeholder="Invite code (e.g., AXON-1A2B3C4D)"
              className="w-full rounded-xl border border-white/10 bg-[#05080f] px-3 py-2 font-mono text-xs text-white focus:border-cyan-500/50 focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              {submitting ? 'Joining...' : 'Join Team'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
