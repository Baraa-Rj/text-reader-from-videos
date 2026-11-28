import { parseSettings } from '../core/settings';

const checkbox = document.querySelector<HTMLInputElement>('#enabled');

if (checkbox !== null) {
  const stored = await chrome.storage.local.get();
  checkbox.checked = parseSettings(stored).enabled;
  checkbox.addEventListener('change', () => {
    void chrome.storage.local.set({ enabled: checkbox.checked });
  });
}
