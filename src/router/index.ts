import type { App } from 'vue';

import {
  createRouter,
  createWebHashHistory,
  createWebHistory,
} from 'vue-router';
import { staticRoutes } from './routers/staticRouters';
import { configureNProgress } from '@/utils/router';
import { setupBeforeEachGuard } from './guards/beforeEach';
import { setupAfterEachGuard } from './guards/afterEach';

// 创建路由实例
export const router = createRouter({
  history:
    import.meta.env.VITE_ROUTER_HISTORY === 'hash'
      ? createWebHashHistory(import.meta.env.BASE_URL)
      : createWebHistory(import.meta.env.BASE_URL),
  routes: staticRoutes,
});

// 初始化路由
export function initRouter(app: App<Element>): void {
  configureNProgress(); // 顶部进度条
  setupBeforeEachGuard(router); // 路由前置守卫
  setupAfterEachGuard(router); // 路由后置守卫
  app.use(router);
}
