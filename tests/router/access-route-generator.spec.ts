import type { RouteRecordRaw } from 'vue-router';

import { describe, expect, it, vi } from 'vitest';

import {
  convertBackendRoutes,
  filterAccessibleRoutes,
  generateAccessibleRoutes,
  mergeRoutesByName,
  normalizeRouteRedirects,
} from '@/router/core/access-route-generator';
import {
  dashboardRoute,
  exampleRoutes,
  operationRoutes,
} from '@/router/modules';

vi.mock('@/api/core/menu', () => ({
  default: { getMenusApi: vi.fn() },
}));

const reportApplicationError = vi.hoisted(() => vi.fn());

vi.mock('@/utils/error-reporter', () => ({ reportApplicationError }));

function route(value: Partial<RouteRecordRaw> & Pick<RouteRecordRaw, 'path'>) {
  return value as RouteRecordRaw;
}

describe('filterAccessibleRoutes', () => {
  it('递归过滤无权页面，并且不修改原始路由', () => {
    const routes = [
      route({
        children: [
          route({ meta: { roles: ['admin'] }, name: 'Admin', path: 'admin' }),
          route({ meta: { roles: ['user'] }, name: 'User', path: 'user' }),
        ],
        name: 'System',
        path: '/system',
      }),
    ];

    const filtered = filterAccessibleRoutes(routes, new Set(['user']));

    expect(filtered[0]?.children?.map((item) => item.name)).toEqual(['User']);
    expect(routes[0]?.children).toHaveLength(2);
  });

  it('移除过滤后没有目标的空目录', () => {
    const routes = [
      route({
        children: [
          route({ meta: { roles: ['admin'] }, name: 'Admin', path: 'admin' }),
        ],
        name: 'System',
        path: '/system',
      }),
    ];

    expect(filterAccessibleRoutes(routes, new Set(['user']))).toEqual([]);
  });

  it('保留无需角色和命中任一角色的页面', () => {
    const routes = [
      route({ name: 'Public', path: '/public' }),
      route({
        meta: { roles: ['admin', 'user'] },
        name: 'Shared',
        path: '/shared',
      }),
    ];

    expect(
      filterAccessibleRoutes(routes, new Set(['user'])).map(
        (item) => item.name,
      ),
    ).toEqual(['Public', 'Shared']);
  });
});

describe('normalizeRouteRedirects', () => {
  it('为多级目录生成完整的首个子路由 redirect', () => {
    const routes = normalizeRouteRedirects(
      [
        route({
          children: [
            route({
              children: [route({ name: 'User', path: 'user' })],
              name: 'SystemManagement',
              path: 'management',
            }),
          ],
          name: 'System',
          path: '/system/',
        }),
      ],
      true,
    );

    expect(routes[0]?.redirect).toBe('/system/management');
    expect(routes[0]?.children?.[0]?.redirect).toBe('/system/management/user');
  });

  it('默认保留已有 redirect，显式替换时才更新', () => {
    const routes = [
      route({
        children: [route({ path: 'overview' })],
        path: '/dashboard',
        redirect: '/dashboard/custom',
      }),
    ];

    expect(normalizeRouteRedirects(routes)[0]?.redirect).toBe(
      '/dashboard/custom',
    );
    expect(normalizeRouteRedirects(routes, true)[0]?.redirect).toBe(
      '/dashboard/overview',
    );
  });

  it('不会把动态参数子路由设为目录默认入口', () => {
    const routes = [
      route({ children: [route({ path: ':id' })], path: '/detail' }),
    ];

    expect(normalizeRouteRedirects(routes)[0]?.redirect).toBeUndefined();
  });
});

describe('convertBackendRoutes', () => {
  it('只解析构建期已知页面，并规范化角色和 iframe 地址', () => {
    const routes = convertBackendRoutes([
      {
        component: 'dashboard',
        meta: { roles: [' admin ', 'admin'] },
        name: 'DashboardFromBackend',
        path: '/dashboard-from-backend',
      },
      {
        component: 'IFrameView',
        meta: { iframeSrc: 'https://example.com/report' },
        name: 'BackendReport',
        path: '/report',
      },
    ]);

    expect(routes[0]?.component).toBeTypeOf('function');
    expect(routes[0]?.meta?.roles).toEqual(['admin']);
    expect(routes[1]?.component).toBeTypeOf('function');
    expect(routes[1]?.meta?.iframeSrc).toBe('https://example.com/report');
  });

  it.each([
    {
      component: 'dashboard',
      name: 'RelativeRoot',
      path: 'relative-root',
    },
    {
      component: '../dashboard',
      name: 'ComponentTraversal',
      path: '/component-traversal',
    },
    {
      component: 'dashboard',
      name: 'PathTraversal',
      path: '/parent/../path-traversal',
    },
    {
      name: 'MissingTarget',
      path: '/missing-target',
    },
  ])('拒绝非法后端路由 $name', (backendRoute) => {
    expect(() => convertBackendRoutes([backendRoute])).toThrowError(
      /backend route|iframe route|unknown backend/iu,
    );
  });

  it('混合模式允许后端路由暂缺页面目标', () => {
    expect(
      convertBackendRoutes(
        [{ name: 'FrontendImplemented', path: '/frontend-implemented' }],
        true,
      )[0]?.component,
    ).toBeUndefined();
  });

  it('单条非法外链只跳过该条菜单，不阻断其他菜单', () => {
    const routes = convertBackendRoutes([
      {
        meta: { href: 'javascript:alert(1)' },
        name: 'BrokenExternalLink',
        path: '/broken-external-link',
      },
      {
        component: 'dashboard',
        name: 'HealthyDashboard',
        path: '/healthy-dashboard',
      },
    ]);

    expect(routes).toHaveLength(1);
    expect(routes[0]?.name).toBe('HealthyDashboard');
  });

  it('非法外链与合法页面并存时只丢弃外链字段', () => {
    const routes = convertBackendRoutes([
      {
        component: 'dashboard',
        meta: { href: 'data:text/html,unsafe' },
        name: 'IgnoreInvalidHref',
        path: '/ignore-invalid-href',
      },
    ]);

    expect(routes).toHaveLength(1);
    expect(routes[0]?.meta?.href).toBeUndefined();
    expect(routes[0]?.component).toBeTypeOf('function');
  });

  it('单条非法 iframe 地址同样降级跳过', () => {
    const routes = convertBackendRoutes([
      {
        component: 'IFrameView',
        meta: { iframeSrc: 'javascript:alert(1)' },
        name: 'BrokenIframe',
        path: '/broken-iframe',
      },
      {
        component: 'dashboard',
        name: 'HealthyIframeNeighbor',
        path: '/healthy-iframe-neighbor',
      },
    ]);

    expect(routes).toHaveLength(1);
    expect(routes[0]?.name).toBe('HealthyIframeNeighbor');
  });

  it('同时配置 href 与 iframeSrc 时降级为外链并只上报一次', () => {
    reportApplicationError.mockClear();

    const routes = convertBackendRoutes([
      {
        component: 'dashboard',
        meta: {
          href: 'https://example.com',
          iframeSrc: 'https://example.com/report',
        },
        name: 'ConflictingTarget',
        path: '/conflicting-target',
      },
      {
        component: 'dashboard',
        name: 'HealthyConflictNeighbor',
        path: '/healthy-conflict-neighbor',
      },
    ]);

    expect(routes).toHaveLength(2);
    expect(routes[0]?.meta?.href).toBe('https://example.com');
    expect(routes[0]?.meta?.iframeSrc).toBeUndefined();
    expect(routes[0]?.component).toBeTypeOf('function');
    expect(reportApplicationError).toHaveBeenCalledTimes(1);
    expect(reportApplicationError.mock.calls[0]).toEqual([
      expect.any(Error),
      {
        context: {
          href: 'https://example.com',
          iframeSrc: 'https://example.com/report',
        },
        source: 'access',
      },
    ]);
  });
});

/**
 * 该夹具与后端 GET /menu/all 的真实响应形状一致，
 * 用于确认后端驱动的菜单树能够在构建期解析到真实页面组件。
 */
const backendMenuBaselinePayload = [
  {
    name: 'System',
    path: '/system',
    component: 'BasicLayout',
    meta: { title: '系统管理', icon: 'lucide:settings-2', order: 100 },
    children: [
      {
        name: 'SystemUser',
        path: '/system/user',
        component: 'system/user/index',
        meta: { title: '用户管理', icon: 'lucide:users', order: 1 },
      },
      {
        name: 'SystemRole',
        path: '/system/role',
        component: 'system/role/index',
        meta: { title: '角色管理', icon: 'lucide:shield-check', order: 2 },
      },
      {
        name: 'SystemMenu',
        path: '/system/menu',
        component: 'system/menu/index',
        meta: { title: '菜单管理', icon: 'lucide:list-tree', order: 3 },
      },
      {
        name: 'SystemPermissionGroup',
        path: '/system/permission-group',
        component: 'system/permission-group/index',
        meta: { title: '权限组', icon: 'lucide:layers', order: 4 },
      },
      {
        name: 'SystemPermission',
        path: '/system/permission',
        component: 'system/permission/index',
        meta: { title: '权限池', icon: 'lucide:key-round', order: 5 },
      },
      {
        name: 'SystemDepartment',
        path: '/system/department',
        component: 'system/organization/department/index',
        meta: { title: '部门管理', icon: 'lucide:network', order: 6 },
      },
      {
        name: 'SystemPost',
        path: '/system/post',
        component: 'system/organization/position/index',
        meta: { title: '岗位管理', icon: 'lucide:briefcase', order: 7 },
      },
      {
        name: 'SystemDict',
        path: '/system/dict',
        component: 'system/dict/index',
        meta: { title: '字典管理', icon: 'lucide:book-text', order: 8 },
      },
      {
        name: 'SystemConfig',
        path: '/system/config',
        component: 'system/config/index',
        meta: { title: '系统配置', icon: 'lucide:settings', order: 9 },
      },
      {
        name: 'SystemCron',
        path: '/system/cron',
        component: 'system/cron/index',
        meta: { title: '定时任务', icon: 'lucide:alarm-clock', order: 10 },
      },
      {
        name: 'SystemLogCenter',
        path: '/system/log-center',
        component: 'system/log-center/index',
        meta: { title: '日志中心', icon: 'lucide:scroll-text', order: 11 },
      },
      {
        name: 'SystemBlacklist',
        path: '/system/blacklist',
        component: 'system/blacklist/index',
        meta: { title: '黑名单', icon: 'lucide:ban', order: 12 },
      },
      {
        name: 'SystemDataPolicy',
        path: '/system/data-policy',
        component: 'system/data-policy/index',
        meta: { title: '数据策略', icon: 'lucide:shield-half', order: 13 },
      },
      {
        name: 'SystemVerificationDelivery',
        path: '/system/verification-delivery',
        component: 'system/verification-delivery/index',
        meta: { title: '验证码投递', icon: 'lucide:mail-check', order: 14 },
      },
      {
        name: 'SystemNotice',
        path: '/system/notice',
        component: 'system/notice/index',
        meta: { title: '通知公告', icon: 'lucide:megaphone', order: 12 },
      },
      {
        name: 'SystemOnlineUser',
        path: '/system/online-user',
        component: 'system/online-user/index',
        meta: { title: '在线用户', icon: 'lucide:users', order: 13 },
      },
      {
        name: 'SystemMonitorHost',
        path: '/system/monitor',
        component: 'system/monitor/index',
        meta: { title: '服务监控', icon: 'lucide:activity', order: 14 },
      },
      {
        name: 'SystemServeLicense',
        path: '/system/serve-license',
        component: 'system/serve-license/index',
        meta: { title: '服务许可证', icon: 'lucide:key-round', order: 15 },
      },
    ],
  },
  {
    name: 'Tool',
    path: '/tool',
    component: 'BasicLayout',
    meta: { title: '开发工具', icon: 'lucide:wrench', order: 110 },
    children: [
      {
        name: 'ToolCodegen',
        path: '/tool/codegen',
        component: 'tool/codegen/index',
        meta: { title: '代码生成', icon: 'lucide:file-code-2', order: 1 },
      },
      {
        name: 'ToolAddons',
        path: '/tool/addons',
        component: 'tool/addons/index',
        meta: { title: '插件管理', icon: 'lucide:puzzle', order: 2 },
      },
    ],
  },
];

describe('convertBackendRoutes 与后端菜单基线', () => {
  it('解析后端 /menu/all 基线载荷并让每个叶子落到真实页面组件', () => {
    const routes = convertBackendRoutes(backendMenuBaselinePayload);

    expect(routes).toHaveLength(2);
    const system = routes[0];
    expect(system?.name).toBe('System');
    expect(system?.path).toBe('/system');
    // 系统管理目录覆盖 V0044/V0045/V0048/V0051 种下的全部页面。
    // The system directory covers every page seeded by V0044, V0045, V0048, and V0051.
    expect(system?.children).toHaveLength(18);
    expect(routes[1]?.name).toBe('Tool');
    expect(routes[1]?.children).toHaveLength(2);

    for (const group of routes) {
      for (const child of group.children ?? []) {
        // 组件必须是构建期解析出的加载器，而不是被静默丢弃为 undefined。
        // The component must be a loader resolved at build time instead of being silently dropped to undefined.
        expect(typeof child.component).toBe('function');
        expect(
          (child.meta as { title?: string } | undefined)?.title,
        ).toBeTruthy();
      }
    }
  });

  it('后端引用了不存在的页面组件时直接报错', () => {
    expect(() =>
      convertBackendRoutes([
        {
          name: 'MissingPage',
          path: '/system/missing',
          component: 'system/not-exist/index',
        },
      ]),
    ).toThrowError(/backend route/iu);
  });
});

describe('mergeRoutesByName', () => {
  const frontendComponent = () => Promise.resolve({ default: {} });

  it('同名路由以后端为准，并把后端未声明的组件与跳转留给前端', () => {
    const backend = [
      route({
        name: 'SystemUser',
        path: '/system/user',
        meta: { title: '后端标题', permission: 'sys:user:list' },
      }),
    ];
    const frontend = [
      route({
        component: frontendComponent,
        name: 'SystemUser',
        path: '/system/old-user',
        redirect: '/system/old-user/list',
        meta: { icon: 'lucide:users', order: 1, title: '前端标题' },
      }),
    ];

    const [merged] = mergeRoutesByName(backend, frontend);

    // 后端声明过的字段以后端为准。
    expect(merged?.path).toBe('/system/user');
    expect((merged?.meta as { title?: string })?.title).toBe('后端标题');
    expect((merged?.meta as { permission?: string })?.permission).toBe(
      'sys:user:list',
    );
    // 后端没有声明的字段继续由前端提供，否则页面会失去实现。
    expect(merged?.component).toBe(frontendComponent);
    expect(merged?.redirect).toBe('/system/old-user/list');
    expect((merged?.meta as { icon?: string })?.icon).toBe('lucide:users');
    expect((merged?.meta as { order?: number })?.order).toBe(1);
  });

  it('保留后端没有声明的本地菜单', () => {
    const backend = [route({ name: 'System', path: '/system' })];
    const frontend = [
      route({ name: 'System', path: '/system' }),
      route({ name: 'Dashboard', path: '/dashboard' }),
    ];

    const merged = mergeRoutesByName(backend, frontend);

    expect(merged.map((item) => item.name)).toEqual(['System', 'Dashboard']);
  });

  it('递归合并且不丢失后端的子路由', () => {
    const backend = [
      route({
        name: 'System',
        path: '/system',
        children: [
          route({ name: 'SystemUser', path: '/system/user' }),
          route({ name: 'SystemRole', path: '/system/role' }),
        ],
      }),
    ];
    const frontend = [
      route({
        name: 'System',
        path: '/system-old',
        children: [
          route({
            component: frontendComponent,
            name: 'SystemUser',
            path: '/system/user-old',
          }),
          route({ name: 'SystemOrganization', path: '/system/organization' }),
        ],
      }),
    ];

    const [merged] = mergeRoutesByName(backend, frontend);
    const children = merged?.children ?? [];

    expect(merged?.path).toBe('/system');
    expect(children.map((item) => item.name)).toEqual([
      'SystemUser',
      'SystemRole',
      'SystemOrganization',
    ]);
    // 后端子路由没有组件时仍然使用前端实现。
    expect(children[0]?.component).toBe(frontendComponent);
    // 后端声明过的子路由路径优先。
    expect(children[0]?.path).toBe('/system/user');
    expect(children[1]?.path).toBe('/system/role');
  });
});

describe('mixed 模式下后端菜单与本地示例路由共存', () => {
  /** 与路由注册表一致的重复判定：名称与解析后的完整路径都必须唯一。 */
  function collectDuplicates(routes: readonly RouteRecordRaw[]): string[] {
    const names = new Set<string>();
    const paths = new Set<string>();
    const duplicates: string[] = [];

    const walk = (items: readonly RouteRecordRaw[], parent = ''): void => {
      for (const item of items) {
        const name = typeof item.name === 'string' ? item.name : '';
        if (names.has(name)) duplicates.push(`name:${name}`);
        names.add(name);

        const path = item.path;
        const fullPath = (
          path.startsWith('/') ? path : `${parent.replace(/\/$/u, '')}/${path}`
        ).replaceAll(/\/+/gu, '/');
        if (paths.has(fullPath)) duplicates.push(`path:${fullPath}`);
        paths.add(fullPath);

        if (item.children?.length) walk(item.children, fullPath);
      }
    };

    walk(routes);
    return duplicates;
  }

  it('同名路由合并后不会出现重复名称或重复路径', () => {
    const backend = convertBackendRoutes(backendMenuBaselinePayload, true);
    const frontend = [...exampleRoutes, ...operationRoutes, dashboardRoute];

    const merged = mergeRoutesByName(backend, frontend);

    // 本地示例路由把部门/岗位挂在 /system/organization 下，如果沿用与后端相同的
    // `SystemDepartment` 名称，路由注册会直接抛「Duplicate or reserved access route name」
    // 让整站进入 500，因此这里锁定合并结果的身份唯一性。
    expect(collectDuplicates(merged)).toEqual([]);
  });

  it('后端菜单与本地示例路由指向同一批系统页面', () => {
    const backend = convertBackendRoutes(backendMenuBaselinePayload, true);
    const frontend = [...exampleRoutes, ...operationRoutes, dashboardRoute];

    const merged = mergeRoutesByName(backend, frontend);
    const names = new Set<string>();
    const walk = (items: readonly RouteRecordRaw[]): void => {
      for (const item of items) {
        if (typeof item.name === 'string') names.add(item.name);
        if (item.children?.length) walk(item.children);
      }
    };
    walk(merged);

    for (const expected of [
      'System',
      'SystemUser',
      'SystemRole',
      'SystemMenu',
      'SystemPermissionGroup',
      'SystemPermission',
      'SystemDepartment',
      'SystemPost',
    ]) {
      expect(names.has(expected)).toBe(true);
    }
  });
});

describe('后端目录与首页使用同一路由地址（V0052 真实载荷形态）', () => {
  /** V0052 把 DashboardHome 的 route_path 也写成 /dashboard，与父目录完全一致。 */
  const dashboardPayload = [
    {
      name: 'Dashboard',
      path: '/dashboard',
      component: 'BasicLayout',
      meta: { title: '工作台', icon: 'lucide:layout-dashboard', order: 1 },
      children: [
        {
          name: 'DashboardHome',
          path: '/dashboard',
          component: 'dashboard/index',
          meta: { title: '工作台' },
        },
      ],
    },
  ];

  function collectFullPaths(
    routes: readonly RouteRecordRaw[],
    parent = '',
  ): string[] {
    return routes.flatMap((item) => {
      const path = item.path;
      const fullPath =
        (path.startsWith('/') || !parent
          ? path
          : `${parent.replace(/\/$/u, '')}/${path}`
        ).replaceAll(/\/+/gu, '/') || '/';
      return [fullPath, ...collectFullPaths(item.children ?? [], fullPath)];
    });
  }

  it('把与父目录同地址的子路由收敛成 index 子路由', () => {
    const routes = convertBackendRoutes(dashboardPayload);

    expect(routes[0]?.path).toBe('/dashboard');
    expect(routes[0]?.children).toHaveLength(1);
    // 空路径 = 父路由自身的页面，注册时不会与父路由的 /dashboard 冲突。
    expect(routes[0]?.children?.[0]?.path).toBe('');
    expect(routes[0]?.children?.[0]?.name).toBe('DashboardHome');
  });

  it('mixed 合并后地址唯一，并且仍然保留 /dashboard/overview', () => {
    const backend = convertBackendRoutes(dashboardPayload, true);
    const merged = mergeRoutesByName(backend, [dashboardRoute]);
    const paths = collectFullPaths(merged);

    expect(paths.filter((path) => path === '/dashboard')).toHaveLength(1);
    expect(paths).toContain('/dashboard/overview');
    expect(merged).toHaveLength(1);
  });

  it('后端改名但地址不变时按路径兜底合并', () => {
    const backend = convertBackendRoutes(
      [
        {
          name: 'DashboardRenamed',
          path: '/dashboard',
          component: 'dashboard/index',
          meta: { title: '工作台' },
        },
      ],
      true,
    );
    const merged = mergeRoutesByName(backend, [dashboardRoute]);
    const paths = collectFullPaths(merged);

    expect(merged).toHaveLength(1);
    expect(merged[0]?.name).toBe('DashboardRenamed');
    expect(new Set(paths).size).toBe(paths.length);
    expect(
      merged[0]?.children?.some((item) => item.name === 'DashboardOverview'),
    ).toBe(true);
  });

  it('mixed 模式跑完整生成流程后不再产生重复地址', async () => {
    const { default: MenuAPI } = await import('@/api/core/menu');
    // MenuAPI 是普通对象而非类实例，这里只是取模块方法的 spy 句柄，不存在 this 丢失。
    // oxlint-disable-next-line typescript/unbound-method
    vi.mocked(MenuAPI.getMenusApi).mockResolvedValue(dashboardPayload as never);

    const routes = await generateAccessibleRoutes('mixed', ['admin']);
    const paths = collectFullPaths(routes);
    const names = routes.flatMap(function collect(item): string[] {
      return [
        ...(typeof item.name === 'string' ? [item.name] : []),
        ...(item.children ?? []).flatMap(collect),
      ];
    });

    expect(new Set(paths).size).toBe(paths.length);
    expect(new Set(names).size).toBe(names.length);
    expect(paths).toContain('/dashboard');
    expect(paths).toContain('/dashboard/overview');
  });

  it('后端菜单构成 redirect 环时抛错，不把白屏留给运行时', async () => {
    const { default: MenuAPI } = await import('@/api/core/menu');
    // oxlint-disable-next-line typescript/unbound-method
    vi.mocked(MenuAPI.getMenusApi).mockResolvedValue([
      {
        component: 'BasicLayout',
        meta: { title: 'A' },
        name: 'CycleA',
        path: '/cycle-a',
        redirect: '/cycle-b',
      },
      {
        component: 'BasicLayout',
        meta: { title: 'B' },
        name: 'CycleB',
        path: '/cycle-b',
        redirect: '/cycle-a',
      },
    ] as never);

    await expect(
      generateAccessibleRoutes('backend', ['admin']),
    ).rejects.toThrow(/Redirect cycle detected/u);
  });

  it('目录 redirect 指向自身（配合 index 子路由）不算环', async () => {
    const { default: MenuAPI } = await import('@/api/core/menu');
    // oxlint-disable-next-line typescript/unbound-method
    vi.mocked(MenuAPI.getMenusApi).mockResolvedValue([
      {
        // 后端把目录与其首页写成同一个地址，转换后子路由会收敛成 index 子路由。
        children: [
          { component: 'dashboard/index', name: 'SelfIndex', path: '/self' },
        ],
        component: 'BasicLayout',
        meta: { title: 'Self' },
        name: 'SelfDir',
        path: '/self',
      },
    ] as never);

    await expect(
      generateAccessibleRoutes('backend', ['admin']),
    ).resolves.toBeTruthy();
  });
});
