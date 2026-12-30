import { describe, expect, it } from 'vitest';
import { sanitizeFileName } from '../server/src/middleware/upload';

describe('Upload Filename Sanitization', () => {
  it('strips directory traversal attempts', () => {
    expect(sanitizeFileName('../../Windows/System32/evil.exe')).toBe('evil.exe');
    expect(sanitizeFileName('C:\\Users\\test\\error log (1).png')).toBe('error_log__1_.png');
  });

  it('preserves safe filenames', () => {
    expect(sanitizeFileName('bsod_screenshot-2027.png')).toBe('bsod_screenshot-2027.png');
  });

  it('handles empty filenames safely', () => {
    expect(sanitizeFileName('')).toBe('upload');
  });
});
