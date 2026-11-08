import { afterEach, describe, expect, it, vi } from 'vitest';

import { getShortcutModifierLabels } from '@/utils/common/platform';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('getShortcutModifierLabels', () => {
  it.each(['macOS', 'iPad'])(
    'uses Apple shortcut symbols for %s',
    (platform) => {
      vi.stubGlobal('navigator', { userAgentData: { platform } });

      expect(getShortcutModifierLabels()).toEqual({
        alternate: '⌥',
        primary: '⌘',
      });
    },
  );

  it.each(['Windows', 'Linux', 'Chrome OS'])(
    'uses portable text labels for %s',
    (platform) => {
      vi.stubGlobal('navigator', { userAgentData: { platform } });

      expect(getShortcutModifierLabels()).toEqual({
        alternate: 'Alt',
        primary: 'Ctrl',
      });
    },
  );

  it('falls back to navigator.platform without UA Client Hints', () => {
    vi.stubGlobal('navigator', {
      platform: 'MacIntel',
      userAgent: 'Mozilla/5.0',
    });

    expect(getShortcutModifierLabels().primary).toBe('⌘');
  });
});
