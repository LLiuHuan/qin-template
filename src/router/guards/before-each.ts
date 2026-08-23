import type { Router } from 'vue-router';

import NProgress from 'nprogress';
import { useSettingStore } from '@/store/modules/setting';
import {
  hasLoadedPath,
  startNavigationLoading,
} from '../core/navigation-state';
import { cancelProgressRemoval } from './after-each';

/** 公共导航守卫：只负责加载状态，不掺杂认证和业务跳转。 */
export function setupBeforeEachGuard(router: Router): void {
  router.beforeEach((to) => {
    cancelProgressRemoval();
    const { preferences } = useSettingStore();
    to.meta.loaded = hasLoadedPath(to.path);
    if (!to.meta.loaded && preferences.transition.progress) NProgress.start();
    if (preferences.transition.loading) startNavigationLoading();
    return true;
  });
}
