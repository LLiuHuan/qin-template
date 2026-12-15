import type { FrameworkMenu } from '@/components/core/layouts/menu';

import { describe, expect, it } from 'vitest';

import {
  collectMenuLeafPaths,
  pickFirstNavigablePath,
} from '@/components/core/layouts/hooks/use-tabbar-navigation';

function menu(value: Partial<FrameworkMenu> & Pick<FrameworkMenu, 'path'>) {
  return { name: value.path, ...value } as FrameworkMenu;
}

describe('pickFirstNavigablePath', () => {
  it('按顺序返回第一个可访问的候选路径', () => {
    const navigable = new Set(['/dashboard/overview', '/system/user']);

    expect(
      pickFirstNavigablePath(
        ['/missing-home', '/dashboard/overview', '/system/user'],
        (path) => navigable.has(path),
      ),
    ).toBe('/dashboard/overview');
  });

  it('跳过空路径与不可访问的候选', () => {
    expect(
      pickFirstNavigablePath(['', '/unknown', '/system/user'], (path) =>
        ['/system/user'].includes(path),
      ),
    ).toBe('/system/user');
  });

  it('没有可用候选时返回 undefined', () => {
    expect(
      pickFirstNavigablePath(['', '/unknown'], () => false),
    ).toBeUndefined();
    expect(pickFirstNavigablePath([], () => true)).toBeUndefined();
  });
});

describe('collectMenuLeafPaths', () => {
  it('递归收集叶子菜单路径并保持菜单顺序', () => {
    const menus: FrameworkMenu[] = [
      menu({
        children: [
          menu({ path: '/system/user' }),
          menu({
            children: [menu({ path: '/system/role/list' })],
            path: '/system/role',
          }),
        ],
        path: '/system',
      }),
      menu({ path: '/about' }),
    ];

    expect(collectMenuLeafPaths(menus)).toEqual([
      '/system/user',
      '/system/role/list',
      '/about',
    ]);
  });

  it('忽略没有路径的菜单节点', () => {
    const menus: FrameworkMenu[] = [
      menu({ path: '' }),
      menu({ children: [menu({ path: '/system/user' })], path: '' }),
    ];

    expect(collectMenuLeafPaths(menus)).toEqual(['/system/user']);
  });
});
