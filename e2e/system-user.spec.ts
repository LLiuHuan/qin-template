import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

/**
 * 用户管理页面的前后端契约用例。
 *
 * 全部使用 mock 数据，重点锁住两条后端硬约束：
 * 1. 修改已有用户时 status 必须原样回传，状态变更只能走 `/admin/user/status`；
 * 2. 修改已有用户时不提交 password，密码变更只能走 `/admin/user/pwd/reset`。
 */
const business = (data: unknown): string =>
  JSON.stringify({ code: 0, data, message: 'ok' });

const USER_ROW = {
  id: 62,
  userName: 'super',
  nickName: '超级管理员',
  gender: 1,
  email: 'super@example.com',
  mobile: '13800000000',
  status: 1,
  address: '总部',
  remark: '内置管理员',
  roleIds: [15],
  roleNames: ['超级管理员'],
  deptIds: [1],
  deptNames: ['Qin Admin 集团'],
  createdAt: 1789615399,
};

const EMPTY_ROW = {
  id: 64,
  userName: 'auditor',
  nickName: 'auditor',
  gender: 0,
  email: '',
  mobile: '',
  status: 2,
  address: '',
  remark: '',
  roleIds: [],
  roleNames: [],
  deptIds: [],
  deptNames: [],
  createdAt: 1789619290,
};

const PERMISSION_CODES = [
  'sys:user:list',
  'sys:user:view',
  'sys:user:edit',
  'sys:user:delete',
  'sys:user:status',
  'sys:user:reset-password',
  'sys:user:option',
];

async function mockApi(page: Page): Promise<void> {
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const { pathname } = new URL(route.request().url());
      const responses: Record<string, unknown> = {
        '/api/admin/dept/tree-option': [
          {
            id: 1,
            pid: 0,
            name: 'Qin Admin 集团',
            disabled: false,
            children: [{ id: 2, pid: 1, name: '研发中心', disabled: false }],
          },
        ],
        '/api/admin/role/option': {
          list: [
            { id: 15, pid: 0, name: '超级管理员', status: 1 },
            { id: 16, pid: 0, name: '普通运营', status: 1 },
          ],
        },
        '/api/admin/user/delete': {},
        '/api/admin/user/edit': {},
        '/api/admin/user/list': {
          list: [USER_ROW, EMPTY_ROW],
          page: 1,
          pageSize: 10,
          pageCount: 1,
          totalCount: 2,
        },
        '/api/admin/user/pwd/reset': {},
        '/api/admin/user/status': {},
        '/api/admin/user/view': USER_ROW,
        '/api/auth/captcha': { enabled: false },
        '/api/auth/codes': PERMISSION_CODES,
        '/api/auth/login': { accessToken: 'user-spec-token' },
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

async function login(page: Page): Promise<void> {
  await page.goto('/auth/login');
  await page.locator('#login-account').fill('super');
  await page.locator('#login-password').fill('super-password');
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/overview$/u, { timeout: 20_000 });
}

async function openUserPage(page: Page): Promise<void> {
  await mockApi(page);
  await login(page);
  await page.goto('/system/user');
  await expect(page.getByRole('table').first()).toBeVisible({
    timeout: 15_000,
  });
}

function rowOf(page: Page, account: string) {
  return page.getByRole('row').filter({ hasText: account });
}

test.beforeEach(async ({ page }) => {
  await openUserPage(page);
});

test('用户列表展示角色与部门标签，并在空值时给出占位符', async ({ page }) => {
  // 昵称与角色名在示例数据里同名，因此限定在徽标元素内断言。
  const badgesOf = (account: string) =>
    rowOf(page, account).locator('span.rounded-md');

  const filled = rowOf(page, 'super');
  await expect(
    badgesOf('super').filter({ hasText: '超级管理员' }),
  ).toBeVisible();
  await expect(
    badgesOf('super').filter({ hasText: 'Qin Admin 集团' }),
  ).toBeVisible();
  await expect(filled.getByText('13800000000')).toBeVisible();

  const empty = rowOf(page, 'auditor');
  await expect(empty.getByText('—').first()).toBeVisible();
  await expect(empty.getByText('—')).toHaveCount(3);
});

test('新增用户弹窗校验必填项后才允许保存', async ({ page }) => {
  await page.getByRole('button', { name: '新增用户' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  const submit = dialog.getByRole('button', { name: '保存' });
  await expect(submit).toBeDisabled();

  await dialog.getByLabel('账号').fill('auditor');
  await dialog.getByLabel('昵称').fill('审计员');
  await expect(submit).toBeDisabled();

  await dialog.getByLabel('登录密码').fill('short');
  await expect(submit).toBeDisabled();

  await dialog.getByLabel('登录密码').fill('auditor-123');
  await expect(submit).toBeEnabled();
});

test('编辑用户弹窗只提交资料并原样回传状态', async ({ page }) => {
  await rowOf(page, 'super').getByRole('button', { name: '编辑用户' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  // 密码与状态都必须走专用接口，弹窗里不提供输入控件。
  await expect(dialog.getByLabel('登录密码')).toHaveCount(0);
  await expect(dialog.getByRole('switch')).toHaveCount(0);
  await expect(
    dialog.getByText('已有用户的状态请在列表中的状态开关里修改。'),
  ).toBeVisible();

  const request = page.waitForRequest(
    (candidate) =>
      candidate.url().includes('/api/admin/user/edit') &&
      candidate.method() === 'POST',
  );
  await dialog.getByRole('button', { name: '保存' }).click();
  const payload = (await request).postDataJSON() as Record<string, unknown>;

  expect(payload).toMatchObject({
    id: 62,
    nickName: '超级管理员',
    roleIds: [15],
    status: 1,
    username: 'super',
  });
  expect(payload).not.toHaveProperty('password');
});

test('重置密码弹窗要求两次输入一致并只提交新密码', async ({ page }) => {
  await rowOf(page, 'super').getByRole('button', { name: '重置密码' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  const submit = dialog.getByRole('button', { name: '重置密码' });
  await expect(submit).toBeDisabled();

  await dialog.getByLabel('登录密码').fill('reset-123456');
  await dialog.getByLabel('确认密码').fill('reset-654321');
  await expect(dialog.getByText('两次输入的密码不一致')).toBeVisible();
  await expect(submit).toBeDisabled();

  await dialog.getByLabel('确认密码').fill('reset-123456');
  await expect(submit).toBeEnabled();

  const request = page.waitForRequest(
    (candidate) =>
      candidate.url().includes('/api/admin/user/pwd/reset') &&
      candidate.method() === 'PUT',
  );
  await submit.click();
  expect((await request).postDataJSON()).toMatchObject({
    id: 62,
    password: 'reset-123456',
  });
});

test('删除用户把用户 ID 放在 DELETE 请求体里', async ({ page }) => {
  await rowOf(page, 'super').getByRole('button', { name: '删除' }).click();
  const alert = page.getByRole('alertdialog');
  await expect(alert.getByText('确认删除用户「超级管理员」？')).toBeVisible();

  const request = page.waitForRequest(
    (candidate) =>
      candidate.url().includes('/api/admin/user/delete') &&
      candidate.method() === 'DELETE',
  );
  await alert.getByRole('button', { name: '确认' }).click();
  expect((await request).postDataJSON()).toMatchObject({ id: 62 });
});
