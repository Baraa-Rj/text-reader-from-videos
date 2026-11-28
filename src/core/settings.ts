export interface Settings {
  /** Read text automatically when a video is paused, and allow the keyboard shortcut. */
  readonly enabled: boolean;
}

export const DEFAULT_SETTINGS: Settings = { enabled: true };

/** Reads settings from `chrome.storage.local`, falling back to defaults for missing or bad values. */
export function parseSettings(stored: Readonly<Record<string, unknown>>): Settings {
  return {
    enabled: typeof stored.enabled === 'boolean' ? stored.enabled : DEFAULT_SETTINGS.enabled,
  };
}
