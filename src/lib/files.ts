import { CANVAS, type Format } from './template';

export const MAX_BYTES = 5 * 1024 * 1024;

/** Reads the real file type from its first bytes. The name and declared type can lie. */
export function sniffImage(b: Uint8Array): 'png' | 'jpeg' | 'webp' | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (b[0] === 0x89 && ascii(1, 4) === 'PNG') return 'png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'webp';
  return null;
}

/** Returns a problem to show, or null when the size works for the format. */
export function checkArtSize(w: number, h: number, format: Format): string | null {
  const c = CANVAS[format];
  if (Math.abs(w / h - c.w / c.h) > 0.01) return `This image is ${w} × ${h}. ${c.label} art must have the shape of ${c.w} × ${c.h}.`;
  if (w < c.w) return `This image is ${w} × ${h}, which would look blurry. Use at least ${c.w} × ${c.h}.`;
  return null;
}

export type Purpose = { kind: 'art'; format: Format } | { kind: 'row' } | { kind: 'logo' } | { kind: 'picture' };

/** Validates, then redraws the image. Redrawing drops metadata and anything hidden in the file. */
export async function readImage(file: File, purpose: Purpose): Promise<string> {
  if (file.size > MAX_BYTES) throw new Error('This file is over 5 MB. Export a smaller one.');
  const type = sniffImage(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
  if (!type) throw new Error('Use a PNG, JPG or WebP file. For PSD, Canva or Figma, export a PNG first.');
  if (purpose.kind === 'row' && type === 'jpeg') throw new Error('Row artwork needs a see-through background. Export it as PNG.');

  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file); } catch { throw new Error('This image is damaged and could not be opened.'); }
  let { width: w, height: h } = bitmap;
  if (purpose.kind === 'art') {
    const problem = checkArtSize(w, h, purpose.format);
    if (problem) throw new Error(problem);
    ({ w, h } = CANVAS[purpose.format]);
  } else {
    const k = Math.min(1, { row: 1960, logo: 512, picture: 1920 }[purpose.kind] / Math.max(w, h));
    w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k));
  }
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return purpose.kind === 'art' || purpose.kind === 'picture' ? canvas.toDataURL('image/webp', 0.92) : canvas.toDataURL('image/png');
}
