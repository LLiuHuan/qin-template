import type { Page, Route } from '@playwright/test';

import { expect, test } from '@playwright/test';

/**
 * 角色数据范围编辑契约。
 *
 * 后端只接受当前可以真正落地过滤的数据范围（全部权限、当前部门、本部门及以下、仅自己）；
 * 自定义部门与上下级关系缺少必要的关系数据，接口会拒绝。界面必须只提供可分配的范围，
 * 并把改动提交到独立的数据范围端点，而不是混在角色编辑里。
 */
const business = (data: unknown): string =>
  JSON.stringify({ code: 0, data, message: 'ok' });

const CODES = [
  'sys:menu-visibility:view',
  'sys:menu-visibility:edit',
  'sys:menu-list:placeholder',
  'sys:permission-group-binding:view',
  'sys:permission-group-binding:edit',
  'sys:role:list',
  'sys:role:view',
  'sys:role:edit',
  'sys:role:delete',
  'sys:role:status',
  'sys:role:option',
];

const ROLE_ROWS = [
  {
    id: 15,
    pid: 0,
    level: 1,
    tree: '',
    name: '超级管理员',
    code: 'super-admin',
    sort: 1,
    status: 1,
    dataScope: 1,
    remark: '',
    label: '超级管理员',
    value: 15,
  },
  {
    id: 16,
    pid: 0,
    level: 1,
    tree: '',
    name: '普通运营',
    code: 'operator',
    sort: 2,
    status: 1,
    dataScope: 5,
    remark: '',
    label: '普通运营',
    value: 16,
  },
];

/** 与后端 consts.AssignableDataScopeSelect() 同形：只含可分配范围。 */
const SCOPE_OPTIONS = [
  { key: 1, label: '全部权限', value: 1 },
  {
    children: [
      { label: '当前部门', value: 2 },
      { label: '当前及以下部门', value: 3 },
    ],
    key: -1,
    label: '按部门划分',
    type: 'group',
  },
  {
    children: [{ label: '仅自己', value: 5 }],
    key: -2,
    label: '按上下级关系划分',
    type: 'group',
  },
];

async function mockApi(page: Page): Promise<void> {
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route: Route) => {
      const { pathname } = new URL(route.request().url());
      const responses: Record<string, unknown> = {
        '/api/admin/menu/list': {
          list: [
            {
              children: [
                {
                  id: 2,
                  label: '用户管理',
                  pid: 1,
                  status: 1,
                  title: '用户管理',
                  type: 1,
                },
              ],
              id: 1,
              label: '系统管理',
              pid: 0,
              status: 1,
              title: '系统管理',
              type: 2,
            },
          ],
          page: 1,
          pageSize: 200,
          pageCount: 1,
          totalCount: 1,
        },
        '/api/admin/menu/visibility': {
          menuIds: [0],
          subjectId: 15,
          subjectType: 'role',
        },
        '/api/admin/permission-groups': {
          list: [
            {
              children: [{ groupName: '内容运营', id: 40, parentId: 41 }],
              groupName: '超级管理员 / Super Administrator',
              id: 41,
              parentId: 0,
            },
          ],
        },
        '/api/admin/permission-group-bindings': {
          bindings: [{ expireAt: 0, groupId: 41 }],
          subjectId: 16,
          subjectType: 'role',
        },
        '/api/admin/role/data-scope/edit': {},
        '/api/admin/role/data-scope/select': { list: SCOPE_OPTIONS },
        '/api/admin/role/list': {
          list: ROLE_ROWS,
          page: 1,
          pageSize: 10,
          pageCount: 1,
          totalCount: 2,
        },
        '/api/admin/role/option': { list: ROLE_ROWS },
        '/api/auth/captcha': { enabled: false },
        '/api/auth/codes': CODES,
        '/api/auth/login': { accessToken: 'role-scope-token' },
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

function scopeDialog(page: Page) {
  return page.getByRole('dialog').filter({ hasText: '设置角色' });
}

async function openScopeDialog(page: Page): Promise<void> {
  await mockApi(page);
  await page.goto('/auth/login');
  await page.locator('#login-account').fill('super');
  await page.locator('#login-password').fill('super-password');
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/overview$/u, { timeout: 20_000 });
  await page.goto('/system/role');

  const row = page.getByRole('row').filter({ hasText: 'operator' });
  await expect(row).toBeVisible({ timeout: 15_000 });
  await row.getByRole('button', { name: '设置数据范围' }).click();
  await expect(scopeDialog(page)).toBeVisible({ timeout: 10_000 });
}

test('数据范围选项只包含可分配范围并提交到独立端点', async ({ page }) => {
  await openScopeDialog(page);
  const dialog = scopeDialog(page);

  await dialog.getByRole('combobox').click();
  // 可分配范围必须出现。
  await expect(page.getByRole('option', { name: '全部权限' })).toBeVisible();
  await expect(page.getByRole('option', { name: '当前部门' })).toBeVisible();
  await expect(
    page.getByRole('option', { name: '当前及以下部门' }),
  ).toBeVisible();
  await expect(page.getByRole('option', { name: '仅自己' })).toBeVisible();
  // 无法落地的范围不能出现在候选里。
  await expect(page.getByRole('option', { name: '自定义部门' })).toHaveCount(0);
  await expect(
    page.getByRole('option', { name: '自己和全部下级' }),
  ).toHaveCount(0);

  await page.getByRole('option', { name: '当前及以下部门' }).click();

  const request = page.waitForRequest(
    (candidate) =>
      candidate.url().includes('/api/admin/role/data-scope/edit') &&
      candidate.method() === 'POST',
  );
  await dialog.getByRole('button', { name: '保存数据范围' }).click();
  expect((await request).postDataJSON()).toEqual({ dataScope: 3, id: 16 });
});

test('未改变数据范围时保存按钮保持禁用', async ({ page }) => {
  await openScopeDialog(page);
  const dialog = scopeDialog(page);

  await expect(
    dialog.getByRole('button', { name: '保存数据范围' }),
  ).toBeDisabled();
});

test('角色页可以直接绑定权限组并按完整替换提交', async ({ page }) => {
  await mockApi(page);
  await page.goto('/auth/login');
  await page.locator('#login-account').fill('super');
  await page.locator('#login-password').fill('super-password');
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/overview$/u, { timeout: 20_000 });
  await page.goto('/system/role');

  const row = page.getByRole('row').filter({ hasText: 'operator' });
  await expect(row).toBeVisible({ timeout: 15_000 });
  await row.getByRole('button', { name: '绑定权限组' }).click();

  const dialog = page.getByRole('dialog').filter({ hasText: '设置角色' });
  await expect(dialog).toBeVisible({ timeout: 10_000 });
  // 已绑定的组必须回显为勾选状态，并且候选取自权限组树。
  await expect(
    dialog.getByText('超级管理员 / Super Administrator'),
  ).toBeVisible();
  await expect(dialog.getByText('内容运营')).toBeVisible();

  // 再勾选一个子组后保存：载荷必须是完整替换后的两个绑定。
  await dialog.getByRole('checkbox', { name: '内容运营' }).click();
  const request = page.waitForRequest(
    (candidate) =>
      candidate.url().includes('/api/admin/permission-group-bindings') &&
      candidate.method() === 'PUT',
  );
  await dialog.getByRole('button', { name: '保存绑定' }).click();
  expect((await request).postDataJSON()).toMatchObject({
    subjectId: 16,
    subjectType: 'role',
  });
  const payload = (await request).postDataJSON() as {
    bindings: { expireAt: number; groupId: number }[];
  };
  expect(
    payload.bindings
      .map((binding) => binding.groupId)
      .toSorted((left, right) => left - right),
  ).toEqual([40, 41]);
});

test('角色页可以设置角色的菜单可见性', async ({ page }) => {
  await mockApi(page);
  await page.goto('/auth/login');
  await page.locator('#login-account').fill('super');
  await page.locator('#login-password').fill('super-password');
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/overview$/u, { timeout: 20_000 });
  await page.goto('/system/role');

  const row = page.getByRole('row').filter({ hasText: 'operator' });
  await expect(row).toBeVisible({ timeout: 15_000 });
  await row.getByRole('button', { name: '菜单可见性' }).click();

  const dialog = page.getByRole('dialog').filter({ hasText: '菜单可见性' });
  await expect(dialog).toBeVisible({ timeout: 10_000 });
  // 已有通配授权必须回显为勾选，候选来自真实菜单树。
  await expect(dialog.getByRole('checkbox').first()).toBeChecked();
  await expect(dialog.getByText('系统管理')).toBeVisible();

  // 取消通配、改为逐项勾选后保存：载荷必须是完整替换。
  await dialog.getByRole('checkbox').first().click();
  await dialog.getByRole('checkbox', { name: '用户管理' }).click();
  const request = page.waitForRequest(
    (candidate) =>
      candidate.url().includes('/api/admin/menu/visibility') &&
      candidate.method() === 'PUT',
  );
  await dialog.getByRole('button', { name: '保存菜单可见性' }).click();
  expect((await request).postDataJSON()).toEqual({
    menuIds: [2],
    subjectId: 16,
    subjectType: 'role',
  });
});
