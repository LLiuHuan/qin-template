import type { Page, Route } from '@playwright/test';

import { expect, test } from '@playwright/test';

/**
 * 布局交互回归（用户反馈批次）：
 *
 * 1. 双列悬浮菜单收起时只淡出，不允许横向平移（曾出现「先左移再消失」）。
 * 2. 双列第二列收起后，条目与第一列窄栏一致：正方形、纯图标。
 * 3. 水平布局的二级菜单可点击并跳转（此前被当成一级目录点击吞掉）。
 * 4. 水平布局二级菜单项过多时在面板内滚动，不能溢出视口后被裁掉。
 * 5. 侧边导航（顶部通栏 + 左侧菜单）的品牌区不能贴住窗口左边。
 */
const business = (data: unknown): string =>
  JSON.stringify({ code: 0, data, message: 'ok' });

interface DualCloseSample {
  opacity: number;
  railActive: string | null;
  texts: string;
}

const extraChildren = Array.from({ length: 18 }, (_, index) => ({
  component: 'features/table',
  meta: { order: index + 10, title: `示例 ${index + 1}` },
  name: `Demo${index + 1}`,
  path: `/features/demo-${index + 1}`,
}));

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
        component: 'features/table',
        meta: { icon: 'lucide:table', order: 1, title: '表格' },
        name: 'FeaturesTable',
        path: '/features/table',
      },
      {
        component: 'features/form',
        meta: { icon: 'lucide:form-input', order: 2, title: '表单' },
        name: 'FeaturesForm',
        path: '/features/form',
      },
      ...extraChildren,
    ],
    component: 'BasicLayout',
    meta: { icon: 'lucide:puzzle', order: 2, title: '功能示例' },
    name: 'Features',
    path: '/features',
  },
  {
    children: [
      {
        component: 'system/user',
        meta: { icon: 'lucide:users', order: 1, title: '用户管理' },
        name: 'SystemUser',
        path: '/system/user',
      },
      {
        component: 'system/role',
        meta: { icon: 'lucide:shield', order: 2, title: '角色管理' },
        name: 'SystemRole',
        path: '/system/role',
      },
    ],
    component: 'BasicLayout',
    meta: { icon: 'lucide:settings', order: 3, title: '系统管理' },
    name: 'System',
    path: '/system',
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
        '/api/auth/login': { accessToken: 'layout-token' },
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

/** 打开偏好设置并切换到指定布局（走真实用户路径，不直接写 localStorage）。 */
async function switchLayout(page: Page, label: string): Promise<void> {
  await page.getByRole('button', { name: '打开偏好设置' }).click();
  await page.getByRole('tab', { name: '布局' }).click();
  await page.getByRole('button', { name: label }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: '偏好设置' })).toBeHidden({
    timeout: 5_000,
  });
}

function sidebarAt(page: Page, index: number) {
  return page.locator('.qin-layout-sidebar').nth(index);
}

async function opacityOf(page: Page, index: number): Promise<number> {
  return sidebarAt(page, index).evaluate((element) =>
    Number(getComputedStyle(element).opacity),
  );
}

test('双列悬浮菜单收起时原地淡出，不横向平移', async ({ page }) => {
  await login(page);
  await switchLayout(page, '双列菜单');
  // 取消固定后第二列才是悬浮层，收起动画也才有意义。
  await page.getByRole('button', { name: '取消固定子菜单' }).click();

  const railSystem = sidebarAt(page, 0).getByRole('button', {
    name: '系统管理',
  });
  const railBox = await railSystem.boundingBox();
  if (!railBox) throw new Error('第一列菜单条目未渲染');
  await page.mouse.move(
    railBox.x + railBox.width / 2,
    railBox.y + railBox.height / 2,
  );
  await expect.poll(() => opacityOf(page, 1)).toBeGreaterThan(0.9);

  const leftBefore = await sidebarAt(page, 1).evaluate((element) =>
    Math.round(element.getBoundingClientRect().left),
  );

  // 离开第一列，等待淡出过程开始。
  await page.mouse.move(1000, 600);
  await expect.poll(() => opacityOf(page, 1)).toBeLessThan(0.5);

  const leftAfter = await sidebarAt(page, 1).evaluate((element) =>
    Math.round(element.getBoundingClientRect().left),
  );
  expect(leftAfter).toBe(leftBefore);
});

test('双列悬浮菜单淡出过程中不切换菜单上下文', async ({ page }) => {
  await login(page);
  await switchLayout(page, '双列菜单');
  await page.getByRole('button', { name: '取消固定子菜单' }).click();

  const secondColumnItems = async () =>
    (await sidebarAt(page, 1).locator('nav button').allInnerTexts()).join('|');

  // 悬浮到非当前路由所在的分组，第二列换成该分组的内容。
  const railSystem = sidebarAt(page, 0).getByRole('button', {
    name: '系统管理',
  });
  const railBox = await railSystem.boundingBox();
  if (!railBox) throw new Error('第一列菜单条目未渲染');
  await page.mouse.move(
    railBox.x + railBox.width / 2,
    railBox.y + railBox.height / 2,
  );
  await expect.poll(secondColumnItems).toContain('用户管理');

  // 逐帧采样收起过程：透明度、第一列选中项与第二列文字必须成对记录，
  // 才能断言「选中态立刻回位、第二列内容等淡出完再换」。
  await sidebarAt(page, 1).evaluate((element) => {
    const samples: DualCloseSample[] = [];
    (
      globalThis as { __dualCloseSamples?: DualCloseSample[] }
    ).__dualCloseSamples = samples;
    const startedAt = performance.now();
    const tick = () => {
      const texts = [...element.querySelectorAll('nav button')]
        .map((button) => button.textContent?.trim() ?? '')
        .join('|');
      const railActive =
        document
          .querySelector('.qin-layout-sidebar [aria-current="page"]')
          ?.getAttribute('aria-label') ?? null;
      samples.push({
        opacity: Number(getComputedStyle(element).opacity),
        railActive,
        texts,
      });
      if (performance.now() - startedAt < 800) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  await page.mouse.move(1000, 600);
  await page.waitForTimeout(900);

  const samples = await page.evaluate<DualCloseSample[]>(
    () =>
      (globalThis as { __dualCloseSamples?: DualCloseSample[] })
        .__dualCloseSamples ?? [],
  );

  const fading = samples.filter(
    (sample) => sample.opacity > 0.1 && sample.opacity < 0.9,
  );
  expect(fading.length).toBeGreaterThan(0);
  for (const sample of fading) {
    // 淡出过程中内容仍是悬浮的分组，不能中途切回当前路由的上下文。
    expect(sample.texts).toContain('用户管理');
    // 第一列的选中态必须已经回位，不能等淡出动画结束才移动。
    expect(sample.railActive).toBe('仪表盘');
  }

  // 当前路由所在分组的内容只在完全淡出之后才允许出现。
  expect(samples.some((sample) => sample.texts.includes('工作台'))).toBe(true);
  for (const sample of samples) {
    if (sample.texts.includes('工作台'))
      expect(sample.opacity).toBeLessThanOrEqual(0.05);
  }
});

test('双列第二列收起后条目与第一列窄栏一致，为正方形纯图标', async ({
  page,
}) => {
  await login(page);
  await switchLayout(page, '双列菜单');
  await page.getByRole('button', { name: '折叠子菜单' }).click();

  const firstItem = sidebarAt(page, 1).locator('nav button').first();
  await expect(firstItem).toBeVisible();

  const box = await firstItem.boundingBox();
  if (!box) throw new Error('第二列菜单条目未渲染');
  expect(Math.round(box.width)).toBe(Math.round(box.height));
  // 纯图标：不再渲染折叠标题文字。
  await expect(firstItem).toHaveText('');
});

test('水平布局点击二级菜单可以跳转', async ({ page }) => {
  await login(page);
  await switchLayout(page, '水平');

  await page.getByRole('button', { name: '功能示例' }).hover();
  await page.getByRole('button', { name: '表格' }).click();

  await expect(page).toHaveURL(/\/features\/table$/u, { timeout: 15_000 });
});

test('水平布局二级菜单过多时在面板内滚动', async ({ page }) => {
  await login(page);
  await switchLayout(page, '水平');

  await page.getByRole('button', { name: '功能示例' }).hover();
  const viewport = page.locator('[data-slot="navigation-menu-viewport"]');
  await expect(viewport).toBeVisible();

  const metrics = await viewport.evaluate((element) => {
    const content = element.querySelector<HTMLElement>(
      '[data-slot="navigation-menu-content"]',
    );
    return {
      contentClientHeight: content?.clientHeight ?? 0,
      contentScrollHeight: content?.scrollHeight ?? 0,
      overflowY: content ? getComputedStyle(content).overflowY : '',
      viewportBottom: Math.round(element.getBoundingClientRect().bottom),
      windowHeight: globalThis.innerHeight,
    };
  });

  // 内容超过可用高度时在面板内滚动，而不是被 overflow-hidden 的 viewport 裁掉。
  expect(metrics.overflowY).toBe('auto');
  expect(metrics.contentScrollHeight).toBeGreaterThan(
    metrics.contentClientHeight,
  );
  expect(metrics.viewportBottom).toBeLessThanOrEqual(metrics.windowHeight);
});

test('侧边导航的品牌区与侧栏保持同一左侧留白', async ({ page }) => {
  await login(page);
  await switchLayout(page, '侧边导航');

  // 进入真实子页，确保左侧菜单正常渲染。
  await page.getByRole('button', { name: '系统管理' }).click();
  await page.getByRole('button', { name: '用户管理' }).click();
  await expect(page).toHaveURL(/\/system\/user$/u, { timeout: 15_000 });

  const metrics = await page.evaluate(() => {
    const logo = document.querySelector<HTMLElement>('.qin-layout-header-logo');
    const avatar = logo?.querySelector<HTMLElement>(
      'img, span[style*="height"]',
    );
    const sidebar = document.querySelector<HTMLElement>('.qin-layout-sidebar');
    return {
      avatarLeft: avatar ? Math.round(avatar.getBoundingClientRect().left) : 0,
      logoRight: logo ? Math.round(logo.getBoundingClientRect().right) : 0,
      sidebarRight: sidebar
        ? Math.round(sidebar.getBoundingClientRect().right)
        : 0,
    };
  });

  // 修复前 Logo 贴住窗口左边缘（left = 0），与侧栏菜单的左侧留白不一致。
  expect(metrics.avatarLeft).toBeGreaterThanOrEqual(8);
  // Logo 分区右边界仍与下方侧栏对齐，避免分隔线错位。
  expect(metrics.logoRight).toBe(metrics.sidebarRight);
});
