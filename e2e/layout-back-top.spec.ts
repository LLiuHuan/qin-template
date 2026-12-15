import type { Page, Route } from '@playwright/test';

import { expect, test } from '@playwright/test';

const business = (data: unknown): string =>
  JSON.stringify({ code: 0, data, message: 'ok' });

const mkUser = (index: number): Record<string, unknown> => ({
  address: '',
  avatar: '',
  createdAt: 1_700_000_000 + index,
  createdBy: 'admin',
  deptIds: [1],
  deptNames: ['Qin Admin 集团'],
  email: `user${index}@example.com`,
  gender: 1,
  id: index + 1,
  lastActiveAt: 1_700_000_000,
  mobile: '13800000000',
  nickName: `用户${index}`,
  pwdUpdateAt: 1_700_000_000,
  remark: '',
  roleIds: [15],
  roleNames: ['超级管理员'],
  status: 1,
  updatedAt: 1_700_000_000,
  updatedBy: 'admin',
  userName: `user${index}`,
});

/** 用户管理页返回 40 行数据，保证内容区可滚动、能触发「返回顶部」。 */
async function mockApi(page: Page): Promise<void> {
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route: Route) => {
      const { pathname } = new URL(route.request().url());
      const responses: Record<string, unknown> = {
        '/api/admin/dept/tree-option': [
          { id: 1, pid: 0, name: 'Qin Admin 集团', disabled: false },
        ],
        '/api/admin/role/option': {
          list: [{ id: 15, pid: 0, name: '超级管理员', status: 1 }],
        },
        '/api/admin/user/list': {
          list: Array.from({ length: 40 }, (_, index) => mkUser(index)),
          page: 1,
          pageCount: 4,
          pageSize: 10,
          totalCount: 40,
        },
        '/api/auth/captcha': { enabled: false },
        '/api/auth/codes': ['sys:user:list', 'sys:user:view'],
        '/api/auth/login': { accessToken: 'e2e-token' },
        '/api/menu/all': [],
        '/api/user/info': {
          homePath: '/dashboard/overview',
          id: '62',
          name: '超级管理员',
          roles: ['super-admin'],
        },
        '/api/user/profile': {},
      };
      if (pathname in responses) {
        await route.fulfill({
          body: business(responses[pathname]),
          contentType: 'application/json',
          status: 200,
        });
        return;
      }
      await route.fulfill({
        body: business({
          list: [],
          page: 1,
          pageCount: 0,
          pageSize: 10,
          totalCount: 0,
        }),
        contentType: 'application/json',
        status: 200,
      });
    },
  );
}

/** 找到内容区唯一的滚动容器。 */
const scrollScript = (value: number): void => {
  const scroller = [...document.querySelectorAll<HTMLElement>('*')].find(
    (element) =>
      getComputedStyle(element).overflowY === 'auto' &&
      element.scrollHeight > element.clientHeight + 200,
  );
  if (scroller) scroller.scrollTop = value;
};

const readScrollTop = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const scroller = [...document.querySelectorAll<HTMLElement>('*')].find(
      (element) =>
        getComputedStyle(element).overflowY === 'auto' &&
        element.scrollHeight > element.clientHeight + 200,
    );
    return scroller?.scrollTop ?? -1;
  });

async function openScrollablePage(page: Page): Promise<void> {
  await mockApi(page);
  await page.goto('/auth/login');
  await page.locator('#login-account').fill('super');
  await page.locator('#login-password').fill('super-password');
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(page).toHaveURL(/dashboard\/overview$/u, { timeout: 20_000 });
  await page.goto('/system/user');
  await expect(page.getByRole('tab').first()).toBeVisible();
  await page.waitForTimeout(500);
}

async function scrollTo(page: Page, value: number): Promise<void> {
  await page.evaluate(scrollScript, value);
  await page.waitForTimeout(400);
}

test.describe('返回顶部弹弓按钮', () => {
  test('轻点按钮滚回顶部', async ({ page }) => {
    await openScrollablePage(page);
    await scrollTo(page, 700);
    expect(await readScrollTop(page)).toBeGreaterThan(400);

    await page.getByRole('button', { name: '返回顶部' }).click();
    await expect.poll(() => readScrollTop(page), { timeout: 5000 }).toBe(0);
  });

  test('拖出阈值后松手滚回顶部', async ({ page }) => {
    await openScrollablePage(page);
    await scrollTo(page, 700);
    expect(await readScrollTop(page)).toBeGreaterThan(400);

    const button = page.getByRole('button', { name: '返回顶部' });
    const box = await button.boundingBox();
    if (!box) throw new Error('返回顶部按钮不可见');

    const centerX = box.x + box.width / 2;
    const centerY = box.y + box.height / 2;
    await page.mouse.move(centerX, centerY);
    await page.mouse.down();
    await page.mouse.move(centerX, centerY - 80, { steps: 12 });
    // 上膛后按钮带 data-armed 标记，橡皮筋与进度环同时出现。
    await expect(button).toHaveAttribute('data-armed', '');
    const tension = await button.evaluate((element) => {
      const root = element.closest('span.relative');
      const band = root?.querySelector('path');
      return {
        moved:
          (element.closest('span.absolute') as HTMLElement | null)?.style
            .transform ?? '',
        band: band?.getAttribute('d') ?? '',
      };
    });
    expect(tension.moved).toContain('translate3d(0px, -');
    expect(tension.band).toContain('M');

    await page.mouse.up();
    await expect.poll(() => readScrollTop(page), { timeout: 5000 }).toBe(0);
  });

  test('未拉过阈值松手不触发，键盘回车可以触发', async ({ page }) => {
    await openScrollablePage(page);
    await scrollTo(page, 600);
    expect(await readScrollTop(page)).toBeGreaterThan(300);

    const button = page.getByRole('button', { name: '返回顶部' });
    const box = await button.boundingBox();
    if (!box) throw new Error('返回顶部按钮不可见');

    const centerX = box.x + box.width / 2;
    const centerY = box.y + box.height / 2;
    await page.mouse.move(centerX, centerY);
    await page.mouse.down();
    await page.mouse.move(centerX, centerY - 18, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(900);
    // 未上膛：页面没有回到顶部，按钮也仍然存在。
    expect(await readScrollTop(page)).toBeGreaterThan(300);
    await expect(button).toBeVisible();

    await button.focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => readScrollTop(page), { timeout: 5000 }).toBe(0);
  });
});
