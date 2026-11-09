import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

/**
 * 系统管理页面的视觉基线截图。
 *
 * 该用例完全使用 mock 数据，不依赖后端与验证码，便于在本地反复对比样式改动。
 * 截图输出到 Playwright 的 outputDir（仅本地查看，不入库）。
 */
const business = (data: unknown): string =>
  JSON.stringify({ code: 0, data, message: 'ok' });

const ALL_CODES = [
  'sys:user:list',
  'sys:user:view',
  'sys:user:edit',
  'sys:user:delete',
  'sys:user:status',
  'sys:user:reset-password',
  'sys:user:option',
  'sys:menu:list',
  'sys:menu:view',
  'sys:menu:edit',
  'sys:menu:delete',
  'sys:menu:status',
  'sys:menu:option',
  'sys:menu-visibility:view',
  'sys:menu-visibility:edit',
  'sys:role:list',
  'sys:role:edit',
  'sys:role:delete',
  'sys:role:status',
  'sys:permission:list',
  'sys:permission-group:list',
  'sys:permission-group:edit',
  'sys:permission-group:delete',
  'sys:permission-group-binding:edit',
  'sys:subject-permission:view',
  'sys:subject-permission:edit',
  'sys:file:list',
  'sys:file:view',
  'sys:file:upload',
  'sys:file:delete',
  'sys:file:cleanup',
  'sys:message-log:email:list',
  'sys:message-log:email:view',
  'sys:message-log:email:delete',
  'sys:message-log:sms:list',
  'sys:message-log:sms:view',
  'sys:message-log:sms:delete',
];

const MENU_ROWS = [
  {
    id: 1,
    pid: 0,
    level: 1,
    tree: '',
    type: 2,
    title: '系统管理',
    routeName: 'System',
    routePath: '/system',
    component: 'BasicLayout',
    icon: 'lucide:settings-2',
    sort: 100,
    permission: '',
    status: 1,
    key: 1,
    label: '系统管理',
    children: [
      {
        id: 2,
        pid: 1,
        level: 2,
        tree: 'tr_1 ',
        type: 1,
        title: '用户管理',
        routeName: 'SystemUser',
        routePath: '/system/user',
        component: 'system/user/index',
        icon: 'lucide:users',
        sort: 1,
        permission: 'sys:user:list',
        status: 1,
        key: 2,
        label: '用户管理',
      },
      {
        id: 4,
        pid: 1,
        level: 2,
        tree: 'tr_1 ',
        type: 1,
        title: '菜单管理',
        routeName: 'SystemMenu',
        routePath: '/system/menu',
        component: 'system/menu/index',
        icon: 'lucide:list-tree',
        sort: 3,
        permission: 'sys:menu:list',
        status: 1,
        key: 4,
        label: '菜单管理',
      },
      {
        id: 7,
        pid: 1,
        level: 2,
        tree: 'tr_1 ',
        type: 1,
        title: '岗位管理',
        routeName: 'SystemPost',
        routePath: '/system/post',
        component: 'system/organization/position/index',
        icon: 'lucide:briefcase',
        sort: 7,
        permission: 'sys:post:list',
        status: 2,
        key: 7,
        label: '岗位管理',
      },
    ],
  },
];

const ROLE_ROWS = [
  {
    id: 15,
    pid: 0,
    level: 1,
    tree: '',
    name: '超级管理员',
    code: 'super-admin',
    sort: 1,
    status: 1,
    dataScope: 1,
    remark: '基线角色',
    label: '超级管理员',
    value: 15,
  },
  {
    id: 16,
    pid: 0,
    level: 1,
    tree: '',
    name: '普通运营',
    code: 'operator',
    sort: 2,
    status: 1,
    dataScope: 5,
    remark: '基线角色',
    label: '普通运营',
    value: 16,
  },
];

const GROUP_ROWS = [
  {
    id: 41,
    groupCode: 'super-administrator',
    groupName: '超级管理员 / Super Administrator',
    parentId: 0,
    priority: 2000,
    description: '持有通配权限，授权快照构建时展开为当时的全部启用权限',
    status: 1,
    directPermissions: ['**'],
    effectivePermissions: ['**'],
    children: [],
  },
  {
    id: 40,
    groupCode: 'content-editor',
    groupName: '内容运营',
    parentId: 0,
    priority: 100,
    description: '仅授予内容相关的读写权限',
    status: 1,
    directPermissions: ['sys:menu:list', 'sys:role:list'],
    effectivePermissions: ['sys:menu:list', 'sys:role:list'],
    children: [],
  },
];

const POOL_ROWS = ALL_CODES.map((permission, index) => ({
  id: index + 1,
  permission,
  description:
    index % 2 === 0
      ? '管理端只读查询 / Read-only query'
      : '管理端写入 / Mutating',
  status: index === ALL_CODES.length - 1 ? 2 : 1,
}));

const POST_ROWS = [
  {
    id: 4,
    code: 'CEO',
    name: '董事长',
    remark: '公司最高负责人',
    sort: 1,
    status: 1,
  },
  { id: 1, code: 'CTO', name: '技术总监', remark: '', sort: 2, status: 1 },
  {
    id: 5,
    code: 'OPS',
    name: '运维工程师',
    remark: '生产环境值守',
    sort: 5,
    status: 2,
  },
];

const USER_ROWS = [
  {
    id: 62,
    userName: 'super',
    nickName: '超级管理员',
    gender: 1,
    email: 'super@example.com',
    mobile: '13800000000',
    status: 1,
    address: '总部',
    roleIds: [15],
    roleNames: ['超级管理员'],
    deptIds: [1],
    deptNames: ['Qin Admin 集团'],
    createdAt: 1789615399,
  },
  {
    id: 63,
    userName: 'operator',
    nickName: '普通运营',
    gender: 2,
    email: '',
    mobile: '',
    status: 2,
    address: '',
    roleIds: [16],
    roleNames: ['普通运营'],
    deptIds: [2, 3],
    deptNames: ['研发中心', '市场部'],
    createdAt: 1789619290,
  },
  {
    id: 64,
    userName: 'auditor',
    nickName: 'auditor',
    gender: 0,
    email: '',
    mobile: '',
    status: 1,
    address: '',
    roleIds: [],
    roleNames: [],
    deptIds: [],
    deptNames: [],
    createdAt: 1789619290,
  },
];

const DEPT_ROWS = [
  {
    id: 1,
    pid: 0,
    name: 'Qin Admin 集团',
    code: 'HQ',
    type: 'company',
    sort: 1,
    status: 1,
    leader: '超级管理员',
  },
  {
    id: 2,
    pid: 1,
    name: '研发中心',
    code: 'RD',
    type: 'company',
    sort: 1,
    status: 1,
    leader: '张三',
  },
  {
    id: 3,
    pid: 1,
    name: '市场部',
    code: 'MKT',
    type: 'merchant',
    sort: 2,
    status: 2,
    leader: '',
  },
];

async function mockApi(page: Page): Promise<void> {
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const { pathname, searchParams } = new URL(route.request().url());
      const responses: Record<string, unknown> = {
        '/api/admin/menu/list': {
          list: MENU_ROWS,
          page: 1,
          pageSize: 10,
          pageCount: 1,
          totalCount: 1,
        },
        '/api/admin/menu/option': {
          list: [
            {
              value: 1,
              label: '系统管理',
              disabled: false,
              children: [{ value: 2, label: '用户管理', disabled: false }],
            },
          ],
        },
        '/api/admin/menu/visibility': {
          subjectType: 'user',
          subjectId: 62,
          menuIds: [0],
        },
        '/api/admin/permission-groups': { list: GROUP_ROWS },
        '/api/admin/files': {
          list: [
            {
              appId: 'admin',
              createdAt: '2026-09-17 15:00:00',
              drive: 'local',
              extension: 'png',
              id: 21,
              kind: 'image',
              mimeType: 'image/png',
              name: 'logo.png',
              ownerId: 62,
              size: 2048,
              sizeText: '2.00KB',
              status: 1,
              url: 'http://127.0.0.1:8000/attachment/2026-09-17/logo.png',
            },
            {
              appId: 'admin',
              createdAt: '2026-09-17 15:05:00',
              drive: 'local',
              extension: 'txt',
              id: 22,
              kind: 'doc',
              mimeType: 'text/plain',
              name: 'notes.txt',
              ownerId: 62,
              size: 42,
              sizeText: '42.00B',
              status: 1,
              url: 'http://127.0.0.1:8000/attachment/2026-09-17/notes.txt',
            },
          ],
          page: 1,
          pageSize: 10,
          pageCount: 1,
          totalCount: 2,
        },
        '/api/admin/message-logs/emails': {
          list: [
            {
              attempts: 1,
              createdAt: '2023-02-04 16:49:39',
              event: 'bind',
              id: 4,
              ip: '39.165.245.100',
              recipient: '1***@qq.com',
              status: 2,
              updatedAt: '2023-02-04 16:56:24',
            },
          ],
          page: 1,
          pageSize: 10,
          pageCount: 1,
          totalCount: 1,
        },
        '/api/admin/subject-permissions': {
          permissions: [],
          subjectId: 62,
          subjectType: 'user',
        },
        '/api/admin/permissions': { list: POOL_ROWS },
        '/api/admin/user/list': {
          list: USER_ROWS,
          page: 1,
          pageSize: 10,
          pageCount: 1,
          totalCount: USER_ROWS.length,
        },
        '/api/admin/post/list': {
          list: POST_ROWS,
          page: 1,
          pageSize: 10,
          pageCount: 1,
          totalCount: POST_ROWS.length,
        },
        '/api/admin/post/max-sort': { sort: 5 },
        '/api/admin/dept/list': { ids: [2], list: DEPT_ROWS },
        '/api/admin/dept/max-sort': { sort: 3 },
        '/api/admin/dept/tree-option': [
          {
            id: 1,
            pid: 0,
            name: 'Qin Admin 集团',
            disabled: false,
            children: [{ id: 2, pid: 1, name: '研发中心', disabled: false }],
          },
        ],
        '/api/admin/role/list': {
          list: ROLE_ROWS,
          page: 1,
          pageSize: 10,
          pageCount: 1,
          totalCount: 2,
        },
        '/api/admin/role/option': { list: ROLE_ROWS },
        '/api/auth/captcha': { enabled: false },
        '/api/auth/codes': ALL_CODES,
        '/api/auth/login': { accessToken: 'visual-token' },
        '/api/menu/all': [],
        '/api/user/info': {
          id: '1',
          name: '超级管理员',
          roles: ['super-admin'],
        },
      };
      if (searchParams.get('subjectType') && pathname.includes('bindings')) {
        await route.fulfill({
          body: business({ bindings: [], subjectId: 1, subjectType: 'user' }),
          contentType: 'application/json',
          status: 200,
        });
        return;
      }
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
  await page.locator('#login-account').fill('visual');
  await page.locator('#login-password').fill('visual-password');
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/dashboard\/overview/u, { timeout: 20_000 });
}

const pages = [
  { name: 'file-center', path: '/file-center' },
  { name: 'message-log', path: '/message-logs' },
  { name: 'user', path: '/system/user' },
  { name: 'menu', path: '/system/menu' },
  { name: 'role', path: '/system/role' },
  { name: 'permission-group', path: '/system/permission-group' },
  { name: 'permission', path: '/system/permission' },
  { name: 'post', path: '/system/organization/position' },
  { name: 'department', path: '/system/organization/department' },
];

test.describe('系统管理页面视觉基线', () => {
  // 截图是本地样式对比工具并会产生文件副作用，因此默认关闭。
  test.skip(
    process.env.QIN_ADMIN_E2E_VISUAL !== '1',
    '需要视觉基线：设置 QIN_ADMIN_E2E_VISUAL=1 后运行',
  );

  for (const target of pages) {
    test(`截图 ${target.name}`, async ({ page }) => {
      await mockApi(page);
      await login(page);
      await page.goto(target.path);
      // 等待表格出现，避免截到空骨架。
      await expect(page.getByRole('table').first()).toBeVisible({
        timeout: 15_000,
      });
      await page.waitForTimeout(400);
      await page.screenshot({
        fullPage: true,
        path: `visual/${target.name}.png`,
      });
    });
  }

  // 新增用户弹窗包含角色/部门多选与创建态专属字段，单独留一份基线。
  test('截图 user-create-dialog', async ({ page }) => {
    await mockApi(page);
    await login(page);
    await page.goto('/system/user');
    await expect(page.getByRole('table').first()).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole('button', { name: '新增用户' }).click();
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(400);
    await page.screenshot({
      fullPage: true,
      path: 'visual/user-create-dialog.png',
    });
  });

  // 主体直接权限面板在页面下方，页面容器自身可滚动，因此单独滚动后再截。
  test('截图 permission-group-direct', async ({ page }) => {
    await mockApi(page);
    await login(page);
    await page.goto('/system/permission-group');
    const panel = page.locator('section').filter({ hasText: '主体直接权限' });
    await expect(panel).toBeVisible({ timeout: 15_000 });
    await panel.getByRole('button', { name: '添加权限' }).click();
    await panel.scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    await page.screenshot({
      fullPage: true,
      path: 'visual/permission-group-direct.png',
    });
  });

  // 登录页是访客第一眼界面，单独保留一份基线便于对比美化改动。
  test('截图 login', async ({ page }) => {
    await mockApi(page);
    await page.goto('/auth/login');
    await expect(page.locator('#login-account')).toBeVisible({
      timeout: 15_000,
    });
    await page.waitForTimeout(400);
    await page.screenshot({ fullPage: true, path: 'visual/login.png' });
  });
});
