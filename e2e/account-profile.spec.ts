import type { Page, Route } from '@playwright/test';

import { expect, test } from '@playwright/test';

/**
 * 个人中心（本人资料 / 改密）契约。
 *
 * 后端把这两个端点放在不带 `/admin` 前缀的登录会话分组里：它们只作用于当前身份，
 * 不接受用户 ID。这里锁定页面入口、请求路径与本地校验（旧密码必填、新密码长度、
 * 新旧不同、两次一致），避免把无效请求发到服务端。
 */
const business = (data: unknown): string =>
  JSON.stringify({ code: 0, data, message: 'ok' });

async function mockApi(page: Page): Promise<void> {
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route: Route) => {
      const { pathname } = new URL(route.request().url());
      const responses: Record<string, unknown> = {
        '/api/auth/captcha': { enabled: false },
        '/api/auth/codes': ['dashboard:view'],
        '/api/auth/login': { accessToken: 'profile-token' },
        '/api/menu/all': [],
        '/api/user/info': {
          id: '62',
          name: '超级管理员',
          homePath: '/dashboard/overview',
          roles: ['super-admin'],
        },
        '/api/user/profile': {},
        '/api/user/pwd/update': {},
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

async function openProfile(page: Page): Promise<void> {
  await mockApi(page);
  await page.goto('/auth/login');
  await page.locator('#login-account').fill('super');
  await page.locator('#login-password').fill('super-password');
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/overview$/u, { timeout: 20_000 });

  // 入口在头部用户菜单里，而不是侧边菜单。
  await page.getByRole('button', { name: '超级管理员的用户菜单' }).click();
  await page.getByRole('menuitem', { name: '个人中心' }).click();
  await expect(page).toHaveURL(/\/account\/profile$/u, { timeout: 15_000 });
}

test('可以从用户菜单进入个人中心并提交本人资料', async ({ page }) => {
  await openProfile(page);

  await expect(page.getByText('基本资料')).toBeVisible({ timeout: 10_000 });
  // 登录账号只读，避免用户以为能改账号。
  await expect(page.getByLabel('登录账号')).toBeDisabled();

  await page.getByLabel('昵称').fill('平台管理员');
  const request = page.waitForRequest(
    (candidate) =>
      candidate.url().includes('/api/user/profile') &&
      candidate.method() === 'PUT',
  );
  await page.getByRole('button', { name: '保存资料' }).click();
  expect((await request).postDataJSON()).toEqual({
    address: '',
    avatar: '',
    gender: 0,
    nickName: '平台管理员',
  });
});

test('改密在本地拦截空旧密码、过短、与旧密码相同与两次不一致', async ({
  page,
}) => {
  await openProfile(page);
  const submit = page.getByRole('button', { name: '修改密码' }).last();
  await expect(submit).toBeDisabled();

  await page.getByLabel('当前密码').fill('old-password');
  await page.getByLabel('新密码', { exact: true }).fill('short');
  await expect(
    page.getByText('新密码长度必须在 6 到 72 个字节之间'),
  ).toBeVisible();
  await expect(submit).toBeDisabled();

  await page.getByLabel('新密码', { exact: true }).fill('old-password');
  await expect(page.getByText('新密码不能与当前密码相同')).toBeVisible();
  await expect(submit).toBeDisabled();

  await page.getByLabel('新密码', { exact: true }).fill('brand-new-password');
  await page.getByLabel('确认密码').fill('different-password');
  await expect(page.getByText('两次输入的新密码不一致')).toBeVisible();
  await expect(submit).toBeDisabled();

  await page.getByLabel('确认密码').fill('brand-new-password');
  await expect(submit).toBeEnabled();

  const request = page.waitForRequest(
    (candidate) =>
      candidate.url().includes('/api/user/pwd/update') &&
      candidate.method() === 'PUT',
  );
  await submit.click();
  expect((await request).postDataJSON()).toEqual({
    newPassword: 'brand-new-password',
    oldPassword: 'old-password',
  });
});
