import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest, getUserDb, requireAuth } from '../middleware/auth';
import { sanitizeFileName, uploadMiddleware } from '../middleware/upload';

const router = Router();
router.use(requireAuth);

function generateInviteCode(): string {
  return `AXON-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

const createGroupSchema = z.object({
  name: z.string().trim().min(2, 'Group name must be at least 2 characters.').max(80),
  description: z.string().trim().max(400).optional().default(''),
});

const joinGroupSchema = z.object({
  inviteCode: z.string().trim().min(4).max(32),
});

const postGroupMessageSchema = z.object({
  content: z.string().trim().min(1).max(20000),
  messageType: z.enum(['text', 'code', 'file', 'system']).optional().default('text'),
  codeLanguage: z.string().max(40).optional(),
});

// List groups the authenticated user belongs to
router.get('/', async (req: AuthenticatedRequest, res) => {
  try {
    const db = getUserDb(req);
    const { data, error } = await db
      .from('group_members')
      .select(`
        role,
        joined_at,
        groups (
          id,
          name,
          description,
          invite_code,
          created_by,
          created_at,
          updated_at
        )
      `)
      .eq('user_id', req.user!.id)
      .order('joined_at', { ascending: false });

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    const groups = (data || [])
      .filter((row) => row.groups)
      .map((row) => {
        const groupObj = Array.isArray(row.groups) ? row.groups[0] : row.groups;
        return {
          ...(groupObj as Record<string, unknown>),
          myRole: row.role,
          joinedAt: row.joined_at,
        };
      });

    res.json({ groups });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load groups.' });
  }
});

// Create a new group
router.post('/', async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = createGroupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid group details.',
      });
      return;
    }

    const db = getUserDb(req);
    const inviteCode = generateInviteCode();

    const { data: group, error: groupErr } = await db
      .from('groups')
      .insert({
        name: parsed.data.name,
        description: parsed.data.description,
        invite_code: inviteCode,
        created_by: req.user!.id,
      })
      .select('*')
      .single();

    if (groupErr || !group) {
      res.status(500).json({ error: groupErr?.message || 'Failed to create group.' });
      return;
    }

    const { error: memberErr } = await db.from('group_members').insert({
      group_id: group.id,
      user_id: req.user!.id,
      role: 'admin',
    });

    if (memberErr) {
      res.status(500).json({ error: memberErr.message });
      return;
    }

    await db.from('group_messages').insert({
      group_id: group.id,
      user_id: req.user!.id,
      content: `Team "${group.name}" was created. Share invite code ${group.invite_code} to collaborate.`,
      message_type: 'system',
    });

    res.status(201).json({ group: { ...group, myRole: 'admin' } });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create group.' });
  }
});

// Join an existing group using invite code
router.post('/join', async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = joinGroupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter a valid invite code.' });
      return;
    }

    const code = parsed.data.inviteCode.toUpperCase();
    const db = getUserDb(req);

    // Note: RLS hides non-member groups from user-scoped select, so look up invite code carefully
    const { getAdminSupabaseClient } = await import('../services/supabase');
    const adminDb = getAdminSupabaseClient();

    const { data: group, error: findErr } = await adminDb
      .from('groups')
      .select('id, name, description, invite_code, created_by, created_at')
      .eq('invite_code', code)
      .single();

    if (findErr || !group) {
      res.status(404).json({ error: 'No team found with that invite code.' });
      return;
    }

    const { data: existing } = await db
      .from('group_members')
      .select('id, role')
      .eq('group_id', group.id)
      .eq('user_id', req.user!.id)
      .maybeSingle();

    if (existing) {
      res.json({ group: { ...group, myRole: existing.role }, alreadyMember: true });
      return;
    }

    const { error: joinErr } = await db.from('group_members').insert({
      group_id: group.id,
      user_id: req.user!.id,
      role: 'member',
    });

    if (joinErr) {
      res.status(500).json({ error: joinErr.message });
      return;
    }

    res.status(201).json({ group: { ...group, myRole: 'member' }, alreadyMember: false });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to join team.' });
  }
});

// Regenerate invite code (Admin only)
router.post('/:groupId/invite-code', async (req: AuthenticatedRequest, res) => {
  try {
    const db = getUserDb(req);
    const groupId = req.params.groupId;

    const { data: member } = await db
      .from('group_members')
      .select('role')
      .eq('group_id', groupId)
      .eq('user_id', req.user!.id)
      .single();

    if (!member || member.role !== 'admin') {
      res.status(403).json({ error: 'Only group admins can regenerate invite codes.' });
      return;
    }

    const newCode = generateInviteCode();
    const { data, error } = await db
      .from('groups')
      .update({ invite_code: newCode })
      .eq('id', groupId)
      .select('id, invite_code')
      .single();

    if (error || !data) {
      res.status(500).json({ error: error?.message || 'Failed to regenerate invite code.' });
      return;
    }

    res.json({ inviteCode: data.invite_code });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to regenerate invite code.' });
  }
});

// Get group members
router.get('/:groupId/members', async (req: AuthenticatedRequest, res) => {
  try {
    const db = getUserDb(req);
    const { data, error } = await db
      .from('group_members')
      .select(`
        id,
        role,
        joined_at,
        user_id,
        profiles (
          id,
          email,
          display_name,
          avatar_url,
          role_title,
          bio
        )
      `)
      .eq('group_id', req.params.groupId)
      .order('joined_at', { ascending: true });

    if (error) {
      res.status(403).json({ error: 'Access denied or failed to load members.' });
      return;
    }

    res.json({ members: data || [] });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load members.' });
  }
});

// Remove member (Admin only) or leave group (self)
router.delete('/:groupId/members/:memberUserId', async (req: AuthenticatedRequest, res) => {
  try {
    const db = getUserDb(req);
    const { groupId, memberUserId } = req.params;
    const isSelf = memberUserId === req.user!.id;

    if (!isSelf) {
      const { data: myMembership } = await db
        .from('group_members')
        .select('role')
        .eq('group_id', groupId)
        .eq('user_id', req.user!.id)
        .single();

      if (!myMembership || myMembership.role !== 'admin') {
        res.status(403).json({ error: 'Only group admins can remove other members.' });
        return;
      }
    }

    const { error } = await db
      .from('group_members')
      .delete()
      .eq('group_id', groupId)
      .eq('user_id', memberUserId);

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    res.json({ removed: true, leftGroup: isSelf });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update membership.' });
  }
});

// Get group messages
router.get('/:groupId/messages', async (req: AuthenticatedRequest, res) => {
  try {
    const db = getUserDb(req);
    const { data, error } = await db
      .from('group_messages')
      .select(`
        id,
        group_id,
        user_id,
        content,
        message_type,
        code_language,
        metadata,
        created_at,
        profiles (
          id,
          display_name,
          email,
          avatar_url,
          role_title
        )
      `)
      .eq('group_id', req.params.groupId)
      .order('created_at', { ascending: true })
      .limit(200);

    if (error) {
      res.status(403).json({ error: 'Access denied or failed to load messages.' });
      return;
    }

    res.json({ messages: data || [] });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load messages.' });
  }
});

// Post message to group
router.post('/:groupId/messages', async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = postGroupMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Message cannot be empty.' });
      return;
    }

    const db = getUserDb(req);
    const { data, error } = await db
      .from('group_messages')
      .insert({
        group_id: req.params.groupId,
        user_id: req.user!.id,
        content: parsed.data.content,
        message_type: parsed.data.messageType,
        code_language: parsed.data.codeLanguage || null,
      })
      .select(`
        id,
        group_id,
        user_id,
        content,
        message_type,
        code_language,
        metadata,
        created_at,
        profiles (
          id,
          display_name,
          email,
          avatar_url,
          role_title
        )
      `)
      .single();

    if (error || !data) {
      res.status(403).json({ error: error?.message || 'Unable to send message to this team.' });
      return;
    }

    res.status(201).json({ message: data });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to post message.' });
  }
});

// Share a file to a group
router.post(
  '/:groupId/files',
  uploadMiddleware.single('file'),
  async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'Please select a file to share.' });
        return;
      }

      const db = getUserDb(req);
      const groupId = req.params.groupId;
      const safeName = sanitizeFileName(req.file.originalname);
      const storagePath = `${req.user!.id}/groups/${groupId}/${Date.now()}-${safeName}`;

      const { error: uploadErr } = await db.storage
        .from('er-axon-files')
        .upload(storagePath, req.file.buffer, {
          contentType: req.file.mimetype,
          upsert: false,
        });

      if (uploadErr) {
        res.status(500).json({
          error: `File upload failed: ${uploadErr.message}. Ensure the 'er-axon-files' storage bucket migration was applied.`,
        });
        return;
      }

      const { data: signed } = await db.storage
        .from('er-axon-files')
        .createSignedUrl(storagePath, 60 * 60 * 24 * 7);

      const { data: message, error: msgErr } = await db
        .from('group_messages')
        .insert({
          group_id: groupId,
          user_id: req.user!.id,
          content: safeName,
          message_type: 'file',
          metadata: {
            fileName: safeName,
            mimeType: req.file.mimetype,
            sizeBytes: req.file.size,
            storagePath,
            downloadUrl: signed?.signedUrl || null,
          },
        })
        .select(`
          id,
          group_id,
          user_id,
          content,
          message_type,
          code_language,
          metadata,
          created_at,
          profiles (
            id,
            display_name,
            email,
            avatar_url,
            role_title
          )
        `)
        .single();

      if (msgErr || !message) {
        res.status(500).json({ error: msgErr?.message || 'Failed to record shared file.' });
        return;
      }

      await db.from('attachments').insert({
        owner_id: req.user!.id,
        group_id: groupId,
        group_message_id: message.id,
        file_name: safeName,
        mime_type: req.file.mimetype,
        size_bytes: req.file.size,
        storage_path: storagePath,
        public_url: signed?.signedUrl || null,
      });

      res.status(201).json({ message });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to upload file.' });
    }
  }
);

export default router;
