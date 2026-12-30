import { Router } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest, getUserDb, requireAuth } from '../middleware/auth';
import { sanitizeFileName, uploadMiddleware } from '../middleware/upload';
import { GeminiServiceError, geminiService } from '../services/gemini';
import type { ChatHistoryTurn, GeminiAttachment } from '../types';

const router = Router();

// All AI Chat routes require authentication
router.use(requireAuth);

const createConversationSchema = z.object({
  title: z.string().trim().min(1).max(120).optional().default('New Conversation'),
});

const renameConversationSchema = z.object({
  title: z.string().trim().min(1).max(120),
});

const sendMessageSchema = z.object({
  message: z.string().max(25000).optional().default(''),
});

// List user's conversations (with optional search)
router.get('/conversations', async (req: AuthenticatedRequest, res) => {
  try {
    const db = getUserDb(req);
    const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    let query = db
      .from('conversations')
      .select('id, title, module, created_at, updated_at')
      .eq('user_id', req.user!.id)
      .eq('module', 'chat')
      .order('updated_at', { ascending: false });

    if (search) {
      query = query.ilike('title', `%${search}%`);
    }

    const { data, error } = await query;
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    res.json({ conversations: data || [] });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load conversations.' });
  }
});

// Create a new conversation
router.post('/conversations', async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = createConversationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid conversation title.' });
      return;
    }

    const db = getUserDb(req);
    const { data, error } = await db
      .from('conversations')
      .insert({
        user_id: req.user!.id,
        title: parsed.data.title,
        module: 'chat',
      })
      .select('id, title, module, created_at, updated_at')
      .single();

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    res.status(201).json({ conversation: data });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create conversation.' });
  }
});

// Rename a conversation
router.patch('/conversations/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = renameConversationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Title must be between 1 and 120 characters.' });
      return;
    }

    const db = getUserDb(req);
    const { data, error } = await db
      .from('conversations')
      .update({ title: parsed.data.title })
      .eq('id', req.params.id)
      .eq('user_id', req.user!.id)
      .select('id, title, module, created_at, updated_at')
      .single();

    if (error || !data) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }

    res.json({ conversation: data });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to rename conversation.' });
  }
});

// Delete a conversation
router.delete('/conversations/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const db = getUserDb(req);
    const { error } = await db
      .from('conversations')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', req.user!.id);

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to delete conversation.' });
  }
});

// Get messages inside a conversation
router.get('/conversations/:id/messages', async (req: AuthenticatedRequest, res) => {
  try {
    const db = getUserDb(req);
    const { data: conv } = await db
      .from('conversations')
      .select('id')
      .eq('id', req.params.id)
      .eq('user_id', req.user!.id)
      .single();

    if (!conv) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }

    const { data, error } = await db
      .from('messages')
      .select('id, conversation_id, role, content, metadata, created_at')
      .eq('conversation_id', req.params.id)
      .order('created_at', { ascending: true });

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    res.json({ messages: data || [] });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load messages.' });
  }
});

// Send a message (with optional file/image attachment) and get Gemini reply
router.post(
  '/conversations/:id/messages',
  uploadMiddleware.single('attachment'),
  async (req: AuthenticatedRequest, res) => {
    try {
      const parsed = sendMessageSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid message payload.' });
        return;
      }

      const content = parsed.data.message.trim();
      const file = req.file;
      if (!content && !file) {
        res.status(400).json({ error: 'Please enter a message or attach a file.' });
        return;
      }

      const db = getUserDb(req);
      const conversationId = req.params.id;

      // Verify ownership
      const { data: conv, error: convErr } = await db
        .from('conversations')
        .select('id, title')
        .eq('id', conversationId)
        .eq('user_id', req.user!.id)
        .single();

      if (convErr || !conv) {
        res.status(404).json({ error: 'Conversation not found.' });
        return;
      }

      // Fetch recent history for context
      const { data: existingMsgs } = await db
        .from('messages')
        .select('role, content')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true })
        .limit(20);

      const history: ChatHistoryTurn[] = (existingMsgs || [])
        .filter((m) => m.role === 'user' || m.role === 'assistant')
        .map((m) => ({
          role: m.role as 'user' | 'assistant',
          content: m.content,
        }));

      const attachments: GeminiAttachment[] = [];
      let attachmentMeta: Record<string, unknown> | undefined;

      if (file) {
        const safeName = sanitizeFileName(file.originalname);
        attachments.push({
          mimeType: file.mimetype,
          base64Data: file.buffer.toString('base64'),
          fileName: safeName,
        });
        attachmentMeta = {
          fileName: safeName,
          mimeType: file.mimetype,
          sizeBytes: file.size,
        };
      }

      // Persist user message
      const userContent = content || `Attached file: ${attachmentMeta?.fileName}`;
      const { data: userMessage, error: userMsgErr } = await db
        .from('messages')
        .insert({
          conversation_id: conversationId,
          user_id: req.user!.id,
          role: 'user',
          content: userContent,
          metadata: attachmentMeta ? { attachment: attachmentMeta } : {},
        })
        .select('id, conversation_id, role, content, metadata, created_at')
        .single();

      if (userMsgErr || !userMessage) {
        res.status(500).json({ error: userMsgErr?.message || 'Failed to save message.' });
        return;
      }

      // Call shared Gemini AI service with AI Chat system instructions
      const aiResult = await geminiService.chat({
        message: userContent,
        history,
        attachments,
      });

      // Persist assistant response
      const { data: assistantMessage, error: aiMsgErr } = await db
        .from('messages')
        .insert({
          conversation_id: conversationId,
          user_id: req.user!.id,
          role: 'assistant',
          content: aiResult.reply,
          metadata: { model: aiResult.model },
        })
        .select('id, conversation_id, role, content, metadata, created_at')
        .single();

      if (aiMsgErr || !assistantMessage) {
        res.status(500).json({ error: aiMsgErr?.message || 'Failed to save AI response.' });
        return;
      }

      // Auto-title conversation on first message
      if (conv.title === 'New Conversation' && (!existingMsgs || existingMsgs.length === 0)) {
        const autoTitle = userContent.replace(/\s+/g, ' ').slice(0, 56);
        await db
          .from('conversations')
          .update({ title: autoTitle, updated_at: new Date().toISOString() })
          .eq('id', conversationId);
      } else {
        await db
          .from('conversations')
          .update({ updated_at: new Date().toISOString() })
          .eq('id', conversationId);
      }

      res.status(201).json({
        userMessage,
        assistantMessage,
      });
    } catch (err) {
      if (err instanceof GeminiServiceError) {
        res.status(err.statusCode).json({ error: err.message, code: err.code });
        return;
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to send message.' });
    }
  }
);

export default router;
