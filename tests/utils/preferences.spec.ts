import { reactive } from 'vue';
import { describe, expect, it } from 'vitest';

import {
  createPreferenceDefaultsSignature,
  mergePreferences,
  normalizePreferenceSnapshot,
  PreferenceDefaults,
  shouldApplyPreferenceDefaults,
  shouldResetPreferenceStorage,
} from '@/utils/preference';

describe('mergePreferences', () => {
  it('递归合并局部覆盖项并保留其他默认字段', () => {
    const preferences = mergePreferences(PreferenceDefaults, {
      sidebar: { width: 312 },
      theme: { primaryColor: '#f97316' },
    });

    expect(preferences.sidebar.width).toBe(312);
    expect(preferences.sidebar.collapseWidth).toBe(
      PreferenceDefaults.sidebar.collapseWidth,
    );
    expect(preferences.theme.primaryColor).toBe('#f97316');
    expect(preferences.app.locale).toBe(PreferenceDefaults.app.locale);
  });

  it('返回独立对象，运行态修改不会污染默认值或覆盖项', () => {
    const overrides = { sidebar: { width: 288 } };
    const preferences = mergePreferences(PreferenceDefaults, overrides);

    preferences.sidebar.width = 360;
    preferences.theme.primaryColor = '#000000';

    expect(overrides.sidebar.width).toBe(288);
    expect(PreferenceDefaults.sidebar.width).not.toBe(360);
    expect(PreferenceDefaults.theme.primaryColor).not.toBe('#000000');
  });

  it('忽略 undefined 覆盖值', () => {
    const preferences = mergePreferences(PreferenceDefaults, {
      sidebar: { width: undefined },
    });

    expect(preferences.sidebar.width).toBe(PreferenceDefaults.sidebar.width);
  });
});

describe('normalizePreferenceSnapshot', () => {
  it('保留合法的局部偏好并忽略未知字段', () => {
    const base = reactive(structuredClone(PreferenceDefaults));
    const preferences = normalizePreferenceSnapshot(base, {
      sidebar: { legacyOption: true, width: 288 },
      theme: { mode: 'dark', primaryColor: '#f97316' },
      unknownSection: { enabled: true },
    });

    expect(preferences.sidebar.width).toBe(288);
    expect(preferences.theme.mode).toBe('dark');
    expect(preferences.theme.primaryColor).toBe('#f97316');
    expect(preferences.sidebar).not.toHaveProperty('legacyOption');
    expect(preferences).not.toHaveProperty('unknownSection');
  });

  it('让损坏、越界和非法枚举值回退到当前基线', () => {
    const preferences = normalizePreferenceSnapshot(PreferenceDefaults, {
      app: {
        checkUpdatesInterval: Number.NaN,
        locale: 'unknown',
        timezone: 'Mars/Olympus',
      },
      content: { compactWidth: 100, padding: -1 },
      layout: { layout: 'unknown' },
      sidebar: { width: 10_000 },
      theme: {
        fontSize: 0,
        mode: 'midnight',
        primaryColor: 'javascript:alert(1)',
        radius: '99',
      },
    });

    expect(preferences.app.checkUpdatesInterval).toBe(
      PreferenceDefaults.app.checkUpdatesInterval,
    );
    expect(preferences.app.locale).toBe(PreferenceDefaults.app.locale);
    expect(preferences.app.timezone).toBe(PreferenceDefaults.app.timezone);
    expect(preferences.content).toEqual(PreferenceDefaults.content);
    expect(preferences.layout.layout).toBe(PreferenceDefaults.layout.layout);
    expect(preferences.sidebar.width).toBe(PreferenceDefaults.sidebar.width);
    expect(preferences.theme).toEqual(PreferenceDefaults.theme);
  });
});

describe('shouldResetPreferenceStorage', () => {
  it('兼容没有版本字段的旧缓存和当前版本', () => {
    expect(shouldResetPreferenceStorage(undefined, 2)).toBe(false);
    expect(shouldResetPreferenceStorage(2, 2)).toBe(false);
  });

  it('仅在显式版本不同或损坏时重置', () => {
    expect(shouldResetPreferenceStorage(1, 2)).toBe(true);
    expect(shouldResetPreferenceStorage('2', 2)).toBe(true);
    expect(shouldResetPreferenceStorage(null, 2)).toBe(true);
  });
});

describe('project preference defaults', () => {
  it('配置字段顺序不影响项目默认偏好标识', () => {
    const left = createPreferenceDefaultsSignature({
      app: { name: 'Project Admin' },
      sidebar: { width: 260 },
    });
    const right = createPreferenceDefaultsSignature({
      sidebar: { width: 260 },
      app: { name: 'Project Admin' },
    });

    expect(left).toBe(right);
  });

  it('替换项目默认偏好后要求重新应用配置基线', () => {
    const previous = createPreferenceDefaultsSignature({
      sidebar: { width: 224 },
    });
    const current = createPreferenceDefaultsSignature({
      sidebar: { width: 280 },
    });

    expect(shouldApplyPreferenceDefaults(previous, current)).toBe(true);
    expect(shouldApplyPreferenceDefaults(current, current)).toBe(false);
    expect(shouldApplyPreferenceDefaults(undefined, current)).toBe(true);
  });

  it('项目覆盖项构成重置基线而不是修改框架默认对象', () => {
    const initial = mergePreferences(PreferenceDefaults, {
      app: { name: 'Project Admin' },
      theme: { mode: 'dark' },
    });

    expect(initial.app.name).toBe('Project Admin');
    expect(initial.theme.mode).toBe('dark');
    expect(PreferenceDefaults.app.name).not.toBe('Project Admin');
  });
});
