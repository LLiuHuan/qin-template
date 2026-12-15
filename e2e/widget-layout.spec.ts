import type { Page, Route } from '@playwright/test';

import { expect, test } from '@playwright/test';

/**
 * 顶栏小部件布局（用户反馈批次）：排序 + 收进用户下拉菜单。
 *
 * 走真实用户路径（偏好设置 → 布局 → 小部件布局）验证：
 * 1. 排序按钮改变顶栏实际渲染顺序；
 * 2. 可转移部件收进用户菜单后从顶栏消失，并能从用户菜单触发。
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
        '/api/auth/login': { accessToken: 'widget-token' },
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

/** 顶栏按钮的 aria-label 顺序，用来断言实际渲染顺序。 */
async function headerLabels(page: Page): Promise<string[]> {
  return page
    .locator('.qin-layout-header')
    .locator('button[aria-label]')
    .evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('aria-label') ?? ''),
    );
}

async function openWidgetSettings(page: Page): Promise<void> {
  await page.getByRole('button', { name: '打开偏好设置' }).click();
  await page.getByRole('tab', { name: '布局' }).click();
  await expect(page.getByText('小部件布局')).toBeVisible();
}

/** 定位「小部件布局」里某一行（按名称精确匹配，避免与其它区块重名）。 */
function widgetRow(page: Page, label: string) {
  return page
    .locator('[role="listitem"]')
    .filter({ has: page.getByText(label, { exact: true }) });
}

test('顶栏小部件可以上移并改变实际渲染顺序', async ({ page }) => {
  await login(page);
  const before = await headerLabels(page);
  expect(before).toContain('刷新页面');
  expect(before.indexOf('刷新页面')).toBeGreaterThan(
    before.indexOf('全局搜索'),
  );

  await openWidgetSettings(page);
  await widgetRow(page, '刷新按钮')
    .getByRole('button', { name: '上移' })
    .click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: '偏好设置' })).toBeHidden({
    timeout: 5_000,
  });

  const after = await headerLabels(page);
  expect(after.indexOf('刷新页面')).toBeLessThan(after.indexOf('全局搜索'));
});

test('部件收进用户菜单后从顶栏消失并从用户菜单触发', async ({ page }) => {
  await login(page);
  expect(await headerLabels(page)).toContain('切换深色主题');

  await openWidgetSettings(page);
  const userMenuPlacement = widgetRow(page, '主题切换').getByRole('button', {
    name: '用户菜单',
  });
  await userMenuPlacement.click();
  // 单选 ToggleGroup 再次点击已选中项会 emit undefined，不能把部件移回顶栏。
  await userMenuPlacement.click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: '偏好设置' })).toBeHidden({
    timeout: 5_000,
  });

  const labels = await headerLabels(page);
  expect(labels).not.toContain('切换深色主题');
  expect(labels).not.toContain('切换浅色主题');

  await page.getByRole('button', { name: '超级管理员的用户菜单' }).click();
  const themeItem = page.getByRole('menuitem', { name: '切换深色主题' });
  await expect(themeItem).toBeVisible();
  await themeItem.click();

  await expect(page.locator('html')).toHaveClass(/dark/u);
});
