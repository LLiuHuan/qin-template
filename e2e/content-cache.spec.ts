import type { Page, Route } from '@playwright/test';

import { expect, test } from '@playwright/test';

/**
 * 页面缓存的代次驱逐（对应 vben `f38b4bd8c` #8487 的缓存键一致性思路）。
 *
 * 关闭页签后，KeepAlive 里的旧实例仍留在缓存中；如果重新打开时缓存键没变，
 * Vue 会直接复用旧实例，用户看到的是"上次离开时的表单内容"和"改过的筛选条件"。
 * 这里用用户管理页的筛选输入框作为观察点：填写 → 关闭页签 → 从菜单重新进入，
 * 输入框必须为空（新实例），而不是残留上一次的输入。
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

const USER_LIST = {
  list: [],
  page: 1,
  pageCount: 0,
  pageSize: 10,
  totalCount: 0,
};

async function mockApi(page: Page): Promise<void> {
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route: Route) => {
      const { pathname } = new URL(route.request().url());
      const responses: Record<string, unknown> = {
        '/api/admin/dept/tree-option': [],
        '/api/admin/role/option': { list: [] },
        '/api/admin/user/list': USER_LIST,
        '/api/auth/captcha': { enabled: false },
        '/api/auth/codes': ['dashboard:view'],
        '/api/auth/login': { accessToken: 'cache-token' },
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

/** 通过侧边菜单进入用户管理（不直接 goto，保持页签由真实导航产生）。 */
async function openUserPage(page: Page): Promise<void> {
  await page.getByRole('button', { name: '系统管理' }).click();
  await page.getByRole('button', { name: '用户管理' }).click();
  await expect(page).toHaveURL(/\/system\/user$/u, { timeout: 15_000 });
}

test('关闭页签后重新打开同一页面，表单状态不会残留', async ({ page }) => {
  await login(page);
  await openUserPage(page);

  // 找到一个确定的筛选输入框：账号筛选是 DataPanel 里的第一个 Input。
  const accountFilter = page
    .locator('label')
    .filter({ hasText: '账号' })
    .locator('input')
    .first();
  await accountFilter.fill('残留标记');
  await expect(accountFilter).toHaveValue('残留标记');

  // 关闭当前页签：页签的关闭按钮 aria-label 形如「关闭 用户管理」。
  await page.getByRole('button', { name: '关闭 用户管理' }).click();
  await expect(page).not.toHaveURL(/\/system\/user$/u, { timeout: 15_000 });

  // 从菜单重新进入：缓存键带上了新代次，必须拿到新实例。
  await openUserPage(page);
  await expect(accountFilter).toHaveValue('');
});
