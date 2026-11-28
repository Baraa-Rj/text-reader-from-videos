import type { CapturedFrame } from './capture';

const REVOKE_DELAY_MS = 10_000;

/** Debug builds only: saves the captured frame as a PNG through a regular page download. */
export async function downloadFrame(frame: CapturedFrame): Promise<void> {
  const blob = await frame.canvas.convertToBlob({ type: 'image/png' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `yt-frame-${frame.geometry.kind}-${new Date().toISOString().replace(/[:.]/g, '-')}.png`;
  link.click();
  // Give the browser time to start reading the blob before releasing it.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, REVOKE_DELAY_MS);
}
