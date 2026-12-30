import multer from 'multer';
import path from 'path';
import { env } from '../config/env';

const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/json',
  'application/pdf',
  'text/javascript',
  'text/typescript',
  'text/x-python',
]);

const ALLOWED_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.txt',
  '.log',
  '.md',
  '.csv',
  '.json',
  '.pdf',
  '.js',
  '.ts',
  '.tsx',
  '.jsx',
  '.py',
]);

export function sanitizeFileName(fileName: string): string {
  const base = path.basename(fileName || 'upload');
  return base.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100);
}

export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxUploadSizeBytes,
    files: 3,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mimeOk = ALLOWED_MIME_TYPES.has(file.mimetype);
    const extOk = ext === '' || ALLOWED_EXTENSIONS.has(ext);
    if (!mimeOk && !extOk) {
      cb(new Error(`Unsupported file type: ${file.mimetype || ext}`));
      return;
    }
    cb(null, true);
  },
});
