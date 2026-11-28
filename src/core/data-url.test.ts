import { describe, expect, it } from 'vitest';
import { dataUrlToBlob } from './data-url';

describe('dataUrlToBlob', () => {
  it('decodes the MIME type and bytes', async () => {
    const blob = dataUrlToBlob('data:image/png;base64,iVBORw0K');
    expect(blob.type).toBe('image/png');
    expect([...new Uint8Array(await blob.arrayBuffer())]).toEqual([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a,
    ]);
  });

  it('decodes an empty payload', () => {
    expect(dataUrlToBlob('data:image/jpeg;base64,').size).toBe(0);
  });

  it.each(['https://example.com/a.png', 'data:image/png,rawtext', 'data:;base64,AAAA'])(
    'rejects %s',
    (input) => {
      expect(() => dataUrlToBlob(input)).toThrow('Not a base64 data URL');
    },
  );
});
