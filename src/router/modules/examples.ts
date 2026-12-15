import type { RouteRecordRaw } from 'vue-router';

/** 仅在框架开发阶段启用，用于覆盖多级菜单和布局交互。 */
export const dashboardExampleChildren: RouteRecordRaw[] = [
  {
    path: 'analysis',
    name: 'DashboardAnalysis',
    component: () => import('@/views/dashboard/analysis/index.vue'),
    meta: {
      title: 'route.dashboardAnalysis',
      icon: 'lucide:chart-no-axes-combined',
      badge: 'New',
      order: 2,
    },
  },
  {
    path: 'monitor',
    name: 'DashboardMonitor',
    component: () => import('@/views/dashboard/monitor/index.vue'),
    meta: {
      title: 'route.dashboardMonitor',
      icon: 'lucide:monitor-dot',
      order: 3,
    },
  },
];

/**
 * 布局开发用菜单夹具。
 *
 * 这些路由不会进入生产构建，避免模板使用者误把占位页面当成业务模块。
 */
export const exampleRoutes: RouteRecordRaw[] = [
  {
    path: '/system',
    name: 'System',
    redirect: '/system/user',
    meta: {
      title: 'route.system',
      icon: 'lucide:settings',
      order: 2,
      // 角色码必须与后端种子一致（`super-admin`），否则 frontend 权限模式下
      // 整个系统管理目录都会被角色过滤掉，看起来就是「菜单不见了」。
      // Role codes must match the backend seed (`super-admin`); otherwise the whole
      // system directory is filtered out in frontend access mode and the menus disappear.
      roles: ['super-admin'],
    },
    children: [
      {
        path: 'user',
        name: 'SystemUser',
        component: () => import('@/views/system/user/index.vue'),
        meta: { title: 'route.user', icon: 'lucide:users', order: 1 },
      },
      {
        path: 'role',
        name: 'SystemRole',
        component: () => import('@/views/system/role/index.vue'),
        meta: {
          title: 'route.role',
          icon: 'lucide:user-round-cog',
          badge: 6,
          order: 2,
          roles: ['super-admin'],
        },
      },
      {
        // 系统管理下的页面都接的是真实后端接口（角色 / 用户 / 菜单 / 权限组）。
        // Every page under System is wired to the real backend API (roles, users, menus, permission groups).
        path: 'menu',
        name: 'SystemMenu',
        component: () => import('@/views/system/menu/index.vue'),
        meta: { title: 'route.menu', icon: 'lucide:list-tree', order: 3 },
      },
      {
        path: 'permission-group',
        name: 'SystemPermissionGroup',
        component: () => import('@/views/system/permission-group/index.vue'),
        meta: {
          title: 'route.permissionGroup',
          icon: 'lucide:layers',
          order: 4,
        },
      },
      {
        path: 'permission',
        name: 'SystemPermission',
        component: () => import('@/views/system/permission/index.vue'),
        meta: { title: 'route.permission', icon: 'lucide:key-round', order: 5 },
      },
      {
        path: 'organization',
        name: 'SystemOrganization',
        redirect: '/system/organization/department',
        meta: {
          title: 'route.organization',
          icon: 'lucide:network',
          order: 3,
        },
        children: [
          {
            path: 'department',
            // 名称必须与后端菜单里的 `SystemDepartment` 区分开：混合模式下后端会在
            // 「系统管理」直属子级提供同名路由，两处同名会让路由注册直接抛错、整站进 500。
            name: 'SystemOrganizationDepartment',
            component: () =>
              import('@/views/system/organization/department/index.vue'),
            meta: { title: 'route.organizationDepartment', order: 1 },
          },
          {
            path: 'position',
            name: 'SystemOrganizationPosition',
            component: () =>
              import('@/views/system/organization/position/index.vue'),
            meta: { title: 'route.organizationPosition', order: 2 },
          },
        ],
      },
      {
        path: 'hidden',
        name: 'SystemHidden',
        component: () => import('@/views/dashboard/index.vue'),
        meta: { title: 'Hidden menu', isHide: true },
      },
    ],
  },
  {
    path: '/features',
    name: 'Features',
    redirect: '/features/form',
    meta: {
      title: 'route.features',
      icon: 'lucide:blocks',
      order: 3,
    },
    children: [
      {
        path: 'form',
        name: 'FeatureForm',
        component: () => import('@/views/features/form/index.vue'),
        meta: { title: 'route.featureForm', icon: 'lucide:rows-3', order: 1 },
      },
      {
        path: 'table',
        name: 'FeatureTable',
        component: () => import('@/views/features/table/index.vue'),
        meta: { title: 'route.featureTable', icon: 'lucide:table-2', order: 2 },
      },
      {
        path: 'feedback',
        name: 'FeatureFeedback',
        component: () => import('@/views/features/feedback/index.vue'),
        meta: {
          title: 'route.featureFeedback',
          icon: 'lucide:message-square',
          order: 3,
        },
      },
    ],
  },
  {
    /**
     * 通用列表页演示（开发期入口）。
     *
     * 产物里这条路由由 `templates/minimal/files/src/router/modules/demo.ts`
     * 挂在「组件演示」下（路径 /demo/list-page）；这里单独挂一条，方便在模板
     * 仓库里直接 `pnpm dev` 预览，生成产物时本文件会被删掉，不会重复。
     */
    path: '/demo-list-page',
    name: 'DemoListPage',
    component: () => import('@/views/demo/list-page/index.vue'),
    meta: {
      title: 'route.demoListPage',
      icon: 'lucide:table-properties',
      order: 9,
    },
  },
  {
    path: '/resources/iframe',
    name: 'IframeExample',
    component: () => import('@/views/shared/iframe/index.vue'),
    meta: {
      title: 'route.iframeExample',
      icon: 'lucide:panels-top-left',
      iframeSrc: 'https://example.com',
      order: 4,
    },
  },
];
