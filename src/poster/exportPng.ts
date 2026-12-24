import { toPng } from 'html-to-image';
import { CANVAS, type Format } from '../lib/template';
import { loadPosterFonts } from './Poster';

/** Exports at exact canvas pixels, the same way the webapp does. */
export async function exportPng(node: HTMLElement, format: Format): Promise<string> {
  await loadPosterFonts();
  const { w, h } = CANVAS[format];
  return toPng(node, { width: w, height: h, pixelRatio: 1 });
}

export function download(dataUrl: string, filename: string) {
  const a = document.createElement('a');
  a.href = dataUrl; a.download = filename; a.click();
}
