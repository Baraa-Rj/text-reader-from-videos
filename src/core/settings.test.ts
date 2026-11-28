import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, parseSettings } from './settings';

describe('parseSettings', () => {
  it('uses defaults for empty storage', () => {
    expect(parseSettings({})).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS.enabled).toBe(true);
  });

  it('reads a stored value', () => {
    expect(parseSettings({ enabled: false })).toEqual({ enabled: false });
  });

  it('ignores values of the wrong type', () => {
    expect(parseSettings({ enabled: 'no' })).toEqual(DEFAULT_SETTINGS);
  });
});
