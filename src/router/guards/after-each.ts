import type { Router } from 'vue-router';

import NProgress from 'nprogress';
import { nextTick } from 'vue';
import { reportApplicationError } from '@/utils/error-reporter';
import {
  markPathAsLoaded,
  stopNavigationLoading,
} from '../core/navigation-state';

let removeProgressTimer: ReturnType<typeof setTimeout> | undefined;
const chunkReloadKey = `${import.meta.env.VITE_STORAGE_PREFIX ?? 'qin'}:route-chunk-reload`;
const chunkLoadErrorPattern =
  /ChunkLoadError|CSS_CHUNK_LOAD_FAILED|Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk [\d-]+ failed|error loading dynamically imported module/iu;

/** 新导航开始前取消旧导航遗留的延迟移除，避免误删当前进度条。 */
export function cancelProgressRemoval(): void {
  if (!removeProgressTimer) return;
  clearTimeout(removeProgressTimer);
  removeProgressTimer = undefined;
}

function scheduleProgressRemoval(): void {
  cancelProgressRemoval();
  removeProgressTimer = setTimeout(() => {
    NProgress.remove();
    removeProgressTimer = undefined;
  }, 600);
}

/** 统一完成导航反馈，并对部署后旧分包失效的场景执行一次安全刷新。 */
export function setupAfterEachGuard(router: Router): void {
  router.afterEach((to, _from, failure) => {
    if (!failure) {
      to.meta.loaded = true;
      markPathAsLoaded(to.path);
      try {
        sessionStorage.removeItem(chunkReloadKey);
      } catch {
        // Storage 被禁用不影响正常导航。
      }
    }
    // 无论偏好是否在导航过程中变化，只要进度条已经启动就必须结束。
    if (NProgress.status) NProgress.done();
    // 确保进度条完全移除，避免残影
    scheduleProgressRemoval();
    // 等新页面完成一次 DOM 更新后再关闭遮罩，避免先露出空内容。
    void nextTick().then(stopNavigationLoading, stopNavigationLoading);
  });

  router.onError((error, to, from) => {
    cancelProgressRemoval();
    if (NProgress.status) NProgress.done();
    NProgress.remove();
    stopNavigationLoading();

    reportApplicationError(error, {
      context: { from: from.fullPath, route: to.fullPath },
      source: 'router',
    });

    if (chunkLoadErrorPattern.test(String(error))) {
      try {
        if (!sessionStorage.getItem(chunkReloadKey)) {
          sessionStorage.setItem(chunkReloadKey, '1');
          globalThis.location.reload();
        }
      } catch {
        // 无法记录重试状态时不要自动刷新，防止形成刷新循环。
      }
    }
  });
}
