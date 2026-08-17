import type { RouteRecordRaw } from 'vue-router';

/**
 * 模板默认保留的最小业务入口。
 *
 * 实际项目可以直接替换该页面，但不建议删除这一层路由分组：菜单、面包屑和
 * 固定页签都依赖稳定的父子层级。
 */
export const dashboardRoute: RouteRecordRaw = {
  path: '/dashboard',
  name: 'Dashboard',
  redirect: '/dashboard/overview',
  meta: {
    title: 'route.dashboard',
    icon: 'lucide:layout-dashboard',
    order: 1,
  },
  children: [
    {
      path: 'overview',
      name: 'DashboardOverview',
      component: () => import('@/views/dashboard/index.vue'),
      meta: {
        title: 'route.workspace',
        icon: 'lucide:house',
        fixedTab: true,
        order: 1,
      },
    },
  ],
};
