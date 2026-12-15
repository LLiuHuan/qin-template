import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';

import type { FrameworkTab } from '@/store/modules/tabbar';
import { useTabbarStore } from '@/store/modules/tabbar';

/** 构造页签，测试只关心 key/fixed/affix，其余字段给默认值。 */
function createTab(
  key: string,
  overrides: Partial<FrameworkTab> = {},
): FrameworkTab {
  return {
    affix: false,
    fixed: false,
    key,
    title: key,
    ...overrides,
  };
}

function tabKeys(tabs: FrameworkTab[]) {
  return tabs.map((tab) => tab.key);
}

describe('tabbar store 页签上限与驱逐', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('重复 add 同一 key 时合并字段而不新增页签', () => {
    const store = useTabbarStore();
    store.addTab(createTab('/a'));
    store.addTab(createTab('/a', { affix: true, fixed: true, title: 'A2' }));

    expect(store.tabs).toHaveLength(1);
    expect(store.tabs[0]).toMatchObject({
      affix: true,
      fixed: true,
      title: 'A2',
    });
  });

  it('合并不会把 fixed 页签变回普通页签', () => {
    const store = useTabbarStore();
    store.addTab(createTab('/pinned', { fixed: true }));
    store.addTab(createTab('/pinned', { fixed: false }));

    expect(store.tabs[0]?.fixed).toBe(true);
  });

  it('新增 fixed 页签插入到普通页签之前', () => {
    const store = useTabbarStore();
    store.addTab(createTab('/a'));
    store.addTab(createTab('/b'));
    store.addTab(createTab('/pinned', { fixed: true }));

    expect(tabKeys(store.tabs)).toEqual(['/pinned', '/a', '/b']);
  });

  it('已存在的普通页签再次以 fixed 添加时移动到固定区', () => {
    const store = useTabbarStore();
    store.addTab(createTab('/a'));
    store.addTab(createTab('/b'));
    store.addTab(createTab('/c'));
    store.addTab(createTab('/b', { fixed: true }));

    expect(tabKeys(store.tabs)).toEqual(['/b', '/a', '/c']);
  });

  it('超出 maxCount 时驱逐最久未被访问的普通页签', () => {
    const store = useTabbarStore();
    store.addTab(createTab('/a'));
    store.addTab(createTab('/b'));
    store.addTab(createTab('/c'));
    // 尾部是最后访问；这里 /b 最久未访问，而按插入顺序会误删 /a。
    store.visitHistory = ['/b', '/a', '/c'];

    store.addTab(createTab('/d'), 3);

    expect(tabKeys(store.tabs)).toEqual(['/a', '/c', '/d']);
    // 被驱逐的页签同步从访问历史中清理。
    expect(store.visitHistory).toEqual(['/a', '/c']);
  });

  it('不在 visitHistory 中的普通页签优先被驱逐', () => {
    const store = useTabbarStore();
    store.addTab(createTab('/a'));
    store.addTab(createTab('/b'));
    store.addTab(createTab('/untouched'));
    // /untouched 没有任何访问记录，视为最久未访问，即使 /a 在历史里更靠前。
    store.visitHistory = ['/a', '/b'];

    store.addTab(createTab('/d'), 3);

    expect(tabKeys(store.tabs)).toEqual(['/a', '/b', '/d']);
  });

  it('visitHistory 无可用信息时回落到第一个普通页签', () => {
    const store = useTabbarStore();
    store.addTab(createTab('/a'));
    store.addTab(createTab('/b'));
    store.addTab(createTab('/c'));

    store.addTab(createTab('/d'), 3);

    expect(tabKeys(store.tabs)).toEqual(['/b', '/c', '/d']);
  });

  it('fixed 页签永不被驱逐，长度允许超过 maxCount', () => {
    const store = useTabbarStore();
    store.addTab(createTab('/pinned', { affix: true, fixed: true }));
    store.addTab(createTab('/a'));
    store.addTab(createTab('/b'));
    store.addTab(createTab('/c'));
    store.visitHistory = ['/a', '/b', '/c'];

    store.addTab(createTab('/d'), 3);

    // fixed 不参与驱逐：普通页签驱逐到只剩 maxCount - fixed 个，fixed 全量保留。
    expect(tabKeys(store.tabs)).toEqual(['/pinned', '/b', '/c', '/d']);
  });

  it('全部是 fixed 时添加普通页签不会驱逐 fixed', () => {
    const store = useTabbarStore();
    store.addTab(createTab('/p1', { fixed: true }));
    store.addTab(createTab('/p2', { fixed: true }));

    store.addTab(createTab('/n'), 2);

    expect(tabKeys(store.tabs)).toEqual(['/p1', '/p2', '/n']);
  });
});

describe('tabbar store enforceMaxCount', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('全部 fixed 时保留所有页签、不抛错且长度可超过上限', () => {
    const store = useTabbarStore();
    store.addTab(createTab('/p1', { fixed: true }));
    store.addTab(createTab('/p2', { fixed: true }));
    store.addTab(createTab('/p3', { fixed: true }));
    store.visitHistory = ['/p1', '/p2', '/p3'];

    expect(() => store.enforceMaxCount(2, '/p1')).not.toThrow();
    expect(tabKeys(store.tabs)).toEqual(['/p1', '/p2', '/p3']);
    expect(store.visitHistory).toEqual(['/p1', '/p2', '/p3']);
  });

  it('有普通页签时按 LRU 驱逐到上限', () => {
    const store = useTabbarStore();
    store.addTab(createTab('/pinned', { fixed: true }));
    store.addTab(createTab('/a'));
    store.addTab(createTab('/b'));
    store.addTab(createTab('/c'));
    store.visitHistory = ['/a', '/b', '/c', '/pinned'];

    store.enforceMaxCount(2, '/c');

    // 上限 2：fixed 占 1 个，普通页签只保留最近访问的 /c。
    expect(tabKeys(store.tabs)).toEqual(['/pinned', '/c']);
    expect(store.visitHistory).toEqual(['/c', '/pinned']);
  });

  it('不驱逐当前激活页签', () => {
    const store = useTabbarStore();
    store.addTab(createTab('/a'));
    store.addTab(createTab('/b'));
    store.addTab(createTab('/c'));
    store.visitHistory = ['/a', '/b', '/c'];

    // /a 最久未访问但是当前页，只能驱逐 /b。
    store.enforceMaxCount(2, '/a');

    expect(tabKeys(store.tabs)).toEqual(['/a', '/c']);
  });

  it('只剩激活页签可保留时同样允许超过上限', () => {
    const store = useTabbarStore();
    store.addTab(createTab('/pinned', { fixed: true }));
    store.addTab(createTab('/a'));
    store.visitHistory = ['/pinned', '/a'];

    expect(() => store.enforceMaxCount(1, '/a')).not.toThrow();
    expect(tabKeys(store.tabs)).toEqual(['/pinned', '/a']);
  });
});

describe('tabbar store 关闭操作与访问历史', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('closeLeft 保留 fixed 页签并清理 visitHistory', () => {
    const store = useTabbarStore();
    store.addTab(createTab('/pinned', { fixed: true }));
    store.addTab(createTab('/a'));
    store.addTab(createTab('/b'));
    store.addTab(createTab('/c'));
    store.visitHistory = ['/a', '/pinned', '/b', '/c'];

    store.closeLeft('/c');

    expect(tabKeys(store.tabs)).toEqual(['/pinned', '/c']);
    expect(store.visitHistory).toEqual(['/pinned', '/c']);
  });

  it('closeRight 保留 fixed 页签', () => {
    const store = useTabbarStore();
    store.addTab(createTab('/pinned', { fixed: true }));
    store.addTab(createTab('/a'));
    store.addTab(createTab('/b'));
    store.addTab(createTab('/c'));

    store.closeRight('/b');

    expect(tabKeys(store.tabs)).toEqual(['/pinned', '/a', '/b']);
  });

  it('closeOther 只保留 fixed 页签和目标页签', () => {
    const store = useTabbarStore();
    store.addTab(createTab('/p1', { fixed: true }));
    store.addTab(createTab('/p2', { fixed: true }));
    store.addTab(createTab('/a'));
    store.addTab(createTab('/b'));
    store.visitHistory = ['/p1', '/p2', '/a', '/b'];

    store.closeOther('/b');

    expect(tabKeys(store.tabs)).toEqual(['/p1', '/p2', '/b']);
    expect(store.visitHistory).toEqual(['/p1', '/p2', '/b']);
  });

  it('removeTab 默认不删除 fixed 页签，删除普通页签时同步清理访问历史', () => {
    const store = useTabbarStore();
    store.addTab(createTab('/pinned', { fixed: true }));
    store.addTab(createTab('/a'));
    store.visitHistory = ['/pinned', '/a'];

    store.removeTab('/pinned');
    expect(tabKeys(store.tabs)).toEqual(['/pinned', '/a']);
    expect(store.visitHistory).toEqual(['/pinned', '/a']);

    store.removeTab('/a');
    expect(tabKeys(store.tabs)).toEqual(['/pinned']);
    expect(store.visitHistory).toEqual(['/pinned']);
  });

  it('recordVisit 去重并把最近访问的 key 移到末尾', () => {
    const store = useTabbarStore();
    store.recordVisit('/a');
    store.recordVisit('/b');
    store.recordVisit('/a');

    expect(store.visitHistory).toEqual(['/b', '/a']);
  });

  it('关闭访问历史开关时清空 visitHistory', () => {
    const store = useTabbarStore();
    store.recordVisit('/a');
    store.recordVisit('/b');

    store.recordVisit('', false);

    expect(store.visitHistory).toEqual([]);
  });

  it('clearTabs 同时清空页签与访问历史', () => {
    const store = useTabbarStore();
    store.addTab(createTab('/pinned', { fixed: true }));
    store.addTab(createTab('/a'));
    store.visitHistory = ['/pinned', '/a'];

    store.clearTabs();

    expect(store.tabs).toEqual([]);
    expect(store.visitHistory).toEqual([]);
  });
});
