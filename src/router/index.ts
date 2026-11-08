import type { App } from 'vue';

import {
  createRouter,
  createWebHashHistory,
  createWebHistory,
} from 'vue-router';
import { configureNProgress, isAuthPath } from '@/utils/router';
import { registerLoginRedirectHandler } from './core/auth-navigation';
import { installChunkLoadRecovery } from './core/chunk-recovery';
import { scrollBehavior } from './core/scroll-behavior';
import { setupRouterGuards } from './guards';
import { staticRoutes } from './routes/static';

/** 应用唯一 Router 实例；路由声明、守卫和运行时基础设施分别由子目录维护。 */
export const router = createRouter({
  history:
    import.meta.env.VITE_ROUTER_HISTORY === 'hash'
      ? createWebHashHistory(import.meta.env.BASE_URL)
      : createWebHistory(import.meta.env.BASE_URL),
  routes: staticRoutes,
  scrollBehavior,
});

registerLoginRedirectHandler(async () => {
  const currentRoute = router.currentRoute.value;
  if (isAuthPath(currentRoute.path)) return;
  await router.replace({
    path: '/auth/login',
    query: { redirect: currentRoute.fullPath },
  });
});

/** 安装导航基础设施后再挂载 Router，确保首次导航也经过完整守卫链。 */
export function initRouter(app: App<Element>): void {
  configureNProgress();
  // 构建产物更新后旧分块会 404，这里让页面自愈一次，而不是提示用户清理缓存。
  installChunkLoadRecovery(router);
  setupRouterGuards(router);
  app.use(router);
}
