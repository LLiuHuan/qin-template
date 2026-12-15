import { describe, expect, it } from 'vitest';
import type { RouteRecordRaw } from 'vue-router';

import { routesToMenus } from '@/utils/router/menu';

/** 单测只需要路由结构，占位组件用于满足 `RouteRecordRaw` 的类型要求。 */
const page = { template: '<div />' };

/** 普通一级路由 + 相对子路径 + 缺 name 时 key 回退为完整 path。 */
const normalRoutes: RouteRecordRaw[] = [
  {
    path: '/system',
    name: 'System',
    component: page,
    meta: { title: '系统管理', icon: 'system', order: 2 },
    children: [
      {
        path: 'user',
        name: 'SystemUser',
        component: page,
        meta: { title: '用户管理' },
      },
      {
        path: 'role',
        component: page,
        meta: { title: '角色管理' },
      },
      {
        path: '/standalone',
        name: 'Standalone',
        component: page,
        meta: { title: '绝对路径页' },
      },
    ],
  },
];

describe('routesToMenus 普通转换', () => {
  it('按路由层级生成菜单，子路由相对 path 解析为完整地址', () => {
    const menus = routesToMenus(normalRoutes);
    expect(menus).toHaveLength(1);
    expect(menus[0]?.path).toBe('/system');
    expect(menus[0]?.name).toBe('系统管理');
    expect(menus[0]?.icon).toBe('system');
    expect(menus[0]?.order).toBe(2);
    expect(menus[0]?.children?.map((menu) => menu.path)).toEqual([
      '/system/user',
      '/system/role',
      '/standalone',
    ]);
  });

  it('name 缺失时菜单 key 回退为完整 path', () => {
    const children = routesToMenus(normalRoutes)[0]?.children ?? [];
    expect(children[1]?.key).toBe('/system/role');
    expect(children[1]?.name).toBe('角色管理');
  });
});

describe('hideInMenu 隐藏自身', () => {
  it('hideInMenu 叶子节点整条从菜单丢弃', () => {
    const routes: RouteRecordRaw[] = [
      {
        path: '/account',
        name: 'Account',
        component: page,
        children: [
          {
            path: 'profile',
            name: 'AccountProfile',
            component: page,
            meta: { title: '个人中心', hideInMenu: true },
          },
          {
            path: 'settings',
            name: 'AccountSettings',
            component: page,
            meta: { title: '个人设置' },
          },
        ],
      },
    ];

    const children = routesToMenus(routes)[0]?.children ?? [];
    expect(children.map((menu) => menu.path)).toEqual(['/account/settings']);
    expect(children.map((menu) => menu.key)).toEqual(['AccountSettings']);
  });

  it('hideInMenu 父节点把 2 个子节点按原顺序提升到当前层级', () => {
    const routes: RouteRecordRaw[] = [
      {
        path: '/system',
        name: 'System',
        component: page,
        children: [
          {
            path: 'internal',
            name: 'Internal',
            component: page,
            meta: { title: '内部', hideInMenu: true },
            children: [
              {
                path: 'user',
                name: 'InternalUser',
                component: page,
                meta: { title: '内部用户' },
              },
              {
                path: 'role',
                name: 'InternalRole',
                component: page,
                meta: { title: '内部角色' },
              },
            ],
          },
          {
            path: 'dept',
            name: 'Dept',
            component: page,
            meta: { title: '部门' },
          },
        ],
      },
    ];

    const children = routesToMenus(routes)[0]?.children ?? [];
    expect(children.map((menu) => menu.key)).toEqual([
      'InternalUser',
      'InternalRole',
      'Dept',
    ]);
    expect(children.map((menu) => menu.path)).toEqual([
      '/system/internal/user',
      '/system/internal/role',
      '/system/dept',
    ]);
  });

  it('嵌套 hideInMenu 时逐层展开，孙节点提升到顶层', () => {
    const routes: RouteRecordRaw[] = [
      {
        path: '/a',
        name: 'A',
        component: page,
        meta: { title: 'A', hideInMenu: true },
        children: [
          {
            path: 'b',
            name: 'B',
            component: page,
            meta: { title: 'B', hideInMenu: true },
            children: [
              {
                path: 'c',
                name: 'C',
                component: page,
                meta: { title: 'C' },
              },
              {
                path: 'd',
                name: 'D',
                component: page,
                meta: { title: 'D' },
              },
            ],
          },
        ],
      },
    ];

    const menus = routesToMenus(routes);
    expect(menus.map((menu) => menu.key)).toEqual(['C', 'D']);
    expect(menus.map((menu) => menu.path)).toEqual(['/a/b/c', '/a/b/d']);
  });
});

describe('hideChildrenInMenu 隐藏子级保留自身', () => {
  it('有 children 的父项设置 hideChildrenInMenu 后 children 为空但父项保留', () => {
    const routes: RouteRecordRaw[] = [
      {
        path: '/system',
        name: 'System',
        component: page,
        meta: { title: '系统管理', hideChildrenInMenu: true },
        children: [
          {
            path: 'user',
            name: 'SystemUser',
            component: page,
            meta: { title: '用户管理' },
          },
          {
            path: 'role',
            name: 'SystemRole',
            component: page,
            meta: { title: '角色管理' },
          },
        ],
      },
    ];

    const menus = routesToMenus(routes);
    expect(menus).toHaveLength(1);
    expect(menus[0]?.key).toBe('System');
    expect(menus[0]?.path).toBe('/system');
    expect(menus[0]?.name).toBe('系统管理');
    expect(menus[0]?.children).toBeUndefined();
  });

  it('hideChildrenInMenu 对无子路由的叶子项没有副作用', () => {
    const routes: RouteRecordRaw[] = [
      {
        path: '/dashboard',
        name: 'Dashboard',
        component: page,
        meta: { title: '工作台', hideChildrenInMenu: true },
      },
    ];

    const menus = routesToMenus(routes);
    expect(menus.map((menu) => menu.key)).toEqual(['Dashboard']);
    expect(menus[0]?.children).toBeUndefined();
  });

  it('父项同时设置 hideInMenu 与 hideChildrenInMenu 时按 hideInMenu 提升子级', () => {
    const routes: RouteRecordRaw[] = [
      {
        path: '/account',
        name: 'Account',
        component: page,
        meta: {
          title: '账户',
          hideInMenu: true,
          hideChildrenInMenu: true,
        },
        children: [
          {
            path: 'profile',
            name: 'AccountProfile',
            component: page,
            meta: { title: '个人中心' },
          },
          {
            path: 'settings',
            name: 'AccountSettings',
            component: page,
            meta: { title: '个人设置' },
          },
        ],
      },
    ];

    // hideInMenu 优先：父项自身隐藏，子级照常提升到当前层级，不被 hideChildrenInMenu 清空。
    const menus = routesToMenus(routes);
    expect(menus.map((menu) => menu.key)).toEqual([
      'AccountProfile',
      'AccountSettings',
    ]);
    expect(menus.map((menu) => menu.path)).toEqual([
      '/account/profile',
      '/account/settings',
    ]);
    expect(menus.every((menu) => menu.children === undefined)).toBe(true);
  });

  it('子项同时设置 hideInMenu 与 hideChildrenInMenu 时 hideInMenu 提升优先', () => {
    const routes: RouteRecordRaw[] = [
      {
        path: '/system',
        name: 'System',
        component: page,
        meta: { title: '系统管理' },
        children: [
          {
            path: 'internal',
            name: 'Internal',
            component: page,
            meta: {
              title: '内部',
              hideInMenu: true,
              hideChildrenInMenu: true,
            },
            children: [
              {
                path: 'user',
                name: 'InternalUser',
                component: page,
                meta: { title: '内部用户' },
              },
              {
                path: 'role',
                name: 'InternalRole',
                component: page,
                meta: { title: '内部角色' },
              },
            ],
          },
        ],
      },
    ];

    const children = routesToMenus(routes)[0]?.children ?? [];
    expect(children.map((menu) => menu.key)).toEqual([
      'InternalUser',
      'InternalRole',
    ]);
    expect(children.map((menu) => menu.path)).toEqual([
      '/system/internal/user',
      '/system/internal/role',
    ]);
  });

  it('hideChildrenInMenu 与 hideInMenu 子项叠加时，提升出的孙级仍被父级隐藏', () => {
    const routes: RouteRecordRaw[] = [
      {
        path: '/system',
        name: 'System',
        component: page,
        meta: { title: '系统管理', hideChildrenInMenu: true },
        children: [
          {
            path: 'internal',
            name: 'Internal',
            component: page,
            meta: { title: '内部', hideInMenu: true },
            children: [
              {
                path: 'user',
                name: 'InternalUser',
                component: page,
                meta: { title: '内部用户' },
              },
            ],
          },
        ],
      },
    ];

    const menus = routesToMenus(routes);
    expect(menus).toHaveLength(1);
    expect(menus[0]?.key).toBe('System');
    expect(menus[0]?.children).toBeUndefined();
  });
});

describe('isHide 与 hideInMenu 的优先级', () => {
  it('isHide 把整棵子树从菜单丢弃', () => {
    const routes: RouteRecordRaw[] = [
      {
        path: '/account',
        name: 'Account',
        component: page,
        meta: { isHide: true },
        children: [
          {
            path: 'profile',
            name: 'AccountProfile',
            component: page,
            meta: { title: '个人中心' },
          },
        ],
      },
      {
        path: '/dashboard',
        name: 'Dashboard',
        component: page,
        meta: { title: '工作台' },
      },
    ];

    expect(routesToMenus(routes).map((menu) => menu.key)).toEqual([
      'Dashboard',
    ]);
  });

  it('isHide 与 hideInMenu 同时设置时整棵子树丢弃（isHide 优先）', () => {
    const routes: RouteRecordRaw[] = [
      {
        path: '/both',
        name: 'Both',
        component: page,
        meta: { isHide: true, hideInMenu: true },
        children: [
          {
            path: 'child',
            name: 'BothChild',
            component: page,
            meta: { title: '子页' },
          },
        ],
      },
    ];

    expect(routesToMenus(routes)).toEqual([]);
  });

  it('isHide 与 hideChildrenInMenu 同时设置时整棵子树丢弃（isHide 优先）', () => {
    const routes: RouteRecordRaw[] = [
      {
        path: '/hidden',
        name: 'Hidden',
        component: page,
        meta: { isHide: true, hideChildrenInMenu: true },
        children: [
          {
            path: 'child',
            name: 'HiddenChild',
            component: page,
            meta: { title: '隐藏子页' },
          },
        ],
      },
    ];

    expect(routesToMenus(routes)).toEqual([]);
  });
});

describe('混合层级顺序', () => {
  it('正常一级菜单与 hideInMenu 提升项按声明位置交错排列', () => {
    const routes: RouteRecordRaw[] = [
      {
        path: '/dashboard',
        name: 'Dashboard',
        component: page,
        meta: { title: '工作台' },
      },
      {
        path: '/account',
        name: 'Account',
        component: page,
        meta: { title: '账户', hideInMenu: true },
        children: [
          {
            path: 'profile',
            name: 'AccountProfile',
            component: page,
            meta: { title: '个人中心' },
          },
          {
            path: 'settings',
            name: 'AccountSettings',
            component: page,
            meta: { title: '个人设置' },
          },
        ],
      },
      {
        path: '/system',
        name: 'System',
        component: page,
        meta: { title: '系统管理' },
      },
    ];

    const menus = routesToMenus(routes);
    expect(menus.map((menu) => menu.key)).toEqual([
      'Dashboard',
      'AccountProfile',
      'AccountSettings',
      'System',
    ]);
    expect(menus.map((menu) => menu.path)).toEqual([
      '/dashboard',
      '/account/profile',
      '/account/settings',
      '/system',
    ]);
  });
});
