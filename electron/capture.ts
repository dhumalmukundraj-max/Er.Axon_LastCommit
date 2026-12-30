import { desktopCapturer, screen } from 'electron';

export interface CaptureSource {
  id: string;
  name: string;
  type: 'screen' | 'window';
  thumbnailDataUrl: string;
  appIconDataUrl: string | null;
}

const MAX_CAPTURE_WIDTH = 1440;
const JPEG_QUALITY = 82;

function toOptimizedJpegDataUrl(image: Electron.NativeImage): {
  dataUrl: string;
  width: number;
  height: number;
  mimeType: 'image/jpeg';
} {
  const size = image.getSize();
  const resized =
    size.width > MAX_CAPTURE_WIDTH
      ? image.resize({ width: MAX_CAPTURE_WIDTH, quality: 'good' })
      : image;
  const finalSize = resized.getSize();
  const jpegBuffer = resized.toJPEG(JPEG_QUALITY);
  return {
    dataUrl: `data:image/jpeg;base64,${jpegBuffer.toString('base64')}`,
    width: finalSize.width,
    height: finalSize.height,
    mimeType: 'image/jpeg',
  };
}

/**
 * Lists available screens and application windows for user-selected capture.
 */
export async function listCaptureSources(): Promise<CaptureSource[]> {
  const sources = await desktopCapturer.getSources({
    types: ['screen', 'window'],
    thumbnailSize: { width: 420, height: 260 },
    fetchWindowIcons: true,
  });

  return sources
    .filter((s) => s.name && s.name !== 'Er.AXON AI' && s.name !== 'Er.AXON Overlay')
    .map((s) => ({
      id: s.id,
      name: s.name,
      type: s.id.startsWith('screen:') ? 'screen' : 'window',
      thumbnailDataUrl: s.thumbnail.toDataURL(),
      appIconDataUrl: s.appIcon ? s.appIcon.toDataURL() : null,
    }));
}

/**
 * Captures an optimized JPEG data URL of a specific display/window source,
 * or defaults to the primary display if no sourceId is provided.
 * Optimized size keeps IDE/terminal text razor-sharp while shrinking upload size ~25x.
 */
export async function captureSourceById(sourceId?: string): Promise<{
  dataUrl: string;
  mimeType: string;
  width: number;
  height: number;
  sourceName: string;
}> {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.size;
  const targetWidth = Math.min(width, MAX_CAPTURE_WIDTH);
  const targetHeight = Math.round((height / width) * targetWidth);

  const sources = await desktopCapturer.getSources({
    types: sourceId?.startsWith('window:') ? ['window'] : ['screen', 'window'],
    thumbnailSize: {
      width: targetWidth,
      height: targetHeight,
    },
  });

  if (sources.length === 0) {
    throw new Error('No screen or window capture sources are available on this system.');
  }

  const target =
    (sourceId ? sources.find((s) => s.id === sourceId) : undefined) ||
    sources.find((s) => s.id.startsWith('screen:')) ||
    sources[0];

  const optimized = toOptimizedJpegDataUrl(target.thumbnail);
  return {
    dataUrl: optimized.dataUrl,
    mimeType: optimized.mimeType,
    width: optimized.width,
    height: optimized.height,
    sourceName: target.name,
  };
}
