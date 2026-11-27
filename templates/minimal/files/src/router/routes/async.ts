import type { RouteRecordRaw } from 'vue-router';

import { dashboardRoute, demoRoute } from '../modules';

/**
 * 本地动态路由（最小示例产物）。
 *
 * 生成的项目使用 `accessMode: 'frontend'`：菜单来自这里，不请求后端 `/menu/all`。
 * 想接后端菜单时把它改回 `mixed`，并按自己的权限接口实现 `src/api/core/menu.ts`。
 */
export const asyncRoutes: RouteRecordRaw[] = [dashboardRoute, demoRoute];
