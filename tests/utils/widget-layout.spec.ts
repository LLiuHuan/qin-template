import { reactive } from 'vue';
import { describe, expect, it } from 'vitest';

import {
  normalizePreferenceSnapshot,
  PreferenceDefaults,
} from '@/utils/preference';
import {
  WIDGET_KEYS,
  WIDGET_USER_MENU_KEYS,
  isWidgetInUserMenu,
  normalizeWidgetOrder,
  normalizeWidgetUserMenu,
} from '@/utils/preference/widget-layout';

describe('normalizeWidgetOrder', () => {
  it('过滤未知 key，并按默认顺序补齐缺失项', () => {
    expect(normalizeWidgetOrder(['refresh', 'unknown', 'themeToggle'])).toEqual(
      [
        'refresh',
        'themeToggle',
        'globalSearch',
        'fullscreen',
        'languageToggle',
        'timezone',
        'notification',
        'preferences',
      ],
    );
  });

  it('去重重复 key', () => {
    const normalized = normalizeWidgetOrder([
      'refresh',
      'refresh',
      'globalSearch',
    ]);

    expect(normalized).toEqual([
      'refresh',
      'globalSearch',
      'fullscreen',
      'languageToggle',
      'timezone',
      'notification',
      'preferences',
      'themeToggle',
    ]);
  });

  it('单 key 时把其余部件按默认顺序补到后面', () => {
    expect(normalizeWidgetOrder(['themeToggle'])).toEqual([
      'themeToggle',
      'globalSearch',
      'refresh',
      'fullscreen',
      'languageToggle',
      'timezone',
      'notification',
      'preferences',
    ]);
  });

  it('空数组回退到默认顺序', () => {
    expect(normalizeWidgetOrder([])).toEqual([...WIDGET_KEYS]);
  });

  it('undefined 回退到默认顺序', () => {
    expect(normalizeWidgetOrder(undefined)).toEqual([...WIDGET_KEYS]);
  });

  it('完整自定义顺序原样保留', () => {
    const custom = [
      'themeToggle',
      'preferences',
      'notification',
      'timezone',
      'languageToggle',
      'fullscreen',
      'refresh',
      'globalSearch',
    ];

    expect(normalizeWidgetOrder(custom)).toEqual(custom);
  });

  it('结果始终是全部已知部件的排列', () => {
    const normalized = normalizeWidgetOrder(['notification', 'notification']);

    expect(normalized).toHaveLength(WIDGET_KEYS.length);
    expect(new Set(normalized)).toEqual(new Set(WIDGET_KEYS));
  });
});

describe('normalizeWidgetUserMenu', () => {
  it('过滤不可转移的部件', () => {
    expect(
      normalizeWidgetUserMenu([
        'notification',
        'languageToggle',
        'timezone',
        'lockScreen',
        'sidebarToggle',
      ]),
    ).toEqual([]);
  });

  it('保留合法部件并去重', () => {
    expect(
      normalizeWidgetUserMenu(['refresh', 'refresh', 'preferences']),
    ).toEqual(['refresh', 'preferences']);
  });

  it('保持传入顺序', () => {
    expect(
      normalizeWidgetUserMenu(['preferences', 'globalSearch', 'fullscreen']),
    ).toEqual(['preferences', 'globalSearch', 'fullscreen']);
  });

  it('空数组与 undefined 返回空列表', () => {
    expect(normalizeWidgetUserMenu([])).toEqual([]);
    expect(normalizeWidgetUserMenu(undefined)).toEqual([]);
  });

  it('只包含可转移部件的白名单', () => {
    expect([...WIDGET_USER_MENU_KEYS]).toEqual([
      'globalSearch',
      'refresh',
      'fullscreen',
      'themeToggle',
      'preferences',
    ]);
  });
});

describe('isWidgetInUserMenu', () => {
  it('命中用户菜单中的部件', () => {
    expect(isWidgetInUserMenu('refresh', ['refresh', 'preferences'])).toBe(
      true,
    );
  });

  it('未命中或含非法 key 时返回 false', () => {
    expect(isWidgetInUserMenu('refresh', ['notification'])).toBe(false);
    expect(isWidgetInUserMenu('refresh', [])).toBe(false);
    expect(isWidgetInUserMenu('lockScreen', ['lockScreen'])).toBe(false);
  });
});

describe('normalizePreferenceSnapshot widget 校验', () => {
  const base = () => reactive(structuredClone(PreferenceDefaults));

  it('widget.order 含未知 key 时回退默认顺序', () => {
    const preferences = normalizePreferenceSnapshot(base(), {
      widget: { order: ['refresh', 'unknown'] },
    });

    expect(preferences.widget.order).toEqual([
      ...PreferenceDefaults.widget.order,
    ]);
  });

  it('widget.order 合法自定义顺序保留', () => {
    const preferences = normalizePreferenceSnapshot(base(), {
      widget: { order: ['themeToggle', 'globalSearch'] },
    });

    expect(preferences.widget.order).toEqual(['themeToggle', 'globalSearch']);
  });

  it('widget.order 非数组时回退默认顺序', () => {
    const preferences = normalizePreferenceSnapshot(base(), {
      widget: { order: 'refresh' },
    });

    expect(preferences.widget.order).toEqual([
      ...PreferenceDefaults.widget.order,
    ]);
  });

  it('widget.userMenu 含 notification 时回退空列表', () => {
    const preferences = normalizePreferenceSnapshot(base(), {
      widget: { userMenu: ['notification', 'languageToggle'] },
    });

    expect(preferences.widget.userMenu).toEqual([]);
  });

  it('widget.userMenu 合法值保留', () => {
    const preferences = normalizePreferenceSnapshot(base(), {
      widget: { userMenu: ['refresh', 'preferences'] },
    });

    expect(preferences.widget.userMenu).toEqual(['refresh', 'preferences']);
  });
});
