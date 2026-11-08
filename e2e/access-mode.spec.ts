import type { Page, Route } from '@playwright/test';

import { expect, test } from '@playwright/test';

/**
 * 菜单来源（accessMode）与本地路由角色门禁。
 *
 * 线上问题：某个浏览器一直看不到后端下发的「系统管理」菜单。两个独立原因：
 * 1. 本地路由用 `roles: ['super','admin']` 过滤，而库里真实角色码是 `super-admin`，
 *    于是 frontend 权限模式下整个系统管理目录被过滤掉；
 * 2. 旧模板把菜单来源默认写成 `frontend` 且没有暴露开关，缓存里的这个值会让后端菜单
 *    永远不生效。这里锁定「角色码对齐后 frontend 模式可用」与「一次性纠正旧默认值」。
 *
 * 注意：偏好缓存的键与默认签名都由应用生成（`q-v<version>-settingStore`），手写固定键
 * 既可能写到应用不读的位置，也会因为签名不匹配触发整体重置而掩盖一次性迁移，因此这里
 * 总是先让应用自己写一次快照，再就地篡改需要模拟的字段。
 */
const business = (data: unknown): string =>
  JSON.stringify({ code: 0, data, message: 'ok' });

const MIGRATION_FLAG = 'q-vmigration:access-mode-mixed-v1';
const CODES = ['dashboard:view'];

/** 与后端 /menu/all 同形的载荷，用于验证 mixed 模式下后端菜单生效。 */
const BACKEND_MENUS = [
  {
    children: [
      {
        component: 'system/user/index',
        meta: {
          icon: 'lucide:users',
          order: 1,
          permission: 'sys:user:list',
          title: '用户管理',
        },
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

async function mockApi(
  page: Page,
  options: { menus?: unknown[] } = {},
): Promise<void> {
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route: Route) => {
      const { pathname } = new URL(route.request().url());
      const responses: Record<string, unknown> = {
        '/api/auth/captcha': { enabled: false },
        '/api/auth/codes': CODES,
        '/api/auth/login': { accessToken: 'access-mode-token' },
        '/api/menu/all': options.menus ?? [],
        '/api/user/info': {
          id: '62',
          // 真实角色码：旧模板门禁里的 super/admin 永远匹配不上它。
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

async function login(page: Page): Promise<void> {
  await page.goto('/auth/login');
  await page.locator('#login-account').fill('super');
  await page.locator('#login-password').fill('super-password');
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/overview$/u, { timeout: 20_000 });
}

/** 让应用自己把偏好快照写进本地缓存（切换一次主题即可触发一次写入）。 */
async function writePreferenceSnapshot(page: Page): Promise<void> {
  await page
    .getByRole('button', { name: /切换(深色|浅色)主题/u })
    .first()
    .click();
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            Object.keys(localStorage).filter((key) =>
              key.endsWith('-settingStore'),
            ).length,
        ),
      { timeout: 10_000 },
    )
    .toBeGreaterThan(0);
}

/** 就地篡改缓存里的菜单来源，并按需清除一次性迁移标记。 */
async function patchAccessMode(
  page: Page,
  options: { clearMigrationFlag: boolean },
): Promise<void> {
  const patched = await page.evaluate(
    ([flag, clear]) => {
      const key = Object.keys(localStorage).find((item) =>
        item.endsWith('-settingStore'),
      );
      if (!key) return null;
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as {
        preferences?: { app?: { accessMode?: string } };
      };
      parsed.preferences ??= {};
      parsed.preferences.app ??= {};
      parsed.preferences.app.accessMode = 'frontend';
      localStorage.setItem(key, JSON.stringify(parsed));
      if (clear) localStorage.removeItem(flag);
      else localStorage.setItem(flag, '1');
      return key;
    },
    [MIGRATION_FLAG, options.clearMigrationFlag] as const,
  );
  expect(patched).not.toBeNull();
}

async function readAccessMode(page: Page): Promise<string | undefined> {
  return page.evaluate(() => {
    const key = Object.keys(localStorage).find((item) =>
      item.endsWith('-settingStore'),
    );
    if (!key) return undefined;
    const raw = localStorage.getItem(key);
    if (!raw) return undefined;
    return (
      JSON.parse(raw) as { preferences?: { app?: { accessMode?: string } } }
    ).preferences?.app?.accessMode;
  });
}

test('frontend 菜单来源下，系统管理不会再被角色门禁过滤掉', async ({
  page,
}) => {
  await mockApi(page);
  await login(page);
  await writePreferenceSnapshot(page);
  // 保留迁移标记，确保应用的是一次真正的 frontend 菜单来源。
  await patchAccessMode(page, { clearMigrationFlag: false });

  await page.reload();
  await expect(page).toHaveURL(/\/dashboard\/overview$/u, { timeout: 20_000 });

  // 角色码对齐后，frontend 模式必须能看到系统管理目录。
  const systemMenu = page.getByText('系统管理', { exact: true }).first();
  await expect(systemMenu).toBeVisible({ timeout: 15_000 });
  // 折叠状态下子项是隐藏的，展开后再断言。
  await systemMenu.click();
  await expect(page.getByText('用户管理', { exact: true }).first()).toBeVisible(
    {
      timeout: 10_000,
    },
  );
});

test('缓存里遗留的 frontend 菜单来源会被一次性纠正为默认值', async ({
  page,
}) => {
  await mockApi(page, { menus: BACKEND_MENUS });
  await login(page);
  await writePreferenceSnapshot(page);
  // 模拟旧模板没有暴露开关时写下的值：清除迁移标记，让它看起来是首次升级。
  await patchAccessMode(page, { clearMigrationFlag: true });
  expect(await readAccessMode(page)).toBe('frontend');

  await page.reload();
  await expect(page).toHaveURL(/\/dashboard\/overview$/u, { timeout: 20_000 });

  // 一次性迁移把菜单来源纠正为当前默认值，并留下标记避免反复覆盖用户选择。
  await expect.poll(() => readAccessMode(page)).toBe('mixed');
  expect(
    await page.evaluate((flag) => localStorage.getItem(flag), MIGRATION_FLAG),
  ).toBe('1');
});

test('mixed 菜单来源下后端下发的菜单正常渲染', async ({ page }) => {
  await mockApi(page, { menus: BACKEND_MENUS });
  await login(page);

  await expect(page.getByText('系统管理', { exact: true }).first()).toBeVisible(
    { timeout: 15_000 },
  );
  await page.getByText('系统管理', { exact: true }).first().click();
  await expect(page.getByText('用户管理', { exact: true }).first()).toBeVisible(
    {
      timeout: 10_000,
    },
  );
});
