import { describe, expect, it } from 'vitest';

import type { DeepPartial, PreferenceType } from '@/utils/preference';
import preferenceDefaults from '@/preferences.json';
import { defineOverridesPreferences } from '@/utils/preference';

describe('preferences.json', () => {
  it('作为项目默认偏好的唯一可编辑入口', () => {
    const overridesPreferences = defineOverridesPreferences(
      preferenceDefaults as DeepPartial<PreferenceType>,
    );
    expect(overridesPreferences).toEqual(preferenceDefaults);
  });
});
