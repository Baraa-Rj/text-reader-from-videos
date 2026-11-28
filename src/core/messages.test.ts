import { describe, expect, it } from 'vitest';
import {
  isCancelRecognitionRequest,
  isCaptureVisibleTabRequest,
  isCaptureVisibleTabResponse,
  isOffscreenCancelRequest,
  isOffscreenRecognizeRequest,
  isReadFrameTextMessage,
  isRecognizeFrameRequest,
  isRecognizeFrameResponse,
} from './messages';

describe('message guards', () => {
  it('recognizes each request type only by its own tag', () => {
    expect(isReadFrameTextMessage({ type: 'read-frame-text' })).toBe(true);
    expect(isReadFrameTextMessage({ type: 'capture-visible-tab' })).toBe(false);
    expect(isCaptureVisibleTabRequest({ type: 'capture-visible-tab' })).toBe(true);
    expect(isCaptureVisibleTabRequest({ type: 'read-frame-text' })).toBe(false);
  });

  it.each([null, undefined, 'read-frame-text', 42, {}, { kind: 'read-frame-text' }])(
    'rejects malformed message %j',
    (value) => {
      expect(isReadFrameTextMessage(value)).toBe(false);
      expect(isCaptureVisibleTabRequest(value)).toBe(false);
    },
  );

  it('accepts well-formed capture responses', () => {
    expect(isCaptureVisibleTabResponse({ ok: true, dataUrl: 'data:image/png;base64,' })).toBe(true);
    expect(isCaptureVisibleTabResponse({ ok: false, error: 'denied' })).toBe(true);
  });

  it.each([
    undefined,
    { ok: true },
    { ok: true, dataUrl: 5 },
    { ok: false },
    { ok: 'yes', dataUrl: 'x' },
  ])('rejects malformed capture response %j', (value) => {
    expect(isCaptureVisibleTabResponse(value)).toBe(false);
  });
});

describe('recognize messages', () => {
  const image = 'data:image/png;base64,';

  it('accepts recognize requests that carry an image', () => {
    expect(
      isRecognizeFrameRequest({ type: 'recognize-frame', mode: 'fast', imageDataUrl: image }),
    ).toBe(true);
    expect(
      isOffscreenRecognizeRequest({
        type: 'offscreen-recognize',
        tabId: 7,
        mode: 'thorough',
        imageDataUrl: image,
      }),
    ).toBe(true);
  });

  it('requires a tab id on offscreen requests', () => {
    expect(
      isOffscreenRecognizeRequest({
        type: 'offscreen-recognize',
        mode: 'fast',
        imageDataUrl: image,
      }),
    ).toBe(false);
    expect(isOffscreenCancelRequest({ type: 'offscreen-cancel' })).toBe(false);
    expect(isOffscreenCancelRequest({ type: 'offscreen-cancel', tabId: '7' })).toBe(false);
    expect(isOffscreenCancelRequest({ type: 'offscreen-cancel', tabId: 7 })).toBe(true);
  });

  it('recognizes cancel requests from the content script', () => {
    expect(isCancelRecognitionRequest({ type: 'cancel-recognition' })).toBe(true);
    expect(isCancelRecognitionRequest({ type: 'offscreen-cancel', tabId: 1 })).toBe(false);
  });

  it('does not confuse the content and offscreen request types', () => {
    expect(
      isOffscreenRecognizeRequest({
        type: 'recognize-frame',
        tabId: 7,
        mode: 'fast',
        imageDataUrl: image,
      }),
    ).toBe(false);
    expect(
      isRecognizeFrameRequest({ type: 'offscreen-recognize', mode: 'fast', imageDataUrl: image }),
    ).toBe(false);
  });

  it.each([
    { type: 'recognize-frame', mode: 'fast' },
    { type: 'recognize-frame', mode: 'fast', imageDataUrl: 1 },
    { type: 'recognize-frame', imageDataUrl: image },
    { type: 'recognize-frame', mode: 'slow', imageDataUrl: image },
  ])('rejects recognize request without a valid image and mode %j', (value) => {
    expect(isRecognizeFrameRequest(value)).toBe(false);
  });

  it('accepts well-formed recognize responses', () => {
    expect(isRecognizeFrameResponse({ ok: true, lines: [] })).toBe(true);
    expect(isRecognizeFrameResponse({ ok: false, error: 'failed' })).toBe(true);
  });

  it.each([undefined, { ok: true }, { ok: true, lines: 'x' }, { ok: false }])(
    'rejects malformed recognize response %j',
    (value) => {
      expect(isRecognizeFrameResponse(value)).toBe(false);
    },
  );
});
