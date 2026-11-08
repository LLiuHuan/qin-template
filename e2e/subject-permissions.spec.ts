import type { Page, Route } from '@playwright/test';

import { expect, test } from '@playwright/test';

/**
 * 主体直接权限（ALLOW/DENY）编辑契约。
 *
 * 后端对直接权限有三条硬校验，界面必须在提交前就挡住，否则用户只会看到一条
 * 服务端错误：权限码必须存在于启用中的权限池、过期时间必须为 0 或晚于当前时间、
 * 同一权限码不能重复。这里同时锁定提交载荷与完整替换语义。
 */
const business = (data: unknown): string =>
  JSON.stringify({ code: 0, data, message: 'ok' });

const VALID_CODE = 'sys:user:list';
const OTHER_CODE = 'sys:user:edit';
const DISABLED_CODE = 'sys:legacy:removed';

const CODES = [
  'sys:permission-group:list',
  'sys:permission-group:edit',
  'sys:permission-group:delete',
  'sys:permission-group-binding:view',
  'sys:permission-group-binding:edit',
  'sys:subject-permission:view',
  'sys:subject-permission:edit',
  'sys:permission:list',
];

interface MockState {
  /** GET /subject-permissions 返回的已存授权。 */
  permissions: { effect: string; expireAt: number; permission: string }[];
}

async function mockApi(page: Page, state: MockState): Promise<void> {
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route: Route) => {
      const { pathname, searchParams } = new URL(route.request().url());
      // 后端按请求参数回显主体信息，mock 也必须一致，否则会掩盖真实契约差异。
      if (
        pathname === '/api/admin/subject-permissions' &&
        route.request().method() === 'GET'
      ) {
        await route.fulfill({
          body: business({
            permissions: state.permissions,
            subjectId: Number(searchParams.get('subjectId')),
            subjectType: searchParams.get('subjectType'),
          }),
          contentType: 'application/json',
          status: 200,
        });
        return;
      }
      const responses: Record<string, unknown> = {
        '/api/admin/permission-groups': { list: [] },
        '/api/admin/permissions': {
          list: [
            {
              description: '查看用户列表',
              id: 1,
              permission: VALID_CODE,
              status: 1,
            },
            {
              description: '编辑用户',
              id: 2,
              permission: OTHER_CODE,
              status: 1,
            },
            {
              description: '已停用的历史权限',
              id: 3,
              permission: DISABLED_CODE,
              status: 2,
            },
          ],
        },
        '/api/auth/captcha': { enabled: false },
        '/api/auth/codes': CODES,
        '/api/auth/login': { accessToken: 'direct-permission-token' },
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

function directPanel(page: Page) {
  return page.locator('section').filter({ hasText: '主体直接权限' });
}

async function openPanel(page: Page, state: MockState): Promise<void> {
  await mockApi(page, state);
  await page.goto('/auth/login');
  await page.locator('#login-account').fill('super');
  await page.locator('#login-password').fill('super-password');
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/overview$/u, { timeout: 20_000 });
  await page.goto('/system/permission-group');

  const panel = directPanel(page);
  await expect(panel).toBeVisible({ timeout: 15_000 });
  await panel.getByLabel('主体类型').click();
  await page.getByRole('option', { name: '角色', exact: true }).click();
  await panel.getByLabel('主体ID').fill('16');
  await panel.getByRole('button', { name: '读取直接权限' }).click();
}

test('读取已存授权后按完整替换提交 ALLOW 与 DENY', async ({ page }) => {
  const state: MockState = {
    permissions: [{ effect: 'deny', expireAt: 0, permission: OTHER_CODE }],
  };
  await openPanel(page, state);

  const panel = directPanel(page);
  // 已存授权直接渲染成可编辑行。
  await expect(panel.getByText(OTHER_CODE)).toBeVisible({ timeout: 10_000 });

  await panel.getByRole('button', { name: '添加权限' }).click();
  const request = page.waitForRequest(
    (candidate) =>
      candidate.url().includes('/api/admin/subject-permissions') &&
      candidate.method() === 'PUT',
  );
  await panel.getByRole('button', { name: '保存' }).click();
  const payload = (await request).postDataJSON() as {
    permissions: { effect: string; expireAt: number; permission: string }[];
    subjectId: number;
    subjectType: string;
  };

  expect(payload.subjectType).toBe('role');
  expect(payload.subjectId).toBe(16);
  // 第一行来自服务端（DENY），第二行是新增行（默认 ALLOW + 长期有效）。
  expect(payload.permissions).toEqual([
    { effect: 'deny', expireAt: 0, permission: OTHER_CODE },
    { effect: 'allow', expireAt: 0, permission: VALID_CODE },
  ]);
});

test('拒绝提交已停用或池外的权限码', async ({ page }) => {
  const state: MockState = {
    permissions: [{ effect: 'allow', expireAt: 0, permission: DISABLED_CODE }],
  };
  await openPanel(page, state);

  const panel = directPanel(page);
  await expect(panel.getByText('权限码不在启用中的权限池内')).toBeVisible({
    timeout: 10_000,
  });
  await expect(panel.getByRole('button', { name: '保存' })).toBeDisabled();
});

test('拒绝提交已过期的过期时间', async ({ page }) => {
  const state: MockState = {
    // 1 是 1970 年，必然已经过期。
    permissions: [{ effect: 'allow', expireAt: 1, permission: VALID_CODE }],
  };
  await openPanel(page, state);

  const panel = directPanel(page);
  await expect(panel.getByText('已过期')).toBeVisible({ timeout: 10_000 });
  await expect(panel.getByRole('button', { name: '保存' })).toBeDisabled();
});

test('重复权限码会被拦下并给出提示', async ({ page }) => {
  const state: MockState = {
    permissions: [
      { effect: 'allow', expireAt: 0, permission: VALID_CODE },
      { effect: 'deny', expireAt: 0, permission: VALID_CODE },
    ],
  };
  await openPanel(page, state);

  const panel = directPanel(page);
  await expect(
    panel.getByText('存在重复的权限码，请删除重复行后再保存。'),
  ).toBeVisible({ timeout: 10_000 });
  await expect(panel.getByRole('button', { name: '保存' })).toBeDisabled();
});

test('删除行后可以清空主体直接权限', async ({ page }) => {
  const state: MockState = {
    permissions: [{ effect: 'allow', expireAt: 0, permission: VALID_CODE }],
  };
  await openPanel(page, state);

  const panel = directPanel(page);
  await panel.getByRole('button', { name: '删除' }).first().click();

  await expect(panel.getByText('该主体没有直接权限')).toBeVisible();

  const request = page.waitForRequest(
    (candidate) =>
      candidate.url().includes('/api/admin/subject-permissions') &&
      candidate.method() === 'PUT',
  );
  await panel.getByRole('button', { name: '保存' }).click();
  expect((await request).postDataJSON()).toMatchObject({ permissions: [] });
});
