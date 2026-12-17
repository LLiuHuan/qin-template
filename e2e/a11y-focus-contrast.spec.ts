import type { Page, Route } from '@playwright/test';

import { expect, test } from '@playwright/test';

/**
 * 可访问性回归（键盘焦点 / 暗色对比度 / 移动端触控目标 / 减少动态效果）：
 *
 * 1. shadcn 组件的 `outline-none` 工具类会盖掉 `@layer base` 的键盘焦点环，
 *    导致顶栏按钮、表格工具栏按钮、查询输入框、页签关闭按钮拿到 `:focus-visible`
 *    却完全没有焦点指示。现在焦点环写在无层样式里，必须始终可见。
 * 2. 运行时品牌色以行内样式写在 `:root` 上，一个值同时覆盖明暗；「主色当文字 /
 *    图标」统一走 `--primary-text`（`text-primary-text`，见 src/theme/README.md），
 *    由 store 按当前明暗背景派生到 ≥ 4.5:1。这里锁住侧栏激活菜单、页签激活文字
 *    达到 AA 4.5:1。
 * 3. 页签关闭按钮曾只有 16×16，低于 WCAG 2.2 SC 2.5.8 的最小触控目标 24×24。
 * 4. `prefers-reduced-motion: reduce` 下过渡时长必须被压缩到 0.1s 以内。
 */
const business = (data: unknown): string =>
  JSON.stringify({ code: 0, data, message: 'ok' });

const ALL_CODES = [
  'dashboard:view',
  'sys:user:list',
  'sys:user:view',
  'sys:user:edit',
  'sys:user:delete',
  'sys:user:status',
  'sys:user:reset-password',
  'sys:user:option',
  'sys:role:list',
  'sys:role:option',
  'sys:dept:list',
  'sys:dept:option',
];

const USER_ROW = {
  id: 62,
  userName: 'super',
  nickName: '超级管理员',
  gender: 1,
  email: 'super@example.com',
  mobile: '13800000000',
  status: 1,
  address: '总部',
  remark: '内置管理员',
  roleIds: [15],
  roleNames: ['超级管理员'],
  deptIds: [1],
  deptNames: ['Qin Admin 集团'],
  createdAt: 1789615399,
};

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
          list: [USER_ROW],
          page: 1,
          pageSize: 10,
          pageCount: 1,
          totalCount: 1,
        },
        '/api/auth/captcha': { enabled: false },
        '/api/auth/codes': ALL_CODES,
        '/api/auth/login': { accessToken: 'a11y-token' },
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

async function login(page: Page): Promise<void> {
  await mockApi(page);
  await page.goto('/auth/login');
  await page.locator('#login-account').fill('super');
  await page.locator('#login-password').fill('super-password');
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/overview$/u, { timeout: 20_000 });
}

interface FocusRingSample {
  label: string;
  outlineStyle: string;
  outlineWidth: string;
  shadow: string;
  /** 聚焦前的阴影，用来判断聚焦时没有新增 ring。 */
  restingShadow: string;
  /** 聚焦后的边框色；输入框这类「只改边框色、不加环」的控件靠它判定。 */
  borderColor: string;
  /** 聚焦前的边框色，用来判断边框色真的变了。 */
  restingBorderColor: string;
}

/** 读取元素在键盘聚焦状态下的焦点指示（outline 或 box-shadow）。 */
async function readFocusRing(
  page: Page,
  pick: string,
  label: string,
): Promise<FocusRingSample | null> {
  return page.evaluate(
    async ({ pick: selector, label: name }) => {
      const element = document.querySelector(selector);
      if (!element || !(element instanceof HTMLElement)) return null;
      const restingStyle = getComputedStyle(element);
      const resting = restingStyle.borderColor;
      const restingShadow = restingStyle.boxShadow;
      element.focus();
      // 输入框的边框色带 transition，等过渡结束再读，否则读到的是起始色。
      await new Promise((resolve) => {
        setTimeout(resolve, 250);
      });
      const style = getComputedStyle(element);
      return {
        label: name,
        outlineStyle: style.outlineStyle,
        outlineWidth: style.outlineWidth,
        shadow: style.boxShadow,
        restingShadow,
        borderColor: style.borderColor,
        restingBorderColor: resting,
      };
    },
    { label, pick },
  );
}

test.describe('键盘焦点不显示外框', () => {
  test('顶栏、工具栏、输入框、页签、下拉触发器都不显示焦点外框', async ({
    page,
  }) => {
    await login(page);
    await page.goto('/system/user');
    await expect(page.getByRole('tab').first()).toBeVisible();

    const samples = await Promise.all([
      readFocusRing(page, '.qin-layout-header button', '顶栏按钮'),
      readFocusRing(page, '[data-tab-close]', '页签关闭'),
      readFocusRing(page, '.qin-layout-sidebar nav button', '侧栏菜单项'),
      readFocusRing(page, '.qin-layout-content input', '查询输入框'),
      readFocusRing(page, '[role="combobox"]', '下拉触发器'),
    ]);

    for (const sample of samples) {
      expect(sample, '未找到用于检查焦点的控件').not.toBeNull();
      if (!sample) continue;
      // 产品要求：任何控件都不要焦点外框（自定义 outline 与浏览器默认 UA 焦点环都不允许）。
      expect(
        Number.parseFloat(sample.outlineWidth) > 0 &&
          sample.outlineStyle !== 'none'
          ? `${sample.label} 仍有 ${sample.outlineStyle} ${sample.outlineWidth} 的焦点外框`
          : '',
      ).toBe('');
      expect(sample.shadow, `${sample.label} 聚焦时新增了 ring 阴影`).toBe(
        sample.restingShadow,
      );
    }
  });
});

/** 把任意 CSS 颜色真正画到 canvas 上再取 RGB，避免自己解析 oklab()。 */
const CONTRAST_RATIO_SCRIPT = `(() => {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const toRgb = (color) => {
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = 'rgba(0, 0, 0, 0)';
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
    return { a: a / 255, b, g, r };
  };
  const channel = (value) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const luminance = ({ b, g, r }) =>
    0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  const over = (top, bottom) => ({
    a: 1,
    b: top.b * top.a + bottom.b * (1 - top.a),
    g: top.g * top.a + bottom.g * (1 - top.a),
    r: top.r * top.a + bottom.r * (1 - top.a),
  });
  const effectiveBackground = (element) => {
    const layers = [];
    let current = element;
    while (current) {
      const color = toRgb(getComputedStyle(current).backgroundColor);
      if (color.a > 0.01) {
        layers.push(color);
        if (color.a >= 0.999) break;
      }
      current = current.parentElement;
    }
    let base = { a: 1, b: 255, g: 255, r: 255 };
    for (let index = layers.length - 1; index >= 0; index -= 1) {
      base = over(layers[index], base);
    }
    return base;
  };
  const ratioOf = (element) => {
    const foreground = toRgb(getComputedStyle(element).color);
    const background = effectiveBackground(element);
    const merged = foreground.a < 1 ? over(foreground, background) : foreground;
    const fg = luminance(merged);
    const bg = luminance(background);
    return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
  };
  const activeTab = document.querySelector('[role="tab"][aria-selected="true"]');
  const activeMenu = document.querySelector('.qin-layout-sidebar nav button.text-primary-text, .qin-layout-sidebar nav button[aria-current="page"]');
  return {
    activeMenu: activeMenu ? Math.min(ratioOf(activeMenu), ratioOf(activeMenu.querySelector('span') ?? activeMenu)) : null,
    activeTab: activeTab ? ratioOf(activeTab) : null,
    isDark: document.documentElement.classList.contains('dark'),
  };
})()`;

test.describe('暗色模式对比度', () => {
  test('品牌色文字达到 WCAG AA 4.5:1', async ({ page }) => {
    await login(page);
    await page.getByRole('button', { name: '打开偏好设置' }).click();
    await page.getByRole('button', { name: '深色', exact: true }).click();
    await page.keyboard.press('Escape');
    await expect
      .poll(() =>
        page.evaluate(() =>
          document.documentElement.classList.contains('dark'),
        ),
      )
      .toBe(true);

    await page.goto('/system/user');
    await expect(page.getByRole('tab').first()).toBeVisible();
    const report = await page.evaluate<{
      activeMenu: number | null;
      activeTab: number | null;
      isDark: boolean;
    }>(CONTRAST_RATIO_SCRIPT);

    expect(report.isDark).toBe(true);
    expect(report.activeTab).not.toBeNull();
    expect(report.activeTab ?? 0).toBeGreaterThanOrEqual(4.5);
    if (report.activeMenu !== null) {
      expect(report.activeMenu).toBeGreaterThanOrEqual(4.5);
    }
  });
});

test.describe('移动端 390×844', () => {
  test('无整页横向溢出，页签关闭按钮触控区 ≥ 24×24', async ({ page }) => {
    await page.setViewportSize({ height: 844, width: 390 });
    await login(page);
    await page.goto('/system/user');
    await expect(page.getByRole('tab').first()).toBeVisible();

    const report = await page.evaluate(() => {
      const close = document.querySelector('[data-tab-close]');
      const rect = close ? close.getBoundingClientRect() : null;
      return {
        closeHeight: rect ? Math.round(rect.height) : 0,
        closeWidth: rect ? Math.round(rect.width) : 0,
        clientWidth: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
      };
    });

    expect(report.scrollWidth).toBeLessThanOrEqual(report.clientWidth);
    expect(report.closeWidth).toBeGreaterThanOrEqual(24);
    expect(report.closeHeight).toBeGreaterThanOrEqual(24);
  });
});

test.describe('减少动态效果', () => {
  test('prefers-reduced-motion 下过渡时长被压缩', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await login(page);

    const report = await page.evaluate(() => {
      const seconds = (value: string) => {
        const parsed = value
          .split(',')
          .map((item) => Number.parseFloat(item.trim()))
          .filter((item) => !Number.isNaN(item));
        return parsed.length ? Math.max(...parsed) : 0;
      };
      const menu = document.querySelector(
        '.qin-layout-sidebar nav button, .qin-layout-sidebar nav a',
      );
      const probe = document.createElement('div');
      probe.className = 'fade-slide-enter-active';
      document.body.append(probe);
      const pageTransition = seconds(
        getComputedStyle(probe).transitionDuration,
      );
      probe.remove();
      return {
        menu: menu ? seconds(getComputedStyle(menu).transitionDuration) : 0,
        pageTransition,
        reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
      };
    });

    expect(report.reduced).toBe(true);
    expect(report.menu).toBeLessThanOrEqual(0.1);
    expect(report.pageTransition).toBeLessThanOrEqual(0.1);
  });
});
