import type { Page, Route } from '@playwright/test';

import { expect, test } from '@playwright/test';

/**
 * 页脚版权与备案号（偏好设置 → 布局 → 版权）。
 *
 * 用户反馈批次新增：`copyright.icp` / `copyright.icpLink` / `copyright.companySiteLink`
 * 需要真正渲染成链接，而不是只存在于偏好数据结构里。
 */
const business = (data: unknown): string =>
  JSON.stringify({ code: 0, data, message: 'ok' });

const MENUS = [
  {
    children: [
      {
        component: 'dashboard/index',
        meta: { icon: 'lucide:home', order: 1, title: '工作台' },
        name: 'DashboardOverview',
        path: '/dashboard/overview',
      },
    ],
    component: 'BasicLayout',
    meta: { icon: 'lucide:layout-dashboard', order: 1, title: '仪表盘' },
    name: 'Dashboard',
    path: '/dashboard',
  },
];

async function mockApi(page: Page): Promise<void> {
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route: Route) => {
      const { pathname } = new URL(route.request().url());
      const responses: Record<string, unknown> = {
        '/api/auth/captcha': { enabled: false },
        '/api/auth/codes': ['dashboard:view'],
        '/api/auth/login': { accessToken: 'footer-token' },
        '/api/menu/all': MENUS,
        '/api/user/info': {
          homePath: '/dashboard/overview',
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
  await expect(page).toHaveURL(/\/dashboard\/overview$/u, { timeout: 20_000 });
}

test('页脚的版权主体与备案号渲染成可点击链接', async ({ page }) => {
  await login(page);

  await page.getByRole('button', { name: '打开偏好设置' }).click();
  await page.getByRole('tab', { name: '布局' }).click();

  await page.getByLabel('版权主体').fill('某某科技有限公司');
  await page.getByLabel('主体链接').fill('https://example.com');
  await page.getByLabel('备案号').fill('京ICP备2021000000号-1');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: '偏好设置' })).toBeHidden({
    timeout: 5_000,
  });

  const footer = page.locator('.qin-layout-footer').first();
  await expect(footer).toContainText('某某科技有限公司');
  await expect(footer).toContainText('京ICP备2021000000号-1');

  const companyLink = footer.getByRole('link', { name: '某某科技有限公司' });
  await expect(companyLink).toHaveAttribute('href', 'https://example.com/');
  await expect(companyLink).toHaveAttribute('target', '_blank');

  // 未填「备案链接」时必须回退到工信部备案查询首页，不能渲染空 href。
  const icpLink = footer.getByRole('link', { name: '京ICP备2021000000号-1' });
  await expect(icpLink).toHaveAttribute('href', 'https://beian.miit.gov.cn/');
});
