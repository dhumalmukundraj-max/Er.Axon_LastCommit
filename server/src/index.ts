import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { env, isGeminiConfigured, isSupabaseConfigured } from './config/env';
import healthRouter from './routes/health';
import mentorRouter from './routes/mentor';
import chatRouter from './routes/chat';
import groupsRouter from './routes/groups';
import profileRouter from './routes/profile';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow Electron file://, app://, and local requests with no origin
        if (!origin) return callback(null, true);
        if (env.allowedOrigins.includes(origin) || origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '16mb' }));
  app.use(express.urlencoded({ extended: true, limit: '16mb' }));

  // Global rate limiter for API protection
  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 90,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please slow down and try again shortly.' },
  });
  app.use('/api', apiLimiter);

  // Stricter rate limit for AI endpoints
  const aiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 25,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'AI rate limit reached. Please wait a minute before trying again.' },
  });
  app.use('/api/mentor', aiLimiter);

  // Mount REST routes
  app.use('/api/health', healthRouter);
  app.use('/api/mentor', mentorRouter); // PUBLIC: No login required
  app.use('/api/chat', chatRouter); // PROTECTED: Supabase Auth required
  app.use('/api/groups', groupsRouter); // PROTECTED: Supabase Auth required
  app.use('/api/profile', profileRouter); // PROTECTED: Supabase Auth required

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Centralized error handler (never leaks secrets or stack traces in production)
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({
          error: `File exceeds the maximum allowed size of ${Math.round(env.maxUploadSizeBytes / (1024 * 1024))} MB.`,
        });
        return;
      }
      res.status(400).json({ error: `File upload error: ${err.message}` });
      return;
    }

    if (err.message?.startsWith('Unsupported file type')) {
      res.status(400).json({ error: err.message });
      return;
    }

    console.error('[Er.AXON API Error]', err.message);
    res.status(500).json({
      error: env.nodeEnv === 'development' ? err.message : 'Internal server error.',
    });
  });

  return app;
}

export function startServer(port = env.port) {
  const app = createApp();
  return app.listen(port, '127.0.0.1', () => {
    console.log(`[Er.AXON API] Running on http://127.0.0.1:${port}`);
    console.log(`[Er.AXON API] Gemini AI: ${isGeminiConfigured() ? `Configured (${env.geminiModel})` : 'NOT configured (set GEMINI_API_KEY in .env)'}`);
    console.log(`[Er.AXON API] Supabase:  ${isSupabaseConfigured() ? 'Configured' : 'NOT configured (set SUPABASE_URL & SUPABASE_ANON_KEY in .env)'}`);
  });
}

if (require.main === module) {
  startServer();
}
