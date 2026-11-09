import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

/**
 * 删除确认流程的回归用例。
 *
 * 确认按钮会先关闭弹窗，若把弹窗可见性直接绑定在 `deleteTarget` 上，
 * 关闭回调会先清空目标，导致删除请求永远不会发出。这里覆盖平铺行（岗位）
 * 与树节点（部门）两种形态，确保目标在整个 click 回调期间仍然可用。
 */
const business = (data: unknown): string =>
  JSON.stringify({ code: 0, data, message: 'ok' });

const CODES = [
  'sys:post:list',
  'sys:post:edit',
  'sys:post:delete',
  'sys:post:status',
  'sys:dept:list',
  'sys:dept:view',
  'sys:dept:edit',
  'sys:dept:delete',
  'sys:dept:option',
];

const POST_ROW = {
  id: 4,
  code: 'ceo',
  name: '董事长',
  remark: '',
  sort: 1,
  status: 1,
};

const DEPT_ROW = {
  id: 1,
  pid: 0,
  name: 'Qin Admin 集团',
  code: 'HQ',
  type: 'company',
  sort: 1,
  status: 1,
  leader: '超级管理员',
  level: 1,
  tree: '',
};

async function mockApi(page: Page): Promise<void> {
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const { pathname } = new URL(route.request().url());
      const responses: Record<string, unknown> = {
        '/api/admin/dept/delete': {},
        '/api/admin/dept/list': { ids: [1], list: [DEPT_ROW] },
        '/api/admin/dept/max-sort': { sort: 1 },
        '/api/admin/dept/tree-option': [
          { id: 1, pid: 0, name: 'Qin Admin 集团', disabled: false },
        ],
        '/api/admin/post/delete': {},
        '/api/admin/post/list': {
          list: [POST_ROW],
          page: 1,
          pageSize: 10,
          pageCount: 1,
          totalCount: 1,
        },
        '/api/admin/post/max-sort': { sort: 1 },
        '/api/auth/captcha': { enabled: false },
        '/api/auth/codes': CODES,
        '/api/auth/login': { accessToken: 'temp-token' },
        '/api/menu/all': [],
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

async function open(page: Page, path: string): Promise<void> {
  await mockApi(page);
  await page.goto('/auth/login');
  await page.locator('#login-account').fill('super');
  await page.locator('#login-password').fill('super-password');
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/overview$/u, { timeout: 20_000 });
  await page.goto(path);
  await expect(page.getByRole('table').first()).toBeVisible({
    timeout: 15_000,
  });
}

test('岗位页删除确认会发出删除请求', async ({ page }) => {
  await open(page, '/system/organization/position');
  await page
    .getByRole('row')
    .filter({ hasText: 'ceo' })
    .getByRole('button', { name: '删除' })
    .click();
  const alert = page.getByRole('alertdialog');
  await expect(alert).toBeVisible();
  const request = page.waitForRequest(
    (candidate) =>
      candidate.url().includes('/api/admin/post/delete') &&
      candidate.method() === 'POST',
  );
  await alert.getByRole('button', { name: '确认' }).click();
  expect((await request).postDataJSON()).toMatchObject({ id: 4 });
});

test('部门页删除确认会发出删除请求', async ({ page }) => {
  await open(page, '/system/organization/department');
  await page
    .getByRole('row')
    .filter({ hasText: 'Qin Admin 集团' })
    .getByRole('button', { name: '删除' })
    .click();
  const alert = page.getByRole('alertdialog');
  await expect(alert).toBeVisible();
  const request = page.waitForRequest(
    (candidate) =>
      candidate.url().includes('/api/admin/dept/delete') &&
      candidate.method() === 'POST',
  );
  await alert.getByRole('button', { name: '确认' }).click();
  expect((await request).postDataJSON()).toMatchObject({ id: 1 });
});
