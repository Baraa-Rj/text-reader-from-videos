/** Frames shorter than this are upscaled before OCR; small video text is too few pixels tall. */
export const MIN_OCR_HEIGHT = 720;
export const MAX_OCR_SCALE = 3;

/** Smallest integer upscale that brings the frame to `MIN_OCR_HEIGHT`, capped at `MAX_OCR_SCALE`. */
export function computeOcrScale(frameHeight: number): number {
  if (frameHeight <= 0) return 1;
  return Math.min(MAX_OCR_SCALE, Math.max(1, Math.ceil(MIN_OCR_HEIGHT / frameHeight)));
}
