import type { Page, Route } from '@playwright/test';

import { expect, test } from '@playwright/test';

/**
 * 内容区最大化后按 Esc 应该还原（键盘可达性）。
 *
 * 需求来源：vben 近半年更新对照里的一条 P3——最大化只提供标签栏右上角的小按钮，
 * 键盘用户最大化之后除了再点一次鼠标没有别的出路。
 *
 * 这里只验证"按键能还原"这一条主线；浮层自己吃 Esc 的分支（弹窗打开时 Esc 只关
 * 弹窗、不还原最大化）在 `use-maximize-escape.ts` 里用选择器白名单实现，需要真实
 * 浮层，放在单测里构造成本高于收益。
 */
const business = (data: unknown): string =>
  JSON.stringify({ code: 0, data, message: 'ok' });

const MENUS = [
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
];

async function mockApi(page: Page): Promise<void> {
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route: Route) => {
      const { pathname } = new URL(route.request().url());
      const responses: Record<string, unknown> = {
        '/api/auth/captcha': { enabled: false },
        '/api/auth/codes': ['dashboard:view'],
        '/api/auth/login': { accessToken: 'escape-token' },
        '/api/menu/all': MENUS,
        '/api/user/info': {
          homePath: '/dashboard',
          id: '62',
          name: '超级管理员',
          roles: ['super-admin'],
        },
        '/api/user/profile': {},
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

async function login(page: Page): Promise<void> {
  await mockApi(page);
  await page.goto('/auth/login');
  await page.locator('#login-account').fill('super');
  await page.locator('#login-password').fill('super-password');
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/u, { timeout: 20_000 });
}

test('内容区最大化后按 Esc 可以还原', async ({ page }) => {
  await login(page);

  const maximize = page.getByRole('button', { name: '内容区最大化' });
  await maximize.click();

  // 最大化后同一个按钮变成"退出内容区最大化"，用它判断状态已经切换。
  const unmaximize = page.getByRole('button', { name: '退出内容区最大化' });
  await expect(unmaximize).toBeVisible();

  // 焦点随便落在内容区里，模拟键盘用户当前的位置。
  await page.locator('body').click();
  await page.keyboard.press('Escape');

  await expect(
    page.getByRole('button', { name: '内容区最大化' }),
  ).toBeVisible();
  await expect(unmaximize).toHaveCount(0);
});
