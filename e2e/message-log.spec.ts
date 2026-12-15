import type { Page, Route } from '@playwright/test';

import { expect, test } from '@playwright/test';

/**
 * 消息记录页面契约。
 *
 * 邮件与短信是两个独立端点，切换标签必须真的换端点而不是前端过滤；短信详情按后端
 * 设计不返回正文与验证码，页面必须改成提示而不是显示空正文；删除只接受单个 ID。
 */
const business = (data: unknown): string =>
  JSON.stringify({ code: 0, data, message: 'ok' });

const CODES = [
  'sys:message-log:email:list',
  'sys:message-log:email:view',
  'sys:message-log:email:delete',
  'sys:message-log:sms:list',
  'sys:message-log:sms:view',
  'sys:message-log:sms:delete',
];

const MAIL_ROW = {
  attempts: 1,
  createdAt: '2023-02-04 16:49:39',
  event: 'bind',
  id: 4,
  ip: '39.165.245.100',
  recipient: '1***@qq.com',
  status: 2,
  updatedAt: '2023-02-04 16:56:24',
};

const SMS_ROW = {
  attempts: 1,
  createdAt: '2022-12-16 16:01:30',
  event: 'code',
  id: 1,
  ip: '39.165.245.100',
  recipient: '15***71',
  status: 1,
  updatedAt: '2022-01-24 11:33:16',
};

interface SeenRequests {
  smsList: number;
}

/**
 * 与后端一致：发送记录状态用指针字段并校验 1..2，传 0 会返回业务错误。
 * mock 必须复现这条校验，否则「全部状态传 0」的缺陷会被 mock 掩盖。
 */
function invalidStatus(searchParams: URLSearchParams): boolean {
  const raw = searchParams.get('status');
  if (raw === null || raw === '') return false;
  return raw !== '1' && raw !== '2';
}

async function mockApi(page: Page, seen: SeenRequests): Promise<void> {
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route: Route) => {
      const { pathname, searchParams } = new URL(route.request().url());

      if (pathname === '/api/admin/message-logs/emails') {
        if (route.request().method() === 'GET') {
          if (invalidStatus(searchParams)) {
            await route.fulfill({
              body: JSON.stringify({
                code: 50,
                data: null,
                message: '发送记录状态不正确',
              }),
              contentType: 'application/json',
              status: 200,
            });
            return;
          }
          await route.fulfill({
            body: business({
              list: [MAIL_ROW],
              page: 1,
              pageCount: 1,
              pageSize: 10,
              totalCount: 1,
            }),
            contentType: 'application/json',
            status: 200,
          });
          return;
        }
        await route.fulfill({
          body: business({}),
          contentType: 'application/json',
          status: 200,
        });
        return;
      }
      if (pathname === '/api/admin/message-logs/emails/detail') {
        await route.fulfill({
          body: business({ ...MAIL_ROW, content: '您的验证码是 ******' }),
          contentType: 'application/json',
          status: 200,
        });
        return;
      }
      if (pathname === '/api/admin/message-logs/sms') {
        if (route.request().method() === 'GET') {
          if (invalidStatus(searchParams)) {
            await route.fulfill({
              body: JSON.stringify({
                code: 50,
                data: null,
                message: '发送记录状态不正确',
              }),
              contentType: 'application/json',
              status: 200,
            });
            return;
          }
          seen.smsList += 1;
          await route.fulfill({
            body: business({
              list: [SMS_ROW],
              page: 1,
              pageCount: 1,
              pageSize: 10,
              totalCount: 1,
            }),
            contentType: 'application/json',
            status: 200,
          });
          return;
        }
        await route.fulfill({
          body: business({}),
          contentType: 'application/json',
          status: 200,
        });
        return;
      }
      if (pathname === '/api/admin/message-logs/sms/detail') {
        await route.fulfill({
          body: business(SMS_ROW),
          contentType: 'application/json',
          status: 200,
        });
        return;
      }

      const responses: Record<string, unknown> = {
        '/api/auth/captcha': { enabled: false },
        '/api/auth/codes': CODES,
        '/api/auth/login': { accessToken: 'message-log-token' },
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

async function openPage(page: Page, seen: SeenRequests): Promise<void> {
  await mockApi(page, seen);
  await page.goto('/auth/login');
  await page.locator('#login-account').fill('super');
  await page.locator('#login-password').fill('super-password');
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/overview$/u, { timeout: 20_000 });
  await page.goto('/message-logs');
  await expect(page.getByRole('table').first()).toBeVisible({
    timeout: 15_000,
  });
}

test('默认展示邮件记录并渲染脱敏收件地址与验证状态', async ({ page }) => {
  await openPage(page, { smsList: 0 });

  const row = page.getByRole('row').filter({ hasText: '1***@qq.com' });
  await expect(row).toBeVisible();
  await expect(row.getByText('bind')).toBeVisible();
  await expect(row.getByText('已验证')).toBeVisible();
  await expect(page.getByText('共 1 条记录')).toBeVisible();
});

test('切换到短信标签会改用短信端点并显示未验证状态', async ({ page }) => {
  const seen = { smsList: 0 };
  await openPage(page, seen);

  await page.getByRole('tab', { name: '短信记录' }).click();
  await expect(
    page.getByRole('row').filter({ hasText: '15***71' }),
  ).toBeVisible({
    timeout: 10_000,
  });
  // 必须是真正换了端点，而不是前端过滤。
  expect(seen.smsList).toBeGreaterThan(0);
  await expect(
    page.getByRole('row').filter({ hasText: '15***71' }).getByText('未验证'),
  ).toBeVisible();
  await expect(page.getByText('1***@qq.com')).toHaveCount(0);
});

test('邮件详情显示脱敏正文，短信详情改为说明', async ({ page }) => {
  await openPage(page, { smsList: 0 });

  await page
    .getByRole('row')
    .filter({ hasText: '1***@qq.com' })
    .getByRole('button', { name: '记录详情' })
    .click();
  const detail = page.getByRole('dialog').filter({ hasText: '记录详情' });
  await expect(detail).toBeVisible({ timeout: 10_000 });
  await expect(detail.getByText('您的验证码是 ******')).toBeVisible();
  await detail.getByRole('button', { name: '关闭', exact: true }).click();

  await page.getByRole('tab', { name: '短信记录' }).click();
  await page
    .getByRole('row')
    .filter({ hasText: '15***71' })
    .getByRole('button', { name: '记录详情' })
    .click();
  const smsDetail = page.getByRole('dialog').filter({ hasText: '记录详情' });
  await expect(smsDetail).toBeVisible({ timeout: 10_000 });
  await expect(
    smsDetail.getByText(
      '短信详情不返回短信正文与验证码，只提供脱敏摘要，避免记录页成为验证码旁路。',
    ),
  ).toBeVisible();
});

test('删除按渠道端点提交单个 ID', async ({ page }) => {
  await openPage(page, { smsList: 0 });

  await page
    .getByRole('row')
    .filter({ hasText: '1***@qq.com' })
    .getByRole('button', { name: '删除' })
    .click();
  const alert = page.getByRole('alertdialog');
  await expect(
    alert.getByText('确认删除发给「1***@qq.com」的记录？'),
  ).toBeVisible();

  const request = page.waitForRequest(
    (candidate) =>
      candidate.url().includes('/api/admin/message-logs/emails') &&
      candidate.method() === 'DELETE',
  );
  await alert.getByRole('button', { name: '确认' }).click();
  expect((await request).postDataJSON()).toEqual({ id: 4 });
});

test('短信删除提交到短信端点', async ({ page }) => {
  await openPage(page, { smsList: 0 });

  await page.getByRole('tab', { name: '短信记录' }).click();
  await page
    .getByRole('row')
    .filter({ hasText: '15***71' })
    .getByRole('button', { name: '删除' })
    .click();
  const alert = page.getByRole('alertdialog');

  const request = page.waitForRequest(
    (candidate) =>
      candidate.url().includes('/api/admin/message-logs/sms') &&
      candidate.method() === 'DELETE',
  );
  await alert.getByRole('button', { name: '确认' }).click();
  expect((await request).postDataJSON()).toEqual({ id: 1 });
});

test('全部状态不会把 0 传给后端（后端会直接拒绝）', async ({ page }) => {
  const statuses: (string | null)[] = [];
  await mockApi(page, { smsList: 0 });
  page.on('request', (request) => {
    if (
      request.url().includes('/api/admin/message-logs/emails') &&
      request.method() === 'GET'
    ) {
      statuses.push(new URL(request.url()).searchParams.get('status'));
    }
  });

  await page.goto('/auth/login');
  await page.locator('#login-account').fill('super');
  await page.locator('#login-password').fill('super-password');
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/overview$/u, { timeout: 20_000 });
  await page.goto('/message-logs');

  // 默认「全部状态」时列表必须真的拿到数据。
  await expect(
    page.getByRole('row').filter({ hasText: '1***@qq.com' }),
  ).toBeVisible({
    timeout: 15_000,
  });
  expect(statuses).not.toContain('0');
});
