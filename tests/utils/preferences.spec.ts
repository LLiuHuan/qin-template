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

describe('normalizePreferenceSnapshot 与响应式输入', () => {
  it('接受 Vue 响应式快照中的数组字段（structuredClone 无法克隆 Proxy）', () => {
    const incoming = reactive({
      widget: { order: ['themeToggle', 'refresh'] },
    });
    const preferences = normalizePreferenceSnapshot(
      structuredClone(PreferenceDefaults),
      incoming,
    );

    expect(preferences.widget.order).toEqual(['themeToggle', 'refresh']);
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

  it('保留合法的版权与备案信息', () => {
    const preferences = normalizePreferenceSnapshot(PreferenceDefaults, {
      copyright: {
        companyName: '某某科技有限公司',
        companySiteLink: 'https://example.com',
        date: '2026',
        icp: '京ICP备2021000000号-1',
        icpLink: 'https://beian.miit.gov.cn/',
      },
    });

    expect(preferences.copyright.companyName).toBe('某某科技有限公司');
    expect(preferences.copyright.companySiteLink).toBe('https://example.com');
    expect(preferences.copyright.icp).toBe('京ICP备2021000000号-1');
    expect(preferences.copyright.icpLink).toBe('https://beian.miit.gov.cn/');
  });

  it('拒绝非 http(s) 的版权链接并允许留空', () => {
    const preferences = normalizePreferenceSnapshot(PreferenceDefaults, {
      copyright: {
        companySiteLink: 'javascript:alert(1)',
        icp: 'x'.repeat(61),
        icpLink: 'ftp://example.com',
      },
    });

    expect(preferences.copyright.companySiteLink).toBe('');
    expect(preferences.copyright.icp).toBe('');
    expect(preferences.copyright.icpLink).toBe('');

    const emptyLinks = normalizePreferenceSnapshot(PreferenceDefaults, {
      copyright: { companySiteLink: '', icpLink: '' },
    });
    expect(emptyLinks.copyright.companySiteLink).toBe('');
    expect(emptyLinks.copyright.icpLink).toBe('');
  });
});

describe('数值型偏好区间校验', () => {
  it('默认布局尺寸落在校验区间内', () => {
    expect(PreferenceDefaults.header.height).toBeGreaterThanOrEqual(40);
    expect(PreferenceDefaults.header.height).toBeLessThanOrEqual(120);
    expect(PreferenceDefaults.sidebar.collapseWidth).toBeGreaterThanOrEqual(48);
    expect(PreferenceDefaults.sidebar.collapseWidth).toBeLessThanOrEqual(120);
    expect(PreferenceDefaults.sidebar.mixedWidth).toBeGreaterThanOrEqual(48);
    expect(PreferenceDefaults.sidebar.mixedWidth).toBeLessThanOrEqual(200);
    expect(PreferenceDefaults.tabbar.height).toBeGreaterThanOrEqual(32);
    expect(PreferenceDefaults.tabbar.height).toBeLessThanOrEqual(80);
    expect(PreferenceDefaults.footer.height).toBeGreaterThanOrEqual(24);
    expect(PreferenceDefaults.footer.height).toBeLessThanOrEqual(80);
  });

  it('越界、非数值与损坏的值回退默认值', () => {
    const preferences = normalizePreferenceSnapshot(PreferenceDefaults, {
      footer: { height: 23 },
      header: { height: 121 },
      sidebar: { collapseWidth: 47, mixedWidth: 201, width: 179 },
      tabbar: { height: 81 },
    });

    expect(preferences.header.height).toBe(PreferenceDefaults.header.height);
    expect(preferences.sidebar.collapseWidth).toBe(
      PreferenceDefaults.sidebar.collapseWidth,
    );
    expect(preferences.sidebar.mixedWidth).toBe(
      PreferenceDefaults.sidebar.mixedWidth,
    );
    expect(preferences.tabbar.height).toBe(PreferenceDefaults.tabbar.height);
    expect(preferences.footer.height).toBe(PreferenceDefaults.footer.height);
    expect(preferences.sidebar.width).toBe(PreferenceDefaults.sidebar.width);

    const corrupted = normalizePreferenceSnapshot(PreferenceDefaults, {
      footer: { height: '32' },
      header: { height: Number.NaN },
      sidebar: { collapseWidth: Number.POSITIVE_INFINITY, mixedWidth: null },
      tabbar: { height: Number.NEGATIVE_INFINITY },
    });

    expect(corrupted.header).toEqual(PreferenceDefaults.header);
    expect(corrupted.sidebar.collapseWidth).toBe(
      PreferenceDefaults.sidebar.collapseWidth,
    );
    expect(corrupted.sidebar.mixedWidth).toBe(
      PreferenceDefaults.sidebar.mixedWidth,
    );
    expect(corrupted.tabbar).toEqual(PreferenceDefaults.tabbar);
    expect(corrupted.footer).toEqual(PreferenceDefaults.footer);
  });

  it('保留区间边界值', () => {
    const minimums = normalizePreferenceSnapshot(PreferenceDefaults, {
      footer: { height: 24 },
      header: { height: 40 },
      sidebar: { collapseWidth: 48, mixedWidth: 48, width: 180 },
      tabbar: { height: 32 },
    });
    expect(minimums.header.height).toBe(40);
    expect(minimums.sidebar.collapseWidth).toBe(48);
    expect(minimums.sidebar.mixedWidth).toBe(48);
    expect(minimums.tabbar.height).toBe(32);
    expect(minimums.footer.height).toBe(24);
    expect(minimums.sidebar.width).toBe(180);

    const maximums = normalizePreferenceSnapshot(PreferenceDefaults, {
      footer: { height: 80 },
      header: { height: 120 },
      sidebar: { collapseWidth: 120, mixedWidth: 200, width: 320 },
      tabbar: { height: 80 },
    });
    expect(maximums.header.height).toBe(120);
    expect(maximums.sidebar.collapseWidth).toBe(120);
    expect(maximums.sidebar.mixedWidth).toBe(200);
    expect(maximums.tabbar.height).toBe(80);
    expect(maximums.footer.height).toBe(80);
    expect(maximums.sidebar.width).toBe(320);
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
