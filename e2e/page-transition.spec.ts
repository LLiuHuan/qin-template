import type { Page, Route } from '@playwright/test';

import { expect, test } from '@playwright/test';

/**
 * 页面切换动画回归（用户反馈批次）：
 *
 * 1. 内容容器高度不能跟着页面内容收缩：否则从高页面切到矮页面时，离场页会被
 *    裁到新页面的高度，动画结束前后出现明显的"高度跳变"。
 * 2. 过渡期间容器不能被浏览器当成滚动容器：单轴 overflow: hidden 会把另一轴
 *    提升为 auto，离场页内容高于容器时闪出滚动条，动画结束后滚动条消失，
 *    内容宽度被挤动产生横向位移（Windows 等非 overlay 滚动条平台尤其明显）。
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
  {
    children: [
      {
        component: 'system/user',
        meta: { icon: 'lucide:users', order: 1, title: '用户管理' },
        name: 'SystemUser',
        path: '/system/user',
      },
    ],
    component: 'BasicLayout',
    meta: { icon: 'lucide:settings', order: 2, title: '系统管理' },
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
        '/api/auth/login': { accessToken: 'transition-token' },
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

interface TransitionFrame {
  /** 内容容器高度（离场页即按此高度裁剪）。 */
  containerHeight: number;
  /** 内容容器是否被提升为滚动容器。 */
  containerScrollable: boolean;
  /** 容器是否出现滚动条（非 overlay 平台会占用布局宽度）。 */
  containerScrollbarWidth: number;
  /** 页面根元素的横向偏移，用于发现滚动条挤动。 */
  contentLeft: number;
  /** 是否处于过渡激活态（enter-active / leave-active 类存在）。 */
  transitionActive: boolean;
}

async function measure(page: Page): Promise<TransitionFrame> {
  return page.evaluate(() => {
    const container = document.querySelector<HTMLElement>(
      '.page-route-container',
    );
    if (!container) throw new Error('页面容器未渲染');
    const style = getComputedStyle(container);
    return {
      containerHeight: Math.round(container.getBoundingClientRect().height),
      containerScrollable: ['auto', 'scroll'].includes(style.overflowY),
      containerScrollbarWidth: container.offsetWidth - container.clientWidth,
      contentLeft: Math.round(container.getBoundingClientRect().left),
      transitionActive: Boolean(
        container.querySelector(
          '[class*="enter-active"], [class*="leave-active"]',
        ),
      ),
    };
  });
}

test('页面切换动画不出现高度跳变与滚动条', async ({ page }) => {
  await login(page);
  await page.goto('/system/user');
  await expect(page).toHaveURL(/\/system\/user$/u, { timeout: 20_000 });
  await expect(page.locator('.page-route-container')).toBeVisible();
  await page.waitForTimeout(400);

  const tallFrame = await measure(page);

  // 逐帧采样切换动画期间的容器状态。
  await page.evaluate(() => {
    const win = globalThis as unknown as {
      __frames: unknown[];
      __stop: boolean;
    };
    win.__frames = [];
    win.__stop = false;
    const start = performance.now();
    const loop = () => {
      const container = document.querySelector<HTMLElement>(
        '.page-route-container',
      );
      if (container) {
        const style = getComputedStyle(container);
        win.__frames.push({
          containerHeight: Math.round(container.getBoundingClientRect().height),
          containerScrollable: ['auto', 'scroll'].includes(style.overflowY),
          containerScrollbarWidth:
            container.offsetWidth - container.clientWidth,
          contentLeft: Math.round(container.getBoundingClientRect().left),
          transitionActive: Boolean(
            container.querySelector(
              '[class*="enter-active"], [class*="leave-active"]',
            ),
          ),
        });
      }
      if (performance.now() - start < 1200 && !win.__stop) {
        requestAnimationFrame(loop);
      }
    };
    requestAnimationFrame(loop);
  });

  // 切到相对较矮的「工作台」页面，动画结束后再采样一次。
  await page
    .getByRole('tab', { name: /工作台/u })
    .first()
    .click();
  await expect(page).toHaveURL(/\/dashboard\/overview$/u, { timeout: 10_000 });
  await page.waitForTimeout(1300);
  const shortFrame = await measure(page);
  const frames = await page.evaluate(
    () =>
      (globalThis as unknown as { __frames: TransitionFrame[] })
        .__frames as TransitionFrame[],
  );

  expect(frames.length).toBeGreaterThan(10);
  // 动画真的在跑：采样里必须出现 enter-active / leave-active，否则「高度稳定」
  // 也可能只是动画整体失效后的假通过。
  expect(frames.some((frame) => frame.transitionActive)).toBe(true);
  // 高度稳定：矮页面的内容容器不应比高页面矮，否则离场页会被裁掉下半部分。
  expect(shortFrame.containerHeight).toBe(tallFrame.containerHeight);
  for (const frame of frames) {
    expect(frame.containerHeight).toBe(tallFrame.containerHeight);
    // 过渡期间容器不能变成滚动容器，也不允许出现占用布局的滚动条。
    expect(frame.containerScrollable).toBe(false);
    expect(frame.containerScrollbarWidth).toBe(0);
    expect(frame.contentLeft).toBe(tallFrame.contentLeft);
  }
});
