import { reactive } from 'vue';
import { describe, expect, it } from 'vitest';

import { publishPreferenceSyncEvent } from '@/utils/cross-tab-sync';
import { PreferenceDefaults } from '@/utils/preference';

describe('cross-tab preference snapshots', () => {
  it('serializes Vue reactive preferences into a cloneable plain snapshot', () => {
    const preferences = reactive(structuredClone(PreferenceDefaults));
    preferences.theme.primaryColor = '#ef4444';

    const event = publishPreferenceSyncEvent(preferences);

    expect(event.payload.preferences.theme.primaryColor).toBe('#ef4444');
    expect(event.payload.preferences).not.toBe(preferences);
  });
});
