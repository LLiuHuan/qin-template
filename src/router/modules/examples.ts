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
      roles: ['super', 'admin'],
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
          roles: ['super'],
        },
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
            name: 'SystemDepartment',
            component: () =>
              import('@/views/system/organization/department/index.vue'),
            meta: { title: 'route.organizationDepartment', order: 1 },
          },
          {
            path: 'position',
            name: 'SystemPosition',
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
    path: '/resources/vben',
    name: 'VbenResource',
    component: () => import('@/views/dashboard/index.vue'),
    meta: {
      title: 'route.vbenResource',
      href: 'https://doc.vben.pro',
      openInNewWindow: true,
      order: 4,
    },
  },
];
