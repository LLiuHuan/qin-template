import type { RouteRecordRaw } from 'vue-router';

import {
  dashboardExampleChildren,
  dashboardRoute,
  exampleRoutes,
  operationRoutes,
} from '../modules';

/**
 * 是否挂载布局开发用路由。
 *
 * 开发环境默认开启以便调试全部布局，生产构建默认关闭；也可以通过环境变量
 * 显式覆盖，方便组件库维护者执行生产模式预览。
 */
const enableExampleRoutes =
  import.meta.env.VITE_ENABLE_EXAMPLE_ROUTES === 'true';

/**
 * 本地动态路由，也是 frontend 权限模式和未初始化菜单预览的唯一数据源。
 * 示例模块只在显式开启时加入，避免生产模板携带演示菜单。
 */
const dashboardChildren = [
  ...(dashboardRoute.children ?? []),
  ...(enableExampleRoutes ? dashboardExampleChildren : []),
];

export const asyncRoutes: RouteRecordRaw[] = [
  { ...dashboardRoute, children: dashboardChildren },
  ...(enableExampleRoutes ? exampleRoutes : []),
  // 真实业务页面始终注册；示例路由才受环境开关控制。
  ...operationRoutes,
];
