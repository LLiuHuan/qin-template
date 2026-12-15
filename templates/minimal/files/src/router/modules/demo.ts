import type { RouteRecordRaw } from 'vue-router';

/**
 * 组件演示（最小示例产物）。
 *
 * 生成后的项目只保留两类页面：工作台和本页。本页用**当前 UI 库自己的组件**
 * 拼出一份可复制的用法清单，替换掉原来的「系统管理」CRUD 示例。
 */
export const demoRoute: RouteRecordRaw = {
  path: '/demo',
  name: 'Demo',
  redirect: '/demo/components',
  meta: {
    title: 'route.demo',
    icon: 'lucide:component',
    order: 2,
  },
  children: [
    {
      path: 'components',
      name: 'DemoComponents',
      component: () => import('@/views/demo/index.vue'),
      meta: {
        title: 'route.demoComponents',
        icon: 'lucide:blocks',
        order: 1,
      },
    },
    {
      path: 'list-page',
      name: 'DemoListPage',
      component: () => import('@/views/demo/list-page/index.vue'),
      meta: {
        title: 'route.demoListPage',
        icon: 'lucide:table-properties',
        order: 2,
      },
    },
  ],
};
