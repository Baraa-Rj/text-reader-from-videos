import { dataUrlToBlob } from '../core/data-url';
import { computeOcrScale } from '../core/ocr-scale';

export interface PreparedImage {
  readonly canvas: OffscreenCanvas;
  /** Factor the frame was upscaled by. */
  readonly scale: number;
}

/**
 * Grayscale and, for low-resolution frames, upscale before OCR. Both measurably improve
 * Tesseract on video text (see docs/ocr.md).
 */
export async function prepareForOcr(imageDataUrl: string): Promise<PreparedImage> {
  const frame = await createImageBitmap(dataUrlToBlob(imageDataUrl));
  try {
    const scale = computeOcrScale(frame.height);
    const canvas = new OffscreenCanvas(frame.width * scale, frame.height * scale);
    const context = canvas.getContext('2d');
    if (context === null) throw new Error('2D canvas context unavailable');
    context.filter = 'grayscale(1)';
    context.imageSmoothingQuality = 'high';
    context.drawImage(frame, 0, 0, canvas.width, canvas.height);
    return { canvas, scale };
  } finally {
    frame.close();
  }
}
