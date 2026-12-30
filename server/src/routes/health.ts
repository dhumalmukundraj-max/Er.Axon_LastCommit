import { Router } from 'express';
import { isSupabaseConfigured } from '../config/env';
import { geminiService } from '../services/gemini';

const router = Router();

router.get('/', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'Er.AXON Backend API',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    ai: geminiService.getStatus(),
    supabase: {
      configured: isSupabaseConfigured(),
    },
  });
});

export default router;
