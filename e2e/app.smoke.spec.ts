import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

function businessResponse(data: unknown): string {
  return JSON.stringify({ code: 0, data, message: 'ok' });
}

async function mockApplicationApi(page: Page): Promise<void> {
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const { pathname } = new URL(route.request().url());
      const responses: Record<string, unknown> = {
        // 登录页在 onMounted 里会取验证码配置；缺这一项时 captchaError 置真，
        // handleSubmit 会直接 return，后面的登录相关断言全部失败。
        '/api/auth/captcha': { enabled: false },
        '/api/auth/codes': ['dashboard:view'],
        '/api/auth/login': { accessToken: 'e2e-access-token' },
        // mixed 模式下总是请求后端菜单；返回空数组表示只用本地路由，保持原有用例语义。
        // Mixed mode always requests backend menus; an empty array keeps these cases on local routes only.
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

async function login(page: Page): Promise<void> {
  await page.goto('/auth/login');
  await page.locator('#login-account').fill('e2e-user');
  await page.locator('#login-password').fill('correct-password');
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/overview$/u);
  await expect(
    page.getByRole('heading', { name: /欢迎.*E2E 用户/u }),
  ).toBeVisible();
  // 登录成功提示（通知集成）。
  const loginToast = page
    .locator('[data-sonner-toast]')
    .filter({ hasText: '欢迎回来，E2E 用户' });
  await expect(loginToast.locator('[data-title]')).toHaveText(
    '欢迎回来，E2E 用户',
  );
  await expect(loginToast).toHaveAttribute('data-type', 'default');
  await expect(loginToast.locator('[data-icon]')).toHaveCount(0);
  await expect(loginToast.locator('[data-description]')).toHaveCount(0);
  await expect(loginToast).toHaveAttribute('data-x-position', 'right');
  await expect(loginToast.locator('[data-close-button]')).toHaveCount(0);
  await loginToast.click();
  await expect(loginToast).toBeHidden();
}

async function navigateByGlobalSearch(page: Page, menuName: string) {
  await page.getByRole('button', { name: '全局搜索' }).click();
  await page.getByPlaceholder('搜索菜单名称').fill(menuName);
  await page
    .getByRole('dialog', { name: '全局搜索' })
    .getByText(menuName, { exact: true })
    .click();
}

test.beforeEach(async ({ page }) => {
  await mockApplicationApi(page);
});

test('游客访问工作区时保留目标地址并跳转登录', async ({ page }) => {
  await page.goto('/features/table?source=e2e');

  await expect(page).toHaveURL(/\/auth\/login/u);
  expect(new URL(page.url()).searchParams.get('redirect')).toBe(
    '/features/table?source=e2e',
  );
  await expect(page.getByRole('heading', { name: '欢迎回来' })).toBeVisible();
});

test('状态图标通过 Morphicons 在同一个 SVG 中过渡', async ({ page }) => {
  await page.goto('/auth/login');

  const toggle = page.getByRole('button', { name: '显示密码' });
  const icon = await toggle.locator('[data-morph-icon="true"]').elementHandle();
  expect(icon).not.toBeNull();
  if (!icon) return;

  const initialPath = await icon.$eval('path', (path) =>
    path.getAttribute('d'),
  );
  await toggle.click();

  await expect(page.getByRole('button', { name: '隐藏密码' })).toBeVisible();
  expect(await icon.evaluate((element) => element.isConnected)).toBe(true);
  await expect
    .poll(() => icon.$eval('path', (path) => path.getAttribute('d')))
    .not.toBe(initialPath);
});

test('登录后可通过全局搜索进入目标页面', async ({ page }) => {
  await login(page);

  await navigateByGlobalSearch(page, '表格');

  await expect(page).toHaveURL(/\/features\/table$/u);
  await expect(page.getByRole('heading', { name: '表格' })).toBeVisible();
});

test('标签页右键菜单作用于目标标签且不阻断拖拽手势', async ({ page }) => {
  await login(page);
  await navigateByGlobalSearch(page, '表单');
  await navigateByGlobalSearch(page, '表格');

  const formTab = page.getByRole('tab', { name: '表单' });
  const formTabWrapper = page.locator('[data-tab-key="/features/form"]');
  const tableTabWrapper = page.locator('[data-tab-key="/features/table"]');

  await formTab.click({ button: 'right' });
  const contextMenu = page.getByRole('menu');
  await expect(contextMenu).toBeVisible();
  await expect(
    contextMenu.getByRole('menuitem', { name: '重新加载' }),
  ).toHaveAttribute('data-disabled', '');
  await page.keyboard.press('Escape');
  await expect(contextMenu).toBeHidden();

  const formTabBox = await formTabWrapper.boundingBox();
  const tableTabBox = await tableTabWrapper.boundingBox();
  expect(formTabBox).not.toBeNull();
  expect(tableTabBox).not.toBeNull();
  if (!formTabBox || !tableTabBox) return;

  await page.mouse.move(
    tableTabBox.x + tableTabBox.width / 2,
    tableTabBox.y + tableTabBox.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    tableTabBox.x + tableTabBox.width / 2 - 12,
    tableTabBox.y + tableTabBox.height / 2,
    { steps: 4 },
  );
  await expect(page.locator('.tab-sortable-chosen')).toHaveCount(1);
  await page.mouse.move(
    formTabBox.x + 4,
    formTabBox.y + formTabBox.height / 2,
    { steps: 16 },
  );
  await page.waitForTimeout(220);
  await page.mouse.up();
  await expect(page.locator('.tab-sortable-chosen')).toHaveCount(0);

  await formTab.click({ button: 'right' });
  await contextMenu.getByRole('menuitem', { name: '关闭当前' }).click();
  await expect(formTabWrapper).toHaveCount(0);
  await expect(page).toHaveURL(/\/features\/table$/u);
});

test('移动端头部、标签栏和导航抽屉在不同尺寸下保持对齐', async ({ page }) => {
  const viewports = [
    { height: 568, width: 320 },
    { height: 844, width: 390 },
    { height: 932, width: 430 },
  ];

  await page.setViewportSize({ height: 568, width: 320 });
  await login(page);

  const preferencesButton = page.getByRole('button', {
    name: '打开偏好设置',
  });
  await expect(preferencesButton).toBeVisible();
  const preferencesButtonCenterRatio = await preferencesButton.evaluate(
    (element) => {
      const rect = element.getBoundingClientRect();
      return (rect.top + rect.height / 2) / innerHeight;
    },
  );
  expect(preferencesButtonCenterRatio).toBeCloseTo(0.42, 2);

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);

    const headerContent = page.locator('.qin-layout-header > div');
    const headerLogo = page
      .locator('.qin-layout-header')
      .getByRole('link')
      .first();
    const activeTab = page.getByRole('tab', { name: '工作台' });
    const userMenu = page.getByRole('button', {
      name: 'E2E 用户的用户菜单',
    });
    const headerMetrics = await headerContent.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        paddingLeft: Number.parseFloat(style.paddingLeft),
        paddingRight: Number.parseFloat(style.paddingRight),
      };
    });
    const [headerLogoLeft, activeTabLeft, userMenuRight] = await Promise.all([
      headerLogo.evaluate((element) => element.getBoundingClientRect().left),
      activeTab.evaluate((element) => element.getBoundingClientRect().left),
      userMenu.evaluate(
        (element) => innerWidth - element.getBoundingClientRect().right,
      ),
    ]);

    expect(headerMetrics).toEqual({ paddingLeft: 8, paddingRight: 8 });
    expect(headerLogoLeft).toBeCloseTo(activeTabLeft, 0);
    expect(userMenuRight).toBeCloseTo(8, 0);

    await page.getByRole('button', { name: '打开导航菜单' }).click();

    const drawer = page.getByRole('dialog', { name: '导航菜单' });
    await expect(drawer).toBeVisible();
    const drawerLogo = drawer.getByRole('link').first();
    const rootMenu = drawer.getByRole('button', {
      name: '仪表盘',
      exact: true,
    });
    const closeButton = drawer.getByRole('button', { name: '关闭' });
    await expect
      .poll(() =>
        drawerLogo.evaluate((element) => element.getBoundingClientRect().left),
      )
      .toBeCloseTo(headerLogoLeft, 0);
    const [drawerLogoLeft, rootMenuLeft, closeButtonSize] = await Promise.all([
      drawerLogo.evaluate((element) => element.getBoundingClientRect().left),
      rootMenu.evaluate((element) => element.getBoundingClientRect().left),
      closeButton.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return { height: rect.height, width: rect.width };
      }),
    ]);

    expect(drawerLogoLeft).toBeCloseTo(headerLogoLeft, 0);
    expect(rootMenuLeft).toBeCloseTo(headerLogoLeft, 0);
    expect(closeButtonSize).toEqual({ height: 32, width: 32 });
    await closeButton.click();
    // Sheet 带有退场动画；等待旧 Portal 卸载，避免下一种尺寸命中退场节点。
    await expect(drawer).toBeHidden();
  }
});

test('移动端搜索在软键盘视口中保持靠上且完整可见', async ({ page }) => {
  await page.setViewportSize({ height: 844, width: 390 });
  await login(page);

  await page.getByRole('button', { name: '全局搜索' }).click();
  const searchDialog = page.getByRole('dialog', { name: '全局搜索' });
  const searchInput = page.getByPlaceholder('搜索菜单名称');
  await expect(searchDialog).toBeVisible();
  await expect(searchInput).toBeFocused();
  await expect(searchDialog.locator('[data-slot="dialog-close"]')).toHaveCount(
    0,
  );

  const inputWrapper = searchDialog.locator(
    '[data-slot="command-input-wrapper"]',
  );
  await expect
    .poll(() =>
      inputWrapper.evaluate(
        (element) => element.getBoundingClientRect().height,
      ),
    )
    .toBeCloseTo(52, 0);
  const { firstItemMetrics, inputMetrics } = await searchDialog.evaluate(
    (element) => {
      const inputWrapper = element.querySelector(
        '[data-slot="command-input-wrapper"]',
      );
      const firstItem = element.querySelector('[data-slot="command-item"]');
      if (!(inputWrapper instanceof HTMLElement)) {
        throw new TypeError('未找到搜索输入框容器');
      }
      if (!(firstItem instanceof HTMLElement)) {
        throw new TypeError('未找到首个搜索结果');
      }

      const inputIcon = inputWrapper
        .querySelector('svg')
        ?.getBoundingClientRect();
      const input = inputWrapper.querySelector('input');
      const inputStyle = input ? getComputedStyle(input) : undefined;
      const iconContainer = inputWrapper.querySelector('span');
      const itemIcon = firstItem.querySelector('svg')?.getBoundingClientRect();
      const label = firstItem.querySelector('.font-medium');
      const labelStyle = label ? getComputedStyle(label) : undefined;

      return {
        firstItemMetrics: {
          fontSize: labelStyle?.fontSize,
          fontWeight: labelStyle?.fontWeight,
          height: firstItem.getBoundingClientRect().height,
          iconSize: itemIcon
            ? { height: itemIcon.height, width: itemIcon.width }
            : undefined,
        },
        inputMetrics: {
          iconBackground: iconContainer
            ? getComputedStyle(iconContainer).backgroundColor
            : undefined,
          fontSize: inputStyle?.fontSize,
          fontWeight: inputStyle?.fontWeight,
          height: inputWrapper.getBoundingClientRect().height,
          iconSize: inputIcon
            ? { height: inputIcon.height, width: inputIcon.width }
            : undefined,
        },
      };
    },
  );
  expect(inputMetrics.fontSize).toBe(firstItemMetrics.fontSize);
  expect(inputMetrics.fontWeight).toBe(firstItemMetrics.fontWeight);
  expect(inputMetrics.iconBackground).toBe('rgba(0, 0, 0, 0)');
  expect(inputMetrics.height).toBeCloseTo(firstItemMetrics.height, 1);
  expect(inputMetrics.iconSize?.height).toBeCloseTo(
    firstItemMetrics.iconSize?.height ?? 0,
    1,
  );
  expect(inputMetrics.iconSize?.width).toBeCloseTo(
    firstItemMetrics.iconSize?.width ?? 0,
    1,
  );

  const initialTop = await searchDialog.evaluate(
    (element) => element.getBoundingClientRect().top,
  );
  expect(initialTop).toBeLessThanOrEqual(90);

  // 缩短动态视口近似软键盘占用空间，确认弹窗随 dvh 上移并保持在可视区内。
  await page.setViewportSize({ height: 500, width: 390 });
  await expect(searchDialog).toHaveCSS('top', '40px');
  const keyboardViewportRect = await searchDialog.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return { bottom: rect.bottom, top: rect.top };
  });
  expect(keyboardViewportRect.top).toBeLessThanOrEqual(55);
  expect(keyboardViewportRect.bottom).toBeLessThanOrEqual(500);
});

test('复制偏好后使用全局 Sonner 在顶部居中提示 JSON 配置文件位置', async ({
  context,
  page,
}) => {
  // 从配置里取 origin：端口允许用 PLAYWRIGHT_PORT 覆盖，写死 5455 会让换端口时
  // 剪贴板权限授予到错误 origin，测试随即报 Read permission denied。
  const baseUrl = test.info().project.use.baseURL ?? 'http://127.0.0.1:5455';
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], {
    origin: new URL(baseUrl).origin,
  });
  await login(page);

  await page.getByRole('button', { name: '打开偏好设置' }).click();
  const preferencesDialog = page.getByRole('dialog', { name: '偏好设置' });
  const headerButtonRects = await Promise.all(
    ['恢复默认设置', '取消固定导航', '关闭'].map((name) =>
      preferencesDialog.getByRole('button', { name }).evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return { height: rect.height, top: rect.top, width: rect.width };
      }),
    ),
  );
  expect(headerButtonRects).toEqual([
    headerButtonRects[0],
    headerButtonRects[0],
    headerButtonRects[0],
  ]);

  const preferencesScrollArea = preferencesDialog.locator(
    '[data-slot="preferences-scroll-area"]',
  );
  const preferencesTabsHeader = preferencesDialog.locator(
    '[data-slot="preferences-tabs-header"]',
  );
  await preferencesDialog.getByRole('tab', { name: '布局' }).click();
  await preferencesScrollArea.evaluate((element) => {
    element.scrollTop = 320;
  });
  const pinnedPositions = await Promise.all([
    preferencesScrollArea.evaluate(
      (element) => element.getBoundingClientRect().top,
    ),
    preferencesTabsHeader.evaluate(
      (element) => element.getBoundingClientRect().top,
    ),
  ]);
  expect(pinnedPositions[1]).toBeCloseTo(pinnedPositions[0], 0);

  await preferencesDialog.getByRole('button', { name: '取消固定导航' }).click();
  await expect(
    preferencesDialog.getByRole('button', { name: '固定导航' }),
  ).toBeVisible();
  await preferencesScrollArea.evaluate((element) => {
    element.scrollTop = 0;
  });
  await preferencesScrollArea.evaluate((element) => {
    element.scrollTop = 320;
  });
  const unpinnedPositions = await Promise.all([
    preferencesScrollArea.evaluate(
      (element) => element.getBoundingClientRect().top,
    ),
    preferencesTabsHeader.evaluate(
      (element) => element.getBoundingClientRect().top,
    ),
  ]);
  expect(unpinnedPositions[1]).toBeLessThan(unpinnedPositions[0]);

  await preferencesScrollArea.evaluate((element) => {
    element.scrollTop = 0;
  });
  await preferencesDialog.getByRole('tab', { name: '外观' }).click();
  await page.getByRole('button', { name: '深色', exact: true }).click();
  await page.getByRole('button', { name: '复制 JSON 配置' }).click();

  const toaster = page.locator('[data-sonner-toaster]');
  await expect(toaster).toHaveCount(1);
  await expect(toaster).toHaveAttribute('data-y-position', 'top');
  await expect(toaster).toHaveAttribute('data-x-position', 'center');
  await expect(toaster).toHaveCSS('z-index', '2147483647');
  const overlayZIndex = Number(
    await page
      .locator('[data-slot="sheet-overlay"]')
      .evaluate((element) => getComputedStyle(element).zIndex),
  );
  const toasterZIndex = Number(
    await toaster.evaluate((element) => getComputedStyle(element).zIndex),
  );
  expect(toasterZIndex).toBeGreaterThan(overlayZIndex);
  const copyMessage =
    'JSON 已复制，请用复制内容完整覆盖 src/preferences.json。';
  const copyToast = page
    .locator('[data-sonner-toast]')
    .filter({ hasText: copyMessage });
  await expect(copyToast.locator('[data-title]')).toHaveText(copyMessage);
  await expect(copyToast).toHaveAttribute('data-type', 'default');
  await expect(copyToast.locator('[data-icon]')).toHaveCount(0);
  await expect(copyToast.locator('[data-description]')).toHaveCount(0);
  await expect(copyToast.locator('[data-close-button]')).toHaveCount(0);
  await expect(preferencesDialog).toBeVisible();

  const copiedPreferences = JSON.parse(
    await page.evaluate(() => navigator.clipboard.readText()),
  ) as { theme?: { mode?: string } };
  expect(copiedPreferences.theme?.mode).toBe('dark');

  await copyToast.hover();
  await page.mouse.down();
  await expect(preferencesDialog).toBeVisible();
  await page.waitForTimeout(550);
  await page.mouse.up();
  await expect(copyToast).toBeVisible();
  await expect(preferencesDialog).toBeVisible();

  const copyTitle = copyToast.locator('[data-title]');
  await expect(copyToast).toHaveCSS('touch-action', 'auto');
  await expect(copyTitle).toHaveCSS('user-select', 'text');
  await expect
    .poll(() => page.evaluate(() => globalThis.getSelection()?.toString()))
    .toBe(copyMessage);
  await page.keyboard.press('ControlOrMeta+C');
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(copyMessage);
  await page.evaluate(() => globalThis.getSelection()?.removeAllRanges());
  await copyToast.click();
  await expect(copyToast).toBeHidden({ timeout: 1000 });
  await expect(preferencesDialog).toBeVisible();
});

test('偏好设置通用页的下拉框与相邻控件保持同宽', async ({ page }) => {
  await login(page);

  await page.getByRole('button', { name: '打开偏好设置' }).click();
  const preferencesDialog = page.getByRole('dialog', { name: '偏好设置' });
  await preferencesDialog.getByRole('tab', { name: '通用' }).click();

  const comboboxes = preferencesDialog.getByRole('combobox');
  await expect(comboboxes).toHaveCount(3);
  const widths = await comboboxes.evaluateAll((elements) =>
    elements.map((element) => element.getBoundingClientRect().width),
  );
  expect(new Set(widths).size).toBe(1);
  expect(widths[0]).toBeGreaterThan(0);
});

test('偏好设置首次切换分类时内容区不塌缩', async ({ page }) => {
  await login(page);

  await page.getByRole('button', { name: '打开偏好设置' }).click();
  const preferencesDialog = page.getByRole('dialog', { name: '偏好设置' });
  await expect(preferencesDialog).toBeVisible();
  await expect(
    preferencesDialog.getByRole('tab', { name: '外观' }),
  ).toHaveAttribute('data-state', 'active');

  // 外观页签已渲染，先记录内容区高度作为基准。
  const initialHeight = await preferencesDialog
    .locator('[data-slot="preferences-scroll-area"]')
    .evaluate((element) => element.scrollHeight);
  expect(initialHeight).toBeGreaterThan(400);

  await page.evaluate(() => {
    const samples: number[] = [];
    (globalThis as unknown as { __tabHeights: number[] }).__tabHeights =
      samples;
    const area = document.querySelector(
      '[data-slot="preferences-scroll-area"]',
    );
    const record = () => {
      if (area) samples.push(area.scrollHeight);
      if (samples.length < 90) requestAnimationFrame(record);
    };
    requestAnimationFrame(record);
  });

  await preferencesDialog.getByRole('tab', { name: '布局' }).click();
  await page.waitForTimeout(1000);

  const heights = await page.evaluate(
    () => (globalThis as unknown as { __tabHeights: number[] }).__tabHeights,
  );
  // 布局分类是异步组件：曾经在 chunk 到达前先渲染 280px 占位，
  // 内容区高度会先塌到不足基准的 40% 再展开，肉眼可见「抖一下」。
  const collapsedThreshold = initialHeight * 0.6;
  const collapsed = heights.filter((height) => height < collapsedThreshold);
  expect(heights.length).toBeGreaterThan(5);
  expect(
    collapsed,
    `内容区塌缩帧：${collapsed.join(',')}（阈值 ${collapsedThreshold}）`,
  ).toHaveLength(0);
});
