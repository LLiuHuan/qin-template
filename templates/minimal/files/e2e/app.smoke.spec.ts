import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

/**
 * 生成产物里的冒烟用例（最小示例版）。
 *
 * 模板仓库自带 8 条 `app.smoke` 用例，覆盖全局搜索、标签页右键菜单、偏好复制等
 * 完整模板才有的功能；生成时业务页会被剪到「仪表盘 + 用户管理」，那些用例不再成立，
 * 所以这里换成 3 条与最小示例一一对应的断言。
 */
function businessResponse(data: unknown): string {
  return JSON.stringify({ code: 0, data, message: 'ok' });
}

async function mockApplicationApi(page: Page): Promise<void> {
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const { pathname } = new URL(route.request().url());
      const responses: Record<string, unknown> = {
        // 登录页 onMounted 会取验证码配置；缺这一项会让 captchaError 置真、登录不发出。
        '/api/auth/captcha': { enabled: false },
        '/api/auth/codes': ['dashboard:view'],
        '/api/auth/login': { accessToken: 'e2e-access-token' },
        // 最小示例用 frontend 权限模式，不会请求后端菜单；仍返回空数组以防回归到 mixed。
        '/api/menu/all': [],
        '/api/user/info': {
          id: 'e2e-user',
          name: 'E2E 用户',
          roles: ['super-admin'],
        },
      };
      if (!(pathname in responses)) {
        await route.fulfill({ status: 404 });
        return;
      }
      await route.fulfill({
        body: businessResponse(responses[pathname]),
        contentType: 'application/json',
        status: 200,
      });
    },
  );
}

/**
 * 生成项目首次访问时 Vite 还要现场编译页面（含所选 UI 库），冷启动可能超过默认 5s
 * 的断言超时；这几处导航断言放宽到 20s，避免把"编译慢"误报成"登录失败"。
 */
const NAVIGATION_TIMEOUT = { timeout: 20_000 };

async function login(page: Page): Promise<void> {
  await page.goto('/auth/login');
  await page.locator('#login-account').fill('e2e-user');
  await page.locator('#login-password').fill('correct-password');
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/overview$/u, NAVIGATION_TIMEOUT);
}

test.beforeEach(async ({ page }) => {
  await mockApplicationApi(page);
});

test('游客访问工作区时保留目标地址并跳转登录', async ({ page }) => {
  await page.goto('/system/user?source=e2e');

  await expect(page).toHaveURL(/\/auth\/login/u, NAVIGATION_TIMEOUT);
  expect(new URL(page.url()).searchParams.get('redirect')).toBe(
    '/system/user?source=e2e',
  );
  await expect(page.getByRole('heading', { name: '欢迎回来' })).toBeVisible();
});

test('登录后进入仪表盘，并收到登录成功提示', async ({ page }) => {
  await login(page);

  await expect(
    page.getByRole('heading', { name: /欢迎.*E2E 用户/u }),
  ).toBeVisible();
  const loginToast = page
    .locator('[data-sonner-toast]')
    .filter({ hasText: '欢迎回来，E2E 用户' });
  await expect(loginToast).toBeVisible();
});

test('侧边栏可以进入组件演示页', async ({ page }) => {
  await login(page);

  // 侧边栏菜单项是 <button>（QinMenu 的自定义项），不是原生链接；目录需先展开。
  // 必须 exact：工作台的「快速开始」按钮文案里也含「组件演示」，子串匹配会命中两个。
  await page.getByRole('button', { name: '组件演示', exact: true }).click();
  await page.getByRole('button', { name: '基础组件', exact: true }).click();
  await expect(page).toHaveURL(/\/demo\/components$/u, NAVIGATION_TIMEOUT);
  await expect(
    page.getByRole('heading', { level: 1, name: /组件演示|基础组件/u }).first(),
  ).toBeVisible();
});
