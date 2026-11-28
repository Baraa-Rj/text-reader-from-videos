import {
  type CaptureVisibleTabResponse,
  isCaptureVisibleTabRequest,
  isRecognizeFrameRequest,
  READ_FRAME_TEXT_COMMAND,
  type ReadFrameTextMessage,
} from '../core/messages';
import { log } from '../shared/log';
import { recognizeInOffscreen } from './offscreen';

chrome.commands.onCommand.addListener((command, tab) => {
  if (command !== READ_FRAME_TEXT_COMMAND || tab?.id === undefined) return;
  const message: ReadFrameTextMessage = { type: 'read-frame-text' };
  chrome.tabs.sendMessage(tab.id, message).catch(() => {
    // The active tab has no content script (not youtube.com); the shortcut does nothing there.
  });
});

chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
  if (isCaptureVisibleTabRequest(message)) {
    void captureSenderTab(sender.tab).then(sendResponse);
    return true;
  }
  if (isRecognizeFrameRequest(message)) {
    void recognizeInOffscreen(message.imageDataUrl).then(sendResponse);
    return true;
  }
  return false;
});

async function captureSenderTab(
  tab: chrome.tabs.Tab | undefined,
): Promise<CaptureVisibleTabResponse> {
  // captureVisibleTab screenshots the window's active tab, so only honor requests from that tab.
  if (tab?.active !== true) return { ok: false, error: 'Requesting tab is not active' };
  try {
    const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
    return { ok: true, dataUrl };
  } catch (error) {
    log('captureVisibleTab failed:', error);
    return { ok: false, error: String(error) };
  }
}
