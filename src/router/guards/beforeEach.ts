import type { Router } from 'vue-router';

import NProgress from 'nprogress';
import { useSessionStore } from '@/store/modules/session';
import { useSettingStore } from '@/store/modules/setting';
import { startNavigationLoading } from '../navigation-state';
import { cancelProgressRemoval } from './afterEach';

/** 路由开始切换时，根据偏好设置启动顶部进度条。 */
export function setupBeforeEachGuard(router: Router): void {
  router.beforeEach((to) => {
    cancelProgressRemoval();
    const { preferences } = useSettingStore();
    if (preferences.transition.progress) NProgress.start();
    if (preferences.transition.loading) startNavigationLoading();

    const authEnabled = import.meta.env.VITE_AUTH_ENABLED !== 'false';
    const sessionStore = useSessionStore();
    const requiresAuth = to.matched.some(
      (record) => record.meta.requiresAuth === true,
    );
    if (authEnabled && requiresAuth && !sessionStore.isAuthenticated) {
      return {
        path: '/auth/login',
        query: to.fullPath === '/' ? undefined : { redirect: to.fullPath },
        replace: true,
      };
    }

    const guestOnly = to.matched.some(
      (record) => record.meta.guestOnly === true,
    );
    if (authEnabled && guestOnly && sessionStore.isAuthenticated) {
      return { path: '/dashboard/overview', replace: true };
    }
    return true;
  });
}
