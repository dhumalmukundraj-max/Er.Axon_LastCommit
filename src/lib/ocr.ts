import { createWorker } from 'tesseract.js';

export interface OcrResult {
  text: string;
  confidence: number;
}

/**
 * Extracts text from a screenshot image (File, Blob, or Data URL) using Tesseract.js.
 */
export async function extractTextFromImage(
  image: File | Blob | string,
  onProgress?: (progress: number, status: string) => void
): Promise<OcrResult> {
  const worker = await createWorker('eng', 1, {
    logger: (m) => {
      if (onProgress && typeof m.progress === 'number') {
        onProgress(Math.round(m.progress * 100), m.status || 'Reading screenshot...');
      }
    },
  });

  try {
    const result = await worker.recognize(image);
    return {
      text: (result.data.text || '').trim(),
      confidence: Number(result.data.confidence || 0),
    };
  } finally {
    await worker.terminate();
  }
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}
