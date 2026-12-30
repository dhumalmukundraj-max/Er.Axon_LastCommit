import { Router } from 'express';
import { z } from 'zod';
import { GeminiServiceError, geminiService } from '../services/gemini';
import { uploadMiddleware } from '../middleware/upload';
import type { GeminiAttachment } from '../types';

const router = Router();

const analyzeSchema = z.object({
  errorText: z.string().max(30000).optional().default(''),
  context: z.string().max(5000).optional(),
  ocrConfidence: z.coerce.number().min(0).max(100).optional(),
  imageBase64: z.string().max(15_000_000).optional(),
  imageMimeType: z.string().max(100).optional(),
});

const followUpSchema = z.object({
  question: z.string().min(1, 'Please enter a follow-up question.').max(10000),
  previousAnalysis: z.any().optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(20000),
      })
    )
    .max(20)
    .optional(),
});

/**
 * POST /api/mentor/analyze
 * PUBLIC – Accessible WITHOUT authentication.
 * Accepts JSON (with optional base64 screenshot) or multipart/form-data with image file.
 */
router.post('/analyze', uploadMiddleware.single('image'), async (req, res) => {
  try {
    const parsed = analyzeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid error analysis request.',
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const { errorText, context, ocrConfidence, imageBase64, imageMimeType } = parsed.data;
    const attachments: GeminiAttachment[] = [];

    if (req.file) {
      attachments.push({
        mimeType: req.file.mimetype,
        base64Data: req.file.buffer.toString('base64'),
        fileName: req.file.originalname,
      });
    } else if (imageBase64 && imageMimeType && imageMimeType.startsWith('image/')) {
      const cleaned = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
      attachments.push({
        mimeType: imageMimeType,
        base64Data: cleaned,
      });
    }

    if (!errorText.trim() && attachments.length === 0) {
      res.status(400).json({
        error: 'Please paste a Windows error message or attach an error screenshot to analyze.',
      });
      return;
    }

    const result = await geminiService.analyzeError({
      errorText,
      context,
      ocrConfidence,
      attachments,
    });

    res.json({
      analysis: result.analysis,
      model: result.model,
      analyzedAt: new Date().toISOString(),
    });
  } catch (err) {
    if (err instanceof GeminiServiceError) {
      res.status(err.statusCode).json({ error: err.message, code: err.code });
      return;
    }
    res.status(500).json({ error: 'An unexpected error occurred during analysis.' });
  }
});

/**
 * POST /api/mentor/followup
 * PUBLIC – Accessible WITHOUT authentication.
 */
router.post('/followup', async (req, res) => {
  try {
    const parsed = followUpSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid follow-up question.',
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await geminiService.mentorFollowUp({
      question: parsed.data.question,
      previousAnalysis: parsed.data.previousAnalysis,
      history: parsed.data.history,
    });

    res.json({
      reply: result.reply,
      model: result.model,
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    if (err instanceof GeminiServiceError) {
      res.status(err.statusCode).json({ error: err.message, code: err.code });
      return;
    }
    res.status(500).json({ error: 'Failed to process follow-up question.' });
  }
});

export default router;
