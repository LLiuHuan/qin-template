import type { Page, Route } from '@playwright/test';

import { expect, test } from '@playwright/test';

/**
 * 页面缓存的代次驱逐（对应 vben `f38b4bd8c` #8487 的缓存键一致性思路）。
 *
 * 关闭页签后，KeepAlive 里的旧实例仍留在缓存中；如果重新打开时缓存键没变，
 * Vue 会直接复用旧实例，用户看到的是"上次离开时的表单内容"和"改过的筛选条件"。
 * 这里用用户管理页的筛选输入框作为观察点：填写 → 关闭页签 → 从菜单重新进入，
 * 输入框必须为空（新实例），而不是残留上一次的输入。
 */
const business = (data: unknown): string =>
  JSON.stringify({ code: 0, data, message: 'ok' });

const MENUS = [
  {
    children: [
      {
        component: 'dashboard/index',
        meta: { icon: 'lucide:layout-dashboard', order: 1, title: '工作台' },
        name: 'DashboardHome',
        path: '/dashboard',
      },
    ],
    component: 'BasicLayout',
    meta: { icon: 'lucide:layout-dashboard', order: 1, title: '工作台' },
    name: 'Dashboard',
    path: '/dashboard',
  },
  {
    children: [
      {
        component: 'system/user/index',
        meta: { icon: 'lucide:users', order: 1, title: '用户管理' },
        name: 'SystemUser',
        path: '/system/user',
      },
    ],
    component: 'BasicLayout',
    meta: { icon: 'lucide:settings', order: 100, title: '系统管理' },
    name: 'System',
    path: '/system',
  },
];

/**
 * 验证「进入不缓存的页面不会清空其它页签缓存」用的菜单：
 * A、B 两个可缓存的页签（同一个列表组件、不同的路由键与标题），外加一个
 * `meta.keepAlive: false` 的页面。三者复用同一组件，观察点都是「账号」筛选输入框。
 */
const CACHE_RETENTION_MENUS = [
  {
    children: [
      {
        component: 'dashboard/index',
        meta: { icon: 'lucide:layout-dashboard', order: 1, title: '工作台' },
        name: 'DashboardHome',
        path: '/dashboard',
      },
    ],
    component: 'BasicLayout',
    meta: { icon: 'lucide:layout-dashboard', order: 1, title: '工作台' },
    name: 'Dashboard',
    path: '/dashboard',
  },
  {
    children: [
      {
        component: 'system/user/index',
        meta: { icon: 'lucide:users', order: 1, title: '用户管理 A' },
        name: 'SystemUserA',
        path: '/system/user-a',
      },
      {
        component: 'system/user/index',
        meta: { icon: 'lucide:users', order: 2, title: '用户管理 B' },
        name: 'SystemUserB',
        path: '/system/user-b',
      },
      {
        component: 'system/user/index',
        meta: {
          icon: 'lucide:scroll-text',
          keepAlive: false,
          order: 3,
          title: '操作日志',
        },
        name: 'SystemLog',
        path: '/system/log',
      },
    ],
    component: 'BasicLayout',
    meta: { icon: 'lucide:settings', order: 100, title: '系统管理' },
    name: 'System',
    path: '/system',
  },
];

const USER_LIST = {
  list: [],
  page: 1,
  pageCount: 0,
  pageSize: 10,
  totalCount: 0,
};

async function mockApi(page: Page, menus: unknown = MENUS): Promise<void> {
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route: Route) => {
      const { pathname } = new URL(route.request().url());
      const responses: Record<string, unknown> = {
        '/api/admin/dept/tree-option': [],
        '/api/admin/role/option': { list: [] },
        '/api/admin/user/list': USER_LIST,
        '/api/auth/captcha': { enabled: false },
        '/api/auth/codes': ['dashboard:view'],
        '/api/auth/login': { accessToken: 'cache-token' },
        '/api/menu/all': menus,
        '/api/user/info': {
          homePath: '/dashboard',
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

async function login(page: Page, menus: unknown = MENUS): Promise<void> {
  await mockApi(page, menus);
  await page.goto('/auth/login');
  await page.locator('#login-account').fill('super');
  await page.locator('#login-password').fill('super-password');
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/u, { timeout: 20_000 });
}

/** 通过侧边菜单进入用户管理（不直接 goto，保持页签由真实导航产生）。 */
async function openUserPage(page: Page): Promise<void> {
  await page.getByRole('button', { name: '系统管理' }).click();
  await page.getByRole('button', { name: '用户管理' }).click();
  await expect(page).toHaveURL(/\/system\/user$/u, { timeout: 15_000 });
}

test('关闭页签后重新打开同一页面，表单状态不会残留', async ({ page }) => {
  await login(page);
  await openUserPage(page);

  // 找到一个确定的筛选输入框：账号筛选是 DataPanel 里的第一个 Input。
  const accountFilter = page
    .locator('label')
    .filter({ hasText: '账号' })
    .locator('input')
    .first();
  await accountFilter.fill('残留标记');
  await expect(accountFilter).toHaveValue('残留标记');

  // 关闭当前页签：页签的关闭按钮 aria-label 形如「关闭 用户管理」。
  await page.getByRole('button', { name: '关闭 用户管理' }).click();
  await expect(page).not.toHaveURL(/\/system\/user$/u, { timeout: 15_000 });

  // 从菜单重新进入：缓存键带上了新代次，必须拿到新实例。
  await openUserPage(page);
  await expect(accountFilter).toHaveValue('');
});

/**
 * 通过侧边菜单进入任意页面。
 *
 * 菜单分组是可折叠的：目标菜单项已经可见时不再点分组，否则会把它重新收起。
 */
async function openMenuPage(
  page: Page,
  group: string,
  item: string,
  url: RegExp,
): Promise<void> {
  const target = page.getByRole('button', { name: item, exact: true });
  if (!(await target.isVisible())) {
    await page.getByRole('button', { name: group, exact: true }).click();
  }
  await target.click();
  await expect(page).toHaveURL(url, { timeout: 15_000 });
}

/**
 * 等路由切换真正落到页面上。
 *
 * 切换动画期间，离场页面仍留在 DOM 里（绝对定位覆盖层），此时按标签查找输入框可能
 * 命中正在离场的旧页面，把内容填进一个马上要被移走的实例。先等目标页签选中、
 * 离场元素消失，再操作页面内容。
 */
async function waitForRouteSettled(page: Page, title: string): Promise<void> {
  await expect(
    page.getByRole('tab', { name: title, exact: true }),
  ).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.page-route-leave-active')).toHaveCount(0);
}

/**
 * 核心验收：进入 `meta.keepAlive: false` 的页面后，其它页签已经缓存的实例必须还在。
 *
 * 修复前 <KeepAlive> 上带着 `v-if="keepAlive"`，进入不缓存的页面会让整个 KeepAlive
 * 卸载，所有页签的缓存实例一起销毁；切回 A/B 时页面重新挂载，未提交的输入全部丢失。
 */
test('进入 meta.keepAlive=false 的页面后，其它页签的缓存实例仍然保留', async ({
  page,
}) => {
  await login(page, CACHE_RETENTION_MENUS);

  // 账号筛选输入框。KeepAlive 只把非激活页面移出 DOM，因此页面上只有当前页的那一个。
  const accountFilter = page
    .locator('label')
    .filter({ hasText: '账号' })
    .locator('input')
    .first();

  // A：留下未提交的内容。
  await openMenuPage(page, '系统管理', '用户管理 A', /\/system\/user-a$/u);
  await waitForRouteSettled(page, '用户管理 A');
  await accountFilter.fill('A 页未提交内容');
  await expect(accountFilter).toHaveValue('A 页未提交内容');

  // B：同样留下未提交的内容。
  await openMenuPage(page, '系统管理', '用户管理 B', /\/system\/user-b$/u);
  await waitForRouteSettled(page, '用户管理 B');
  await accountFilter.fill('B 页未提交内容');
  await expect(accountFilter).toHaveValue('B 页未提交内容');

  // 进入不缓存的页面：这一步会把 A、B 都挤出激活状态。
  await openMenuPage(page, '系统管理', '操作日志', /\/system\/log$/u);
  await waitForRouteSettled(page, '操作日志');

  // 切回 A：缓存实例若被销毁，输入框会是空的。
  await page.getByRole('tab', { name: '用户管理 A' }).click();
  await expect(page).toHaveURL(/\/system\/user-a$/u, { timeout: 15_000 });
  await waitForRouteSettled(page, '用户管理 A');
  await expect(accountFilter).toHaveValue('A 页未提交内容');

  // 切回 B：两个页签的缓存都应该还在。
  await page.getByRole('tab', { name: '用户管理 B' }).click();
  await expect(page).toHaveURL(/\/system\/user-b$/u, { timeout: 15_000 });
  await waitForRouteSettled(page, '用户管理 B');
  await expect(accountFilter).toHaveValue('B 页未提交内容');

  // 不缓存的页面本身不应进缓存：重新进入时必须是新实例（输入框为空）。
  await openMenuPage(page, '系统管理', '操作日志', /\/system\/log$/u);
  await waitForRouteSettled(page, '操作日志');
  await expect(accountFilter).toHaveValue('');
});
