import type { Page, Route } from '@playwright/test';

import { expect, test } from '@playwright/test';

/**
 * 后端 `q_sys_menu` 里目录与首页共用同一个 route_path 的容错。
 *
 * 线上问题：V0052 种下的工作台菜单是 `Dashboard /dashboard` + `DashboardHome /dashboard`，
 * 两行路径完全相同。前端把它当作两条路由注册，注册表直接抛
 * `Duplicate or reserved access route path: /dashboard`，守卫捕获后跳 /exception/500，
 * 于是「首次登录就 500」。
 *
 * 期望行为：与父目录同路径的子路由收敛成 index 子路由（path ''），
 * `/dashboard` 渲染工作台首页，`/dashboard/overview` 仍然可用（登录默认落地页）。
 */
const business = (data: unknown): string =>
  JSON.stringify({ code: 0, data, message: 'ok' });

/** 与 V0052 迁移脚本一致的载荷：DashboardHome 的 path 也是 `/dashboard`。 */
const BACKEND_MENUS = [
  {
    children: [
      {
        component: 'dashboard/index',
        meta: { icon: 'lucide:layout-dashboard', order: 1, title: '工作台' },
        name: 'DashboardHome',
        path: '/dashboard',
      },
    ],
    component: 'BasicLayout',
    meta: { icon: 'lucide:layout-dashboard', order: 1, title: '工作台' },
    name: 'Dashboard',
    path: '/dashboard',
  },
  {
    children: [
      {
        component: 'system/user/index',
        meta: { icon: 'lucide:users', order: 1, title: '用户管理' },
        name: 'SystemUser',
        path: '/system/user',
      },
    ],
    component: 'BasicLayout',
    meta: { icon: 'lucide:settings', order: 100, title: '系统管理' },
    name: 'System',
    path: '/system',
  },
];

async function mockApi(page: Page): Promise<void> {
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route: Route) => {
      const { pathname } = new URL(route.request().url());
      const responses: Record<string, unknown> = {
        '/api/auth/captcha': { enabled: false },
        '/api/auth/codes': ['dashboard:view'],
        '/api/auth/login': { accessToken: 'dashboard-index-token' },
        '/api/menu/all': BACKEND_MENUS,
        '/api/user/info': {
          id: '62',
          name: '超级管理员',
          roles: ['super-admin'],
        },
      };
      if (!(pathname in responses)) {
        await route.fulfill({ status: 404 });
        return;
      }
      await route.fulfill({
        body: business(responses[pathname]),
        contentType: 'application/json',
        status: 200,
      });
    },
  );
}

test('后端目录与首页同路径时，首次登录不再跳 500', async ({ page }) => {
  const accessErrors: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Failed to initialize access routes')) {
      accessErrors.push(message.text());
    }
  });

  await mockApi(page);
  await page.goto('/auth/login');
  await page.locator('#login-account').fill('super');
  await page.locator('#login-password').fill('super-password');
  await page.getByRole('button', { name: '登录', exact: true }).click();

  // 默认落地页仍然是 /dashboard/overview，而不是 /exception/500。
  await expect(page).toHaveURL(/\/dashboard\/overview$/u, { timeout: 20_000 });
  expect(accessErrors).toEqual([]);

  // 后端菜单照常生效，工作台与系统管理都在侧边栏里。
  await expect(page.getByText('工作台', { exact: true }).first()).toBeVisible({
    timeout: 15_000,
  });
  await expect(
    page.getByText('系统管理', { exact: true }).first(),
  ).toBeVisible();

  // 目录自身的地址也可直达，渲染的是首页组件而不是空白页。
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/dashboard$/u, { timeout: 15_000 });
});
