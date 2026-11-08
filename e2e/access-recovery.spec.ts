import type { Page, Route } from '@playwright/test';

import { expect, test } from '@playwright/test';

/**
 * 访问上下文失败的恢复路径。
 *
 * 后端重启、开发代理未就绪时，重新打开页面后首批请求会直接失败。此前这类瞬时
 * 故障会立刻把用户送到 /exception/500，而该页面只有「重新加载」一条出路，用户
 * 往往误以为需要清理浏览器缓存。这里锁定三件事：
 * 1. 瞬时 5xx 会被自动重试，用户根本看不到 500 页面；
 * 2. 重试仍失败才进入 500 页面，并带上失败原因；
 * 3. 后端恢复后「重新加载」直接回到目标页面，「返回登录」也能结束死循环。
 */
const business = (data: unknown): string =>
  JSON.stringify({ code: 0, data, message: 'ok' });

interface MockState {
  /** 大于 0 时 /api/user/info 返回 5xx，每次消费一个。 */
  profileFailuresLeft: number;
  /** 网络层失败（无 HTTP 状态）而不是 5xx。 */
  profileNetworkFailure: boolean;
}

async function mockApi(page: Page, state: MockState): Promise<void> {
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route: Route) => {
      const { pathname } = new URL(route.request().url());

      if (pathname === '/api/user/info') {
        if (state.profileNetworkFailure) {
          await route.abort('failed');
          return;
        }
        if (state.profileFailuresLeft > 0) {
          state.profileFailuresLeft -= 1;
          await route.fulfill({
            body: JSON.stringify({ code: 500, message: 'boom', data: null }),
            contentType: 'application/json',
            status: 500,
          });
          return;
        }
      }

      const responses: Record<string, unknown> = {
        '/api/auth/captcha': { enabled: false },
        '/api/auth/codes': ['dashboard:view'],
        '/api/auth/login': { accessToken: 'recovery-token' },
        '/api/menu/all': [],
        '/api/user/info': {
          id: 'recovery-user',
          name: '恢复用户',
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

async function loginOnce(page: Page): Promise<void> {
  await page.goto('/auth/login');
  await page.locator('#login-account').fill('recovery-user');
  await page.locator('#login-password').fill('recovery-password');
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/overview$/u, { timeout: 30_000 });
}

test('重新打开页面遇到瞬时 5xx 时自动重试，不进入 500 页面', async ({
  page,
}) => {
  const state: MockState = {
    profileFailuresLeft: 0,
    profileNetworkFailure: false,
  };
  await mockApi(page, state);
  await loginOnce(page);

  // 首次 + 一次重试失败，第二次重试成功，用户仍应留在工作区。
  state.profileFailuresLeft = 2;
  await page.reload();

  await expect(page).toHaveURL(/\/dashboard\/overview$/u, { timeout: 30_000 });
  await expect(page.getByText('服务暂时不可用')).toHaveCount(0);
});

test('重试后仍失败进入 500 页面，后端恢复后重新加载即可返回', async ({
  page,
}) => {
  const state: MockState = {
    profileFailuresLeft: 0,
    profileNetworkFailure: false,
  };
  await mockApi(page, state);
  await loginOnce(page);

  state.profileFailuresLeft = Number.MAX_SAFE_INTEGER;
  await page.reload();

  await expect(page).toHaveURL(/\/exception\/500/u, { timeout: 30_000 });
  await expect(page.getByText('服务暂时不可用')).toBeVisible();
  const failureURL = new URL(page.url());
  expect(failureURL.searchParams.get('reason')).toBe('server');
  expect(failureURL.searchParams.get('redirect')).toBe('/dashboard/overview');

  // 后端恢复后不需要清理任何浏览器缓存，直接重试即可。
  state.profileFailuresLeft = 0;
  await page.getByRole('button', { name: '重新加载' }).click();
  await expect(page).toHaveURL(/\/dashboard\/overview$/u, { timeout: 30_000 });
});

test('网络层失败会明确提示连不上服务端', async ({ page }) => {
  const state: MockState = {
    profileFailuresLeft: 0,
    profileNetworkFailure: false,
  };
  await mockApi(page, state);
  await loginOnce(page);

  state.profileNetworkFailure = true;
  await page.reload();

  await expect(page).toHaveURL(/\/exception\/500/u, { timeout: 30_000 });
  expect(new URL(page.url()).searchParams.get('reason')).toBe('network');
  await expect(
    page.getByText('无法连接到服务端，请确认后端服务已启动后重试。'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: '返回登录' })).toBeVisible();
});

test('500 页面可以结束死循环返回登录', async ({ page }) => {
  const state: MockState = {
    profileFailuresLeft: 0,
    profileNetworkFailure: false,
  };
  await mockApi(page, state);
  await loginOnce(page);

  state.profileFailuresLeft = Number.MAX_SAFE_INTEGER;
  await page.reload();
  await expect(page).toHaveURL(/\/exception\/500/u, { timeout: 30_000 });

  await page.getByRole('button', { name: '返回登录' }).click();
  await expect(page).toHaveURL(/\/auth\/login/u, { timeout: 15_000 });
  await expect(page.locator('#login-account')).toBeVisible();
});
