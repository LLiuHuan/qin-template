import type { RouteRecordRaw } from 'vue-router';

const dashboardPage = () => import('@/views/dashboard/index.vue');

/** 仅在框架开发阶段启用，用于覆盖多级菜单和布局交互。 */
export const dashboardExampleChildren: RouteRecordRaw[] = [
  {
    path: 'analysis',
    name: 'DashboardAnalysis',
    component: dashboardPage,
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
    component: dashboardPage,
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
    },
    children: [
      {
        path: 'user',
        name: 'SystemUser',
        component: dashboardPage,
        meta: { title: 'route.user', icon: 'lucide:users', order: 1 },
      },
      {
        path: 'role',
        name: 'SystemRole',
        component: dashboardPage,
        meta: {
          title: 'route.role',
          icon: 'lucide:user-round-cog',
          badge: 6,
          order: 2,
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
            component: dashboardPage,
            meta: { title: 'route.organizationDepartment', order: 1 },
          },
          {
            path: 'position',
            name: 'SystemPosition',
            component: dashboardPage,
            meta: { title: 'route.organizationPosition', order: 2 },
          },
        ],
      },
      {
        path: 'hidden',
        name: 'SystemHidden',
        component: dashboardPage,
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
        component: dashboardPage,
        meta: { title: 'route.featureForm', icon: 'lucide:rows-3', order: 1 },
      },
      {
        path: 'table',
        name: 'FeatureTable',
        component: dashboardPage,
        meta: { title: 'route.featureTable', icon: 'lucide:table-2', order: 2 },
      },
      {
        path: 'feedback',
        name: 'FeatureFeedback',
        component: dashboardPage,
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
    component: dashboardPage,
    meta: {
      title: 'route.vbenResource',
      href: 'https://doc.vben.pro',
      openInNewWindow: true,
      order: 4,
    },
  },
];
