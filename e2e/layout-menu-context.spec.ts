import type { Page, Route } from '@playwright/test';

import { expect, test } from '@playwright/test';

/**
 * 第 2 批布局正确性回归（对应 vben `533e24646` / `ddc2bdd14`）。
 *
 * 1. **目录与其默认页同地址**：后端把 `Dashboard /dashboard` 与
 *    `DashboardHome /dashboard` 写成同一条路径时，前端收敛成 index 子路由。
 *    此时点击该地址必须真的导航，而不是被当成"不可导航的目录"吞掉。
 * 2. **菜单外页面不改变菜单上下文**：个人中心这类 `isHide` 路由不在菜单树里，
 *    双列布局下不能因此把第二列回落到第一个分组（第一分组无子项时整列消失）。
 */
const business = (data: unknown): string =>
  JSON.stringify({ code: 0, data, message: 'ok' });

const SAME_PATH_MENUS = [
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

async function mockApi(page: Page, menus: unknown[]): Promise<void> {
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route: Route) => {
      const { pathname } = new URL(route.request().url());
      const responses: Record<string, unknown> = {
        '/api/auth/captcha': { enabled: false },
        '/api/auth/codes': ['dashboard:view'],
        '/api/auth/login': { accessToken: 'layout-token' },
        '/api/menu/all': menus,
        '/api/user/info': {
          id: '62',
          homePath: '/dashboard',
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

async function login(page: Page, menus: unknown[]): Promise<void> {
  await mockApi(page, menus);
  await page.goto('/auth/login');
  await page.locator('#login-account').fill('super');
  await page.locator('#login-password').fill('super-password');
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/u, { timeout: 20_000 });
}

/** 打开偏好设置并切换到指定布局（走真实用户路径，不直接写 localStorage）。 */
async function switchLayout(page: Page, label: string): Promise<void> {
  await page.getByRole('button', { name: '打开偏好设置' }).click();
  await page.getByRole('tab', { name: '布局' }).click();
  await page.getByRole('button', { name: label }).click();
  await page.keyboard.press('Escape');
}

test('目录与默认页同地址时，点击该菜单项仍能导航', async ({ page }) => {
  await login(page, SAME_PATH_MENUS);

  // 先离开工作台，才能证明点击是"重新导航"而不是原地不动。
  // 侧边菜单项是 button（无 href），子级需要先展开目录。
  await page.getByRole('button', { name: '系统管理' }).click();
  await page.getByRole('button', { name: '用户管理' }).click();
  await expect(page).toHaveURL(/\/system\/user$/u, { timeout: 15_000 });

  // 展开工作台目录（目录本身只展开不导航），再点它同地址的 index 子页。
  // 修复前 findMenuByPath 先命中父目录（有 children），子页点击被当作"目录点击"吞掉。
  const mainNav = page.getByRole('navigation', { name: '主菜单' });
  await mainNav.getByRole('button', { name: '工作台' }).first().click();
  await mainNav.getByRole('button', { name: '工作台' }).nth(1).click();
  await expect(page).toHaveURL(/\/dashboard(\/overview)?$/u, {
    timeout: 15_000,
  });
});

test('双列布局下打开菜单外页面，第二列仍保留上一分组', async ({ page }) => {
  await login(page, SAME_PATH_MENUS);
  await switchLayout(page, '混合双列');

  // 进入"系统管理"分组，让第二列显示用户管理。
  await page.getByRole('button', { name: '系统管理' }).first().click();
  await expect(page.getByRole('button', { name: '用户管理' })).toBeVisible();

  // 个人中心不在菜单树里：第二列必须继续显示系统管理分组，而不是消失/跳组。
  await page.getByRole('button', { name: '超级管理员的用户菜单' }).click();
  await page.getByRole('menuitem', { name: '个人中心' }).click();
  await expect(page).toHaveURL(/\/account\/profile$/u, { timeout: 15_000 });
  await expect(page.getByRole('button', { name: '用户管理' })).toBeVisible();
});
