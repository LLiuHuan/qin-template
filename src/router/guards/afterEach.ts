import type { Router } from 'vue-router';

import NProgress from 'nprogress';
import { nextTick } from 'vue';
import { stopNavigationLoading } from '../navigation-state';

let removeProgressTimer: ReturnType<typeof setTimeout> | undefined;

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

/** 路由全局后置守卫 */
export function setupAfterEachGuard(router: Router) {
  // const { scrollToTop } = useCommon()

  router.afterEach(() => {
    // scrollToTop()

    // 无论偏好是否在导航过程中变化，只要进度条已经启动就必须结束。
    if (NProgress.status) NProgress.done();
    // 确保进度条完全移除，避免残影
    scheduleProgressRemoval();
    // 等新页面完成一次 DOM 更新后再关闭遮罩，避免先露出空内容。
    void nextTick().then(stopNavigationLoading, stopNavigationLoading);
  });

  router.onError(() => {
    cancelProgressRemoval();
    if (NProgress.status) NProgress.done();
    NProgress.remove();
    stopNavigationLoading();
  });
}
