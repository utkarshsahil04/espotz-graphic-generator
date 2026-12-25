import { autoFit, bakeArt, toPicture } from './autosize';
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

export const MAX_SOURCE_BYTES = 15 * 1024 * 1024;
export const MIN_SOURCE = 600, MAX_SOURCE = 2400;

/** Returns a problem to show, or null when a picture of this shape and size can be turned into posters. */
export function checkSourceSize(w: number, h: number): string | null {
  if (Math.min(w, h) >= MIN_SOURCE) return null;
  return `This picture is only ${w} × ${h}, so it would look blurry. Export it with the short side at least ${MIN_SOURCE} pixels, 1080 is best.`;
}

/** Checks size and real type, then opens the picture. */
async function open(file: File, limit: number) {
  if (file.size > limit) throw new Error(`This file is over ${limit / 1024 / 1024} MB. Export a smaller one, for example as JPG.`);
  const type = sniffImage(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
  if (!type) throw new Error('Use a PNG, JPG or WebP file. For PSD, Canva or Figma, export a PNG first.');
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file); } catch { throw new Error('This picture is damaged and could not be opened. Export it again.'); }
  return { type, bitmap };
}

/** Redraws at a new size. Redrawing drops metadata and anything hidden in the file. */
function redraw(bitmap: ImageBitmap, w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return canvas;
}
const shrink = (w: number, h: number, longest: number) => { const k = Math.min(1, longest / Math.max(w, h)); return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))] as const; };

/** A picture of any shape, kept large, that every poster size can be cut from. */
export async function readSource(file: File): Promise<string> {
  const { bitmap } = await open(file, MAX_SOURCE_BYTES);
  const problem = checkSourceSize(bitmap.width, bitmap.height);
  if (problem) { bitmap.close(); throw new Error(problem); }
  return toPicture(redraw(bitmap, ...shrink(bitmap.width, bitmap.height, MAX_SOURCE)));
}

/** Validates, then redraws the image for the job it has to do. */
export async function readImage(file: File, purpose: Purpose): Promise<string> {
  // A background for one size may be any shape. It is fitted the same way as the main picture.
  if (purpose.kind === 'art') {
    const source = await readSource(file);
    const img = new Image();
    img.src = source;
    await img.decode();
    return bakeArt(img, autoFit(img.naturalWidth, img.naturalHeight, purpose.format), purpose.format);
  }
  const { type, bitmap } = await open(file, MAX_BYTES);
  if (purpose.kind === 'row' && type === 'jpeg') { bitmap.close(); throw new Error('Row artwork needs a see-through background. Export it as PNG.'); }
  const canvas = redraw(bitmap, ...shrink(bitmap.width, bitmap.height, { row: 1960, logo: 512, picture: 1920 }[purpose.kind]));
  return purpose.kind === 'picture' ? canvas.toDataURL('image/webp', 0.92) : canvas.toDataURL('image/png');
}
