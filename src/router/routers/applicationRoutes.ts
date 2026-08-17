import type { RouteRecordRaw } from 'vue-router';

import { dashboardRoute } from './dashboardRoutes';
import { dashboardExampleChildren, exampleRoutes } from './exampleRoutes';

/**
 * 是否挂载布局开发用路由。
 *
 * 开发环境默认开启以便调试全部布局，生产构建默认关闭；也可以通过环境变量
 * 显式覆盖，方便组件库维护者执行生产模式预览。
 */
const enableExampleRoutes =
  import.meta.env.VITE_ENABLE_EXAMPLE_ROUTES === 'true';

const dashboardChildren = [
  ...(dashboardRoute.children ?? []),
  ...(enableExampleRoutes ? dashboardExampleChildren : []),
];

/** 后台布局实际使用的路由，也是菜单生成的唯一数据源。 */
export const applicationRoutes: RouteRecordRaw[] = [
  { ...dashboardRoute, children: dashboardChildren },
  ...(enableExampleRoutes ? exampleRoutes : []),
];
