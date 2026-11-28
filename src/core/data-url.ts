const DATA_URL_PATTERN = /^data:([^;,]+);base64,([A-Za-z0-9+/=]*)$/;

/**
 * Decodes a base64 data URL (as returned by `chrome.tabs.captureVisibleTab`) into a Blob.
 * Decoding locally avoids `fetch(dataUrl)`, which the host page's CSP may block.
 */
export function dataUrlToBlob(dataUrl: string): Blob {
  const match = DATA_URL_PATTERN.exec(dataUrl);
  if (match === null) throw new Error('Not a base64 data URL');
  const [, mimeType = '', base64 = ''] = match;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mimeType });
}
