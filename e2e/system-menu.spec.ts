import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

/**
 * 真实后端端到端验证。
 *
 * 这些用例不 mock 任何接口，依赖：
 * - 后端 HTTP 服务在 127.0.0.1:8000（Vite 代理 /api → 后端根路径）；
 * - 开发库中存在 super 账号；
 * - V0042 菜单基线与 V0043 角色基线已应用。
 *
 * 关于登录验证码：图片验证码无法在自动化中求解，因此完整登录链路用例在后端开启验证码时
 * 会显式跳过，而不是误报失败；验证码自身的界面与拒绝行为由单独用例覆盖。
 *
 * 默认套件是自洽的（冒烟用例自行 mock 接口），因此这里用环境变量显式开启，
 * 避免在没有后端的 CI 环境里变成必然失败。
 */
const realBackendEnabled = process.env.QIN_ADMIN_E2E_REAL_BACKEND === '1';

/** 读取后端登录验证码开关，用于决定完整登录链路用例是否可运行。 */
async function captchaEnabled(page: Page): Promise<boolean> {
  try {
    const response = await page.request.get('/api/auth/captcha');
    if (!response.ok()) return false;
    const payload = (await response.json()) as {
      data?: { enabled?: boolean };
    };
    return payload?.data?.enabled === true;
  } catch {
    return false;
  }
}

async function loginAsSuper(page: Page): Promise<void> {
  await page.goto('/auth/login');
  await page.locator('#login-account').fill('super');
  await page.locator('#login-password').fill('super');
  await page.locator('button[type="submit"]').click();
  // 登录成功后进入默认首页，说明 /auth/login、/user/info、/auth/codes 全部可用。
  await expect(page).toHaveURL(/\/dashboard\/overview/u, { timeout: 20_000 });
}

test.describe('超级管理员真实后端链路', () => {
  test.skip(
    !realBackendEnabled,
    '需要真实后端：设置 QIN_ADMIN_E2E_REAL_BACKEND=1 后运行',
  );

  test.beforeEach(async ({ page }) => {
    if (await captchaEnabled(page)) {
      test.skip(
        true,
        '后端已开启登录验证码，完整登录链路无法自动求解图片；验证码行为见「登录验证码」用例',
      );
    }
  });

  test('登录后能看到后端下发的系统菜单并打开菜单管理页', async ({ page }) => {
    await loginAsSuper(page);

    // 系统管理这一层只可能来自后端 /menu/all（本地示例树在 mixed 模式下会被后端同名节点覆盖）。
    const systemMenu = page.getByText('系统管理', { exact: true }).first();
    await expect(systemMenu).toBeVisible({ timeout: 20_000 });

    // 展开目录并进入菜单管理，验证后端菜单的子节点也能渲染。
    await systemMenu.click();
    const menuEntry = page.getByText('菜单管理', { exact: true }).first();
    await expect(menuEntry).toBeVisible({ timeout: 10_000 });
    await menuEntry.click();

    await expect(page).toHaveURL(/\/system\/menu/u, { timeout: 10_000 });

    // 页面表格里的数据来自真实 GET /admin/menu/list，能出现基线菜单即证明数据打通。
    await expect(
      page.getByRole('cell', { name: '菜单管理' }).first(),
    ).toBeVisible({ timeout: 20_000 });
    await expect(
      page.getByRole('cell', { name: 'SystemMenu' }).first(),
    ).toBeVisible({ timeout: 10_000 });

    // super 拥有全部权限码，新增入口必须可见，证明权限码 → 按钮可见性链路生效。
    await expect(
      page.getByRole('button', { name: '新增菜单' }).first(),
    ).toBeVisible({ timeout: 10_000 });
  });

  test('访问后端目录路由时会跳到其子页面', async ({ page }) => {
    await loginAsSuper(page);

    // 后端目录载荷不含 redirect，合并时必须保留前端的默认跳转，
    // 否则直接访问 /system 会停在没有内容的目录路由上。
    await page.goto('/system');
    await expect(page).toHaveURL(/\/system\/.+/u, { timeout: 15_000 });
    await expect(page.getByRole('table').first()).toBeVisible({
      timeout: 20_000,
    });
  });

  test('角色页面读取真实基线角色', async ({ page }) => {
    await loginAsSuper(page);
    await page.goto('/system/role');

    // 角色基线来自 V0043，能出现即证明列表接口与页面映射打通。
    await expect(
      page.getByRole('cell', { name: 'super-admin' }).first(),
    ).toBeVisible({ timeout: 20_000 });
    await expect(
      page.getByRole('cell', { name: '超级管理员' }).first(),
    ).toBeVisible({ timeout: 10_000 });
    // 数据范围按常量渲染：全部数据 = 1。
    await expect(
      page.getByRole('cell', { name: '全部数据' }).first(),
    ).toBeVisible({ timeout: 10_000 });
  });

  test('用户页面读取真实 super 账号', async ({ page }) => {
    await loginAsSuper(page);
    await page.goto('/system/user');

    // super 账号由引导流程创建，能出现即证明 /admin/user/list 与页面映射打通。
    await expect(
      page.getByRole('cell', { name: 'super', exact: true }).first(),
    ).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/共 \d+ 个用户/u)).toBeVisible({
      timeout: 10_000,
    });
    // super 拥有全部权限码，新增入口必须可见。
    await expect(
      page.getByRole('button', { name: '新增用户' }).first(),
    ).toBeVisible({ timeout: 10_000 });
  });

  test('菜单页可以读取主体的菜单可见性授权', async ({ page }) => {
    await loginAsSuper(page);
    await page.goto('/system/menu');

    const panel = page.locator('section').filter({ hasText: '菜单可见性' });
    await expect(panel).toBeVisible({ timeout: 20_000 });

    // 引导流程给 super 用户写入了通配授权（menu_id = 0），接口只返回该值本身。
    await panel.getByRole('combobox').click();
    await page.getByRole('option', { name: '用户', exact: true }).click();
    await panel.getByLabel('主体 ID').fill('62');
    await panel.getByRole('button', { name: '读取授权' }).click();

    await expect(panel.getByText('当前为通配授权：全部菜单')).toBeVisible({
      timeout: 10_000,
    });
    // 授权候选项来自真实 /admin/menu/list，基线 8 个菜单都必须出现。
    await expect(panel.getByText('菜单管理', { exact: true })).toBeVisible({
      timeout: 10_000,
    });
    await expect(panel.getByText('岗位管理', { exact: true })).toBeVisible({
      timeout: 10_000,
    });
  });

  test('权限组页面读取超级管理员通配组', async ({ page }) => {
    await loginAsSuper(page);
    await page.goto('/system/permission-group');

    // 通配权限刻意不在权限池内，页面必须把它作为“池外权限码”保留展示。
    await expect(
      page.getByRole('cell', { name: 'super-administrator' }).first(),
    ).toBeVisible({ timeout: 20_000 });
    // 组名同时出现在表格与主体绑定面板，因此定位必须限定在表格内，避免严格模式歧义。
    await expect(
      page
        .getByRole('table')
        .getByText('超级管理员 / Super Administrator')
        .first(),
    ).toBeVisible({ timeout: 10_000 });
  });

  test('权限池页面读取真实权限码', async ({ page }) => {
    await loginAsSuper(page);
    await page.goto('/system/permission');

    await expect(
      page.getByRole('cell', { name: 'sys:menu:list' }).first(),
    ).toBeVisible({ timeout: 20_000 });
    // 汇总行来自真实 /admin/permissions，用于确认整池没有为空。
    await expect(page.getByText(/共 \d+ 个权限码/u)).toBeVisible({
      timeout: 10_000,
    });
  });

  test('锁屏需要先设置独立密码，再凭该密码解锁', async ({ page }) => {
    await loginAsSuper(page);

    // Alt+L 是默认的锁屏快捷键（event.altKey + code KeyL）。
    await page.keyboard.press('Alt+KeyL');
    await expect(page.getByText('设置锁屏密码')).toBeVisible({
      timeout: 10_000,
    });

    // 过短的锁屏密码必须被拒绝，且不能进入解锁流程。
    await page.getByPlaceholder('设置锁屏密码').fill('1');
    await page.getByRole('button', { name: '设置并锁定' }).click();
    await expect(page.getByText(/锁屏密码至少/u)).toBeVisible();

    // 只输入一遍合法密码即可保存摘要并切到解锁流程。
    await page.getByPlaceholder('设置锁屏密码').fill('lock-1234');
    await page.getByRole('button', { name: '设置并锁定' }).click();
    await expect(page.getByText('锁屏密码已设置，请输入密码解锁')).toBeVisible({
      timeout: 10_000,
    });

    // 错误锁屏密码不会解锁。
    await page.getByPlaceholder('请输入锁屏密码').fill('lock-0000');
    await page.getByRole('button', { name: '解锁' }).click();
    await expect(page.getByText('锁屏密码错误，请重新输入')).toBeVisible({
      timeout: 10_000,
    });

    // 正确锁屏密码解锁，回到工作区。
    await page.getByPlaceholder('请输入锁屏密码').fill('lock-1234');
    await page.getByRole('button', { name: '解锁' }).click();
    await expect(page.getByText('设置锁屏密码')).toBeHidden({
      timeout: 10_000,
    });
    await expect(page).toHaveURL(/\/dashboard\/overview/u);
  });

  test('锁屏后可以直接返回登录并离开受保护页面', async ({ page }) => {
    await loginAsSuper(page);

    await page.keyboard.press('Alt+KeyL');
    await expect(page.getByText('设置锁屏密码')).toBeVisible({
      timeout: 10_000,
    });
    await page.getByPlaceholder('设置锁屏密码').fill('lock-1234');
    await page.getByRole('button', { name: '设置并锁定' }).click();
    await expect(page.getByPlaceholder('请输入锁屏密码')).toBeVisible({
      timeout: 10_000,
    });

    // 「返回登录」走完整退出流程：调用注销接口后跳转登录页。
    await page.getByRole('button', { name: '返回登录' }).click();
    await expect(page).toHaveURL(/\/auth\/login/u, { timeout: 20_000 });

    // 返回登录页后不再持有可用会话，受保护页面不可直接进入。
    await page.goto('/system/menu');
    await expect(page).toHaveURL(/\/auth\/login/u, { timeout: 20_000 });
  });
});

test.describe('登录验证码', () => {
  test.skip(
    !realBackendEnabled,
    '需要真实后端：设置 QIN_ADMIN_E2E_REAL_BACKEND=1 后运行',
  );

  test('验证码开启时登录页显示挑战并拒绝错误答案', async ({ page }) => {
    await page.goto('/auth/login');

    // 先用接口判断开关：isVisible() 不等待，直接判断会与 onMounted 取图产生竞态。
    if (!(await captchaEnabled(page))) {
      test.skip(true, '当前后端未开启登录验证码');
    }

    // 挑战图形来自 GET /auth/captcha，必须是可渲染的 data URI 图片。
    await expect(page.locator('#login-captcha')).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.locator('img[src^="data:image"]').first()).toBeVisible({
      timeout: 15_000,
    });

    await page.locator('#login-account').fill('super');
    await page.locator('#login-password').fill('super');
    await page.locator('#login-captcha').fill('zzzz');
    await page.locator('button[type="submit"]').click();

    // 后端返回 code=51「验证码错误」，前端把后端消息渲染在登录错误提示里。
    await expect(page.locator('p[role="alert"]').first()).toContainText(
      '验证码错误',
      { timeout: 15_000 },
    );
    // 错误验证码不会建立会话，仍停留在登录页。
    await expect(page).toHaveURL(/\/auth\/login/u);
  });
});
