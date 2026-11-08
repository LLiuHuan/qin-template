import type { RouteRecordRaw } from 'vue-router';

/**
 * 运营支撑页面：文件中心与消息记录。
 *
 * 这些页面是真实的业务功能，不是模板示例，因此不受 `VITE_ENABLE_EXAMPLE_ROUTES`
 * 控制：前端权限模式下也要可用；mixed 模式下后端菜单没有同名条目时会被追加，
 * 已有同名条目时仍以后端为准。
 *
 * 排序取 101/102：后端菜单基线把 `System` 目录声明为 order 100，取更大的值可以
 * 让它们稳定排在「系统管理」之后，而不是插进开发示例菜单之间。
 */
export const operationRoutes: RouteRecordRaw[] = [
  {
    path: '/message-logs',
    name: 'MessageLogs',
    component: () => import('@/views/system/message-log/index.vue'),
    meta: {
      title: 'route.messageLog',
      icon: 'lucide:messages-square',
      order: 102,
    },
  },
  {
    path: '/file-center',
    name: 'FileCenter',
    component: () => import('@/views/system/file-center/index.vue'),
    meta: {
      title: 'route.fileCenter',
      icon: 'lucide:folder-open',
      order: 101,
    },
  },
];
