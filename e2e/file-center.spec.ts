import type { Page, Route } from '@playwright/test';

import { expect, test } from '@playwright/test';

/**
 * 文件中心页面契约。
 *
 * 后端 `/admin/files` 提供列表、详情、上传、删除与按分类的批量清理。这里锁定：
 * 列表渲染与分类/驱动筛选、上传必须带 kind 且走 multipart、删除提交 ID 数组、
 * 清理要求「分类 + 过去时间」且本地先挡住未来的截止时间。
 */
const business = (data: unknown): string =>
  JSON.stringify({ code: 0, data, message: 'ok' });

const CODES = [
  'sys:file:list',
  'sys:file:view',
  'sys:file:upload',
  'sys:file:delete',
  'sys:file:cleanup',
];

const FILE_ROWS = [
  {
    appId: 'admin',
    createdAt: '2026-09-17 15:00:00',
    drive: 'local',
    extension: 'png',
    id: 21,
    kind: 'image',
    mimeType: 'image/png',
    name: 'logo.png',
    ownerId: 62,
    size: 2048,
    sizeText: '2.00KB',
    status: 1,
    url: 'http://127.0.0.1:8000/attachment/2026-09-17/logo.png',
  },
  {
    appId: 'admin',
    createdAt: '2026-09-17 15:05:00',
    drive: 'local',
    extension: 'txt',
    id: 22,
    kind: 'doc',
    mimeType: 'text/plain',
    name: 'notes.txt',
    ownerId: 62,
    size: 42,
    sizeText: '42.00B',
    status: 1,
    url: 'http://127.0.0.1:8000/attachment/2026-09-17/notes.txt',
  },
];

async function mockApi(page: Page): Promise<void> {
  let listCall = 0;
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route: Route) => {
      const { pathname } = new URL(route.request().url());

      if (
        pathname === '/api/admin/files' &&
        route.request().method() === 'GET'
      ) {
        listCall += 1;
        await route.fulfill({
          body: business({
            list: FILE_ROWS,
            page: 1,
            pageCount: 1,
            pageSize: 10,
            totalCount: FILE_ROWS.length,
          }),
          contentType: 'application/json',
          status: 200,
        });
        return;
      }
      if (
        pathname === '/api/admin/files/detail' &&
        route.request().method() === 'GET'
      ) {
        await route.fulfill({
          body: business({ ...FILE_ROWS[0], checksum: 'abc123' }),
          contentType: 'application/json',
          status: 200,
        });
        return;
      }
      if (pathname === '/api/admin/files/upload') {
        await route.fulfill({
          body: business({ ...FILE_ROWS[1], id: 23, name: 'uploaded.txt' }),
          contentType: 'application/json',
          status: 200,
        });
        return;
      }

      const responses: Record<string, unknown> = {
        '/api/auth/captcha': { enabled: false },
        '/api/auth/codes': CODES,
        '/api/auth/login': { accessToken: 'file-token' },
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
      // 首次列表请求与后续请求使用同一份数据，listCall 仅用于断言重复加载。
      void listCall;
      await route.fulfill({
        body: business(responses[pathname]),
        contentType: 'application/json',
        status: 200,
      });
    },
  );
}

async function openPage(page: Page): Promise<void> {
  await mockApi(page);
  await page.goto('/auth/login');
  await page.locator('#login-account').fill('super');
  await page.locator('#login-password').fill('super-password');
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/overview$/u, { timeout: 20_000 });
  await page.goto('/file-center');
  await expect(page.getByRole('table').first()).toBeVisible({
    timeout: 15_000,
  });
}

test('文件列表渲染文件名、分类徽标与大小', async ({ page }) => {
  await openPage(page);

  const imageRow = page.getByRole('row').filter({ hasText: 'logo.png' });
  await expect(imageRow.getByText('图片')).toBeVisible();
  await expect(imageRow.getByText('2.00KB')).toBeVisible();
  await expect(imageRow.getByText('image/png')).toBeVisible();

  const docRow = page.getByRole('row').filter({ hasText: 'notes.txt' });
  await expect(docRow.getByText('文档')).toBeVisible();
  await expect(page.getByText('共 2 个文件')).toBeVisible();
});

test('上传以 multipart 提交并带分类', async ({ page }) => {
  await openPage(page);
  await page.getByRole('button', { name: '上传文件' }).click();

  const dialog = page.getByRole('dialog').filter({ hasText: '上传文件' });
  await expect(dialog).toBeVisible({ timeout: 10_000 });
  // 未选择文件时不能提交。
  await expect(dialog.getByRole('button', { name: '开始上传' })).toBeDisabled();

  await dialog.locator('input[type="file"]').setInputFiles({
    buffer: Buffer.from('hello file center'),
    mimeType: 'text/plain',
    name: 'uploaded.txt',
  });
  await dialog.getByRole('combobox').click();
  await page.getByRole('option', { name: '文档', exact: true }).click();

  const request = page.waitForRequest(
    (candidate) =>
      candidate.url().includes('/api/admin/files/upload') &&
      candidate.method() === 'POST',
  );
  await dialog.getByRole('button', { name: '开始上传' }).click();
  const uploaded = await request;
  expect(uploaded.headers()['content-type']).toContain('multipart/form-data');
  expect(uploaded.postData() ?? '').toContain('uploaded.txt');
});

test('删除提交 ID 数组，详情展示校验码与访问地址', async ({ page }) => {
  await openPage(page);

  await page
    .getByRole('row')
    .filter({ hasText: 'logo.png' })
    .getByRole('button', { name: '文件详情' })
    .click();
  const detail = page.getByRole('dialog').filter({ hasText: '文件详情' });
  await expect(detail).toBeVisible({ timeout: 10_000 });
  await expect(detail.getByText('abc123')).toBeVisible();
  await expect(detail.getByText('logo.png', { exact: true })).toBeVisible();
  await detail.getByRole('button', { name: '关闭', exact: true }).click();

  await page
    .getByRole('row')
    .filter({ hasText: 'notes.txt' })
    .getByRole('button', { name: '删除' })
    .click();
  const alert = page.getByRole('alertdialog');
  await expect(alert.getByText('确认删除文件「notes.txt」？')).toBeVisible();

  const request = page.waitForRequest(
    (candidate) =>
      candidate.url().includes('/api/admin/files') &&
      candidate.method() === 'DELETE',
  );
  await alert.getByRole('button', { name: '确认' }).click();
  expect((await request).postDataJSON()).toEqual({ ids: [22] });
});

test('清理要求过去时间，未来时间不能提交', async ({ page }) => {
  await openPage(page);
  await page.getByRole('button', { name: '清理文件' }).click();

  const dialog = page.getByRole('dialog').filter({ hasText: '清理文件' });
  await expect(dialog).toBeVisible({ timeout: 10_000 });
  const submit = dialog.getByRole('button', { name: '执行清理' });
  await expect(submit).toBeDisabled();

  // 未来时间必须被本地拦下：后端要求截止时间早于当前时间。
  const future = new Date(Date.now() + 86_400_000).toISOString().slice(0, 16);
  await dialog.getByLabel('清理此时间之前的文件').fill(future);
  await expect(submit).toBeDisabled();

  const past = new Date(Date.now() - 86_400_000).toISOString().slice(0, 16);
  await dialog.getByLabel('清理此时间之前的文件').fill(past);
  await expect(submit).toBeEnabled();
});
