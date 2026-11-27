import { describe, expect, it } from 'vitest';

import type { FrameworkMenu } from '@/components/core/layouts/menu';
import {
  findMenuByPath,
  findTopMenuByPath,
  normalizeMenus,
  pickNavigableMenu,
  resolveActiveMenuContext,
} from '@/components/core/layouts/hooks/layout-menu';

/** 后端把目录与其默认首页写成同一个地址时下发的菜单形态。 */
const samePathMenus: FrameworkMenu[] = [
  {
    name: 'Dashboard',
    path: '/dashboard',
    order: 1,
    children: [{ name: '工作台', path: '/dashboard' }],
  },
  {
    name: 'System',
    path: '/system',
    order: 2,
    children: [
      { name: '用户管理', path: '/system/user' },
      { name: '角色管理', path: '/system/role' },
    ],
  },
];

describe('findMenuByPath', () => {
  it('父子同地址时返回最具体的子页，而不是先命中父目录', () => {
    const found = findMenuByPath(samePathMenus, '/dashboard');
    expect(found?.name).toBe('工作台');
    expect(found?.children).toBeUndefined();
  });

  it('普通子路径照常命中叶子节点', () => {
    expect(findMenuByPath(samePathMenus, '/system/role')?.name).toBe(
      '角色管理',
    );
  });

  it('未命中时返回 undefined', () => {
    expect(findMenuByPath(samePathMenus, '/account/profile')).toBeUndefined();
  });
});

describe('findTopMenuByPath', () => {
  it('父子同地址时仍返回一级菜单，保证第二列能拿到 children', () => {
    const found = findTopMenuByPath(samePathMenus, '/dashboard');
    expect(found?.name).toBe('Dashboard');
    expect(found?.children).toHaveLength(1);
  });

  it('深层路径返回它所属的一级菜单', () => {
    expect(findTopMenuByPath(samePathMenus, '/system/user')?.name).toBe(
      'System',
    );
  });

  it('未命中时返回 undefined（菜单外页面靠调用方保留上下文）', () => {
    expect(
      findTopMenuByPath(samePathMenus, '/account/profile'),
    ).toBeUndefined();
  });
});

describe('normalizeMenus', () => {
  it('过滤隐藏项并按 order 排序，递归处理子级', () => {
    const menus: FrameworkMenu[] = [
      { name: 'B', path: '/b', order: 2 },
      { name: 'Hidden', path: '/hidden', hide: true },
      {
        name: 'A',
        path: '/a',
        order: 1,
        children: [
          { name: 'A2', path: '/a/2', order: 2 },
          { name: 'A1', path: '/a/1', order: 1 },
        ],
      },
    ];
    const normalized = normalizeMenus(menus);
    expect(normalized.map((item) => item.name)).toEqual(['A', 'B']);
    expect(normalized[0]?.children?.map((item) => item.name)).toEqual([
      'A1',
      'A2',
    ]);
  });
});

describe('pickNavigableMenu', () => {
  it('目录递归落到第一个叶子', () => {
    const system = samePathMenus[1];
    expect(system && pickNavigableMenu(system).name).toBe('用户管理');
  });

  it('叶子原样返回', () => {
    const leaf: FrameworkMenu = { name: 'L', path: '/l' };
    expect(pickNavigableMenu(leaf)).toBe(leaf);
  });
});

describe('resolveActiveMenuContext', () => {
  it('菜单内页面命中它所属的一级/二级菜单', () => {
    expect(
      resolveActiveMenuContext(
        samePathMenus,
        '/system/user',
        '/dashboard',
        '',
        true,
      ),
    ).toEqual({ railPath: '/system/user', topPath: '/system' });
  });

  it('菜单外页面保留上一次命中的上下文，不回落到第一个菜单', () => {
    // 个人中心不在菜单树里：上一次停在 /system 分组，必须继续停在 /system。
    expect(
      resolveActiveMenuContext(
        samePathMenus,
        '/account/profile',
        '/system',
        '/system/user',
        true,
      ),
    ).toEqual({ railPath: '/system/user', topPath: '/system' });
  });

  it('上一次的分组已不存在时回落到第一个菜单，避免侧栏空白', () => {
    expect(
      resolveActiveMenuContext(
        samePathMenus,
        '/account/profile',
        '/removed',
        '/removed/child',
        true,
      ),
    ).toEqual({ railPath: '/dashboard', topPath: '/dashboard' });
  });

  it('非双列布局不解析二级菜单', () => {
    expect(
      resolveActiveMenuContext(
        samePathMenus,
        '/system/user',
        '/system',
        '',
        false,
      ),
    ).toEqual({ railPath: '', topPath: '/system' });
  });

  it('父子同地址时一级菜单仍是目录本身', () => {
    expect(
      resolveActiveMenuContext(samePathMenus, '/dashboard', '', '', true),
    ).toEqual({ railPath: '/dashboard', topPath: '/dashboard' });
  });
});
