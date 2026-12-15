import type { Page, Route } from '@playwright/test';

import { expect, test } from '@playwright/test';

/**
 * 黑名单页：迁移到 useListPage + QueryPanel 之后的回归用例。
 *
 * 走真实用户路径（登录 → 后端菜单下发 → 打开黑名单页 → 检索 → 新增），
 * 覆盖逻辑层接线的关键点：首屏加载、检索区结构、新增提交的请求体。
 */
const business = (data: unknown): string =>
  JSON.stringify({ code: 0, data, message: 'ok' });

const ROWS = [
  {
    createdAt: 1735689600,
    id: 1,
    ip: '10.0.0.1',
    remark: '恶意扫描',
    status: 1,
    updatedAt: 1735689600,
  },
  {
    createdAt: 1735776000,
    id: 2,
    ip: '192.168.1.0/24',
    remark: '内网网段',
    status: 2,
    updatedAt: 1735776000,
  },
];

/** 后端菜单：系统管理 → 黑名单，页面组件走 `system/blacklist`。 */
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
  {
    children: [
      {
        component: 'system/blacklist',
        meta: { order: 1, title: '黑名单' },
        name: 'SystemBlacklist',
        path: '/system/blacklist',
      },
    ],
    component: 'BasicLayout',
    meta: { icon: 'lucide:settings', order: 2, title: '系统管理' },
    name: 'System',
    path: '/system',
  },
];

interface CreatedPayload {
  ip: string;
  remark?: string;
  status?: number;
}

interface MockState {
  created: CreatedPayload[];
  /** 已成功删除的行 id。 */
  deleted: number[];
  /** 删除接口收到的请求次数（含失败的那次）。 */
  deleteAttempts: number;
  /** 为 true 时删除接口返回业务错误，用来验证失败后弹窗与 target 是否保留。 */
  deleteShouldFail: boolean;
  /** 记录列表请求的查询串，键值都是字符串。 */
  listParams: Record<string, string>[];
  /** 详情请求按到达顺序记录的 id。 */
  detailRequests: number[];
  /** 详情响应已发出的 id：测试用它确认慢响应真的落地，而不是只靠固定等待。 */
  detailServed: number[];
  /** 指定行 id 的详情响应人为延迟毫秒数，用来构造「先点后到」的乱序场景。 */
  detailDelays: Record<number, number>;
}

function createMockState(overrides: Partial<MockState> = {}): MockState {
  return {
    created: [],
    deleted: [],
    deleteAttempts: 0,
    deleteShouldFail: false,
    detailDelays: {},
    detailRequests: [],
    detailServed: [],
    listParams: [],
    ...overrides,
  };
}

/** 模拟业务错误：HTTP 200 + 非 0 业务码，走请求拦截器的统一错误分支。 */
const businessError = (message: string): string =>
  JSON.stringify({ code: 500, data: null, message });

async function mockApi(page: Page, state: MockState): Promise<void> {
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route: Route) => {
      const request = route.request();
      const url = new URL(request.url());
      const { pathname } = url;

      if (pathname === '/api/admin/blacklist/edit') {
        state.created.push(request.postDataJSON() as CreatedPayload);
        await route.fulfill({
          body: business({ id: 99 }),
          contentType: 'application/json',
          status: 200,
        });
        return;
      }

      if (pathname === '/api/admin/blacklist/view') {
        const id = Number(url.searchParams.get('id'));
        state.detailRequests.push(id);
        // 延迟期间不阻塞其它路由：Playwright 的 route handler 可以并发执行，
        // 这样先点的行慢、后点的行快，才能复现响应乱序。
        const delay = state.detailDelays[id] ?? 0;
        if (delay > 0) {
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
        state.detailServed.push(id);
        const row = ROWS.find((item) => item.id === id) ?? ROWS[0];
        await route.fulfill({
          body: business(row),
          contentType: 'application/json',
          status: 200,
        });
        return;
      }

      if (pathname === '/api/admin/blacklist/delete') {
        state.deleteAttempts += 1;
        if (state.deleteShouldFail) {
          await route.fulfill({
            body: businessError('删除失败'),
            contentType: 'application/json',
            status: 200,
          });
          return;
        }
        const payload = request.postDataJSON() as { id: number };
        state.deleted.push(payload.id);
        await route.fulfill({
          body: business({ id: payload.id }),
          contentType: 'application/json',
          status: 200,
        });
        return;
      }

      if (pathname === '/api/admin/blacklist/list') {
        state.listParams.push(Object.fromEntries(url.searchParams));
        await route.fulfill({
          body: business({
            list: ROWS,
            page: 1,
            pageCount: 1,
            pageSize: 10,
            totalCount: ROWS.length,
          }),
          contentType: 'application/json',
          status: 200,
        });
        return;
      }

      const responses: Record<string, unknown> = {
        '/api/auth/captcha': { enabled: false },
        '/api/auth/codes': [
          'dashboard:view',
          'sys:blacklist:delete',
          'sys:blacklist:edit',
        ],
        '/api/auth/login': { accessToken: 'blacklist-token' },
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

/**
 * 改写持久化偏好里的时区。
 *
 * 偏好是启动时从持久化 storage 水合的，因此改完必须 reload 才生效。
 */
async function patchTimezone(page: Page, timezone: string): Promise<void> {
  const patched = await page.evaluate((nextTimezone) => {
    const key = Object.keys(localStorage).find((item) =>
      item.endsWith('-settingStore'),
    );
    if (!key) return false;
    const raw = localStorage.getItem(key);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as {
      preferences?: { app?: { timezone?: string } };
    };
    parsed.preferences ??= {};
    parsed.preferences.app ??= {};
    parsed.preferences.app.timezone = nextTimezone;
    localStorage.setItem(key, JSON.stringify(parsed));
    return true;
  }, timezone);
  expect(patched).toBe(true);
}

async function login(page: Page): Promise<void> {
  await page.goto('/auth/login');
  await page.locator('#login-account').fill('super');
  await page.locator('#login-password').fill('super-password');
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/overview$/u, { timeout: 20_000 });
}

test('黑名单列表走 useListPage 渲染，检索区结构完整', async ({ page }) => {
  const state = createMockState();
  await mockApi(page, state);
  await login(page);
  await page.goto('/system/blacklist');

  await expect(page.locator('[data-slot="query-panel"]')).toBeVisible();
  await expect(page.locator('[data-slot="query-panel-form"]')).toBeVisible();
  await expect(page.getByText('10.0.0.1')).toBeVisible();
  await expect(page.getByText('192.168.1.0/24')).toBeVisible();
  await expect(page.getByText('共 2 条规则')).toBeVisible();
  // 时间列走偏好时区格式化：1735689600 = 2025-01-01T00:00:00Z，默认时区 Asia/Shanghai。
  await expect(page.getByText('2025-01-01 08:00')).toBeVisible();
  await expect(page.getByText(/支持单个 IP、CIDR/u)).toBeVisible();

  // 首屏请求带默认分页参数。
  expect(state.listParams[0]?.page).toBe('1');

  // 检索：填入 IP 后点查询，请求里带上 ip 条件且回到第 1 页。
  await page.getByLabel('IP 规则').fill('10.0.0.1');
  await page.getByRole('button', { name: '查询', exact: true }).click();
  await expect.poll(() => state.listParams.at(-1)?.ip).toBe('10.0.0.1');
});

test('新增规则弹窗提交的请求体包含表单内容', async ({ page }) => {
  const state = createMockState();
  await mockApi(page, state);
  await login(page);
  await page.goto('/system/blacklist');

  await page.getByRole('button', { name: '新增规则' }).click();
  const dialog = page.getByRole('dialog', { name: '新增规则' });
  await expect(dialog).toBeVisible();

  await dialog.getByLabel('IP 规则').fill('172.16.0.0/12');
  await dialog.getByLabel('备注').fill('办公网段');
  await dialog.getByRole('button', { name: '确认' }).click();

  await expect.poll(() => state.created.length).toBe(1);
  expect(state.created[0]).toMatchObject({
    ip: '172.16.0.0/12',
    remark: '办公网段',
    status: 1,
  });
  await expect(dialog).toBeHidden();
});

test('详情请求乱序时只保留最后一次点击的行数据', async ({ page }) => {
  // 先点的「10.0.0.1」故意慢 400ms，后点的「192.168.1.0/24」立即返回，
  // 用来复现旧实现里「A 的响应覆盖 B」的竞态。
  const state = createMockState({ detailDelays: { 1: 400 } });
  await mockApi(page, state);
  await login(page);
  await page.goto('/system/blacklist');

  const rowA = page.locator('tbody tr', { hasText: '10.0.0.1' });
  const rowB = page.locator('tbody tr', { hasText: '192.168.1.0/24' });

  // 点 A 后等请求真正发出（按钮进入 loading），此时 B 行仍可点击。
  await rowA.getByRole('button', { name: '编辑' }).click();
  await expect.poll(() => state.detailRequests.length).toBe(1);
  await rowB.getByRole('button', { name: '编辑' }).click();

  const dialog = page.getByRole('dialog', { name: '编辑规则' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel('IP 规则')).toHaveValue('192.168.1.0/24');
  await expect(dialog.getByLabel('备注')).toHaveValue('内网网段');

  // 等 A 的慢响应真正发出后再校验一次：弹窗必须仍是 B 的数据，不能被旧响应覆盖。
  await expect.poll(() => state.detailServed.includes(1)).toBe(true);
  await page.waitForTimeout(200);
  await expect(dialog.getByLabel('IP 规则')).toHaveValue('192.168.1.0/24');
  await expect(dialog.getByLabel('备注')).toHaveValue('内网网段');
});

test('删除失败时保留确认弹窗，可在原地重试', async ({ page }) => {
  const state = createMockState({ deleteShouldFail: true });
  await mockApi(page, state);
  await login(page);
  await page.goto('/system/blacklist');

  const row = page.locator('tbody tr', { hasText: '10.0.0.1' });
  await row.getByRole('button', { name: '删除' }).click();

  const confirm = page.getByRole('alertdialog');
  await expect(confirm).toBeVisible();
  await expect(confirm.getByText('确认删除规则「10.0.0.1」？')).toBeVisible();

  await confirm.getByRole('button', { name: '确认' }).click();
  await expect.poll(() => state.deleteAttempts).toBe(1);
  // 删除失败后弹窗与 target 都保留，标题仍指向同一行，用户可以直接重试。
  await expect(confirm).toBeVisible();
  await expect(confirm.getByText('确认删除规则「10.0.0.1」？')).toBeVisible();

  // 放开失败开关后重试，只有这一次成功才关闭弹窗并清空 target。
  state.deleteShouldFail = false;
  await confirm.getByRole('button', { name: '确认' }).click();
  await expect.poll(() => state.deleteAttempts).toBe(2);
  await expect(confirm).toBeHidden();
  expect(state.deleted).toEqual([1]);
});

test('列表时间随偏好时区切换', async ({ page }) => {
  const state = createMockState();
  await mockApi(page, state);
  await login(page);
  await page.goto('/system/blacklist');
  await expect(page.getByText('2025-01-01 08:00')).toBeVisible();

  // 切成 UTC 后同一时间戳应提前 8 小时，证明列表不再用浏览器本地时区手拼。
  await patchTimezone(page, 'UTC');
  await page.reload();
  await expect(page.getByText('2025-01-01 00:00')).toBeVisible();
});
