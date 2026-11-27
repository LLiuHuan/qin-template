import type { Router } from 'vue-router';

import NProgress from 'nprogress';
import {
  clearDirtyPages,
  confirmPageLeave,
} from '@/composables/use-page-leave-guard';
import { useSessionStore } from '@/store/modules/session';
import { useSettingStore } from '@/store/modules/setting';
import {
  hasLoadedPath,
  startNavigationLoading,
} from '../core/navigation-state';
import { cancelProgressRemoval } from './after-each';

/** 公共导航守卫：只负责加载状态，不掺杂认证和业务跳转。 */
export function setupBeforeEachGuard(router: Router): void {
  router.beforeEach(async (to, from) => {
    if (to.fullPath !== from.fullPath) {
      // 会话失效后的安全重定向不能被业务表单阻断；主动退出会提前单独确认。
      if (!useSessionStore().isAuthenticated) clearDirtyPages();
      else if (!(await confirmPageLeave([from.fullPath]))) return false;
    }

    cancelProgressRemoval();
    const { preferences } = useSettingStore();
    to.meta.loaded = hasLoadedPath(to.path);
    if (!to.meta.loaded && preferences.transition.progress) NProgress.start();
    // 缓存命中的页面已经在内存里，不必再走一遍延迟遮罩。
    if (!to.meta.loaded && preferences.transition.loading)
      startNavigationLoading();
    return true;
  });
}
