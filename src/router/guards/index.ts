import type { Router } from 'vue-router';

import { setupAccessGuard } from './access';
import { setupAfterEachGuard } from './after-each';
import { setupBeforeEachGuard } from './before-each';

/**
 * 按固定顺序安装全局守卫。
 *
 * 加载状态必须先于访问控制启动；访问控制可能重定向或重新匹配动态路由；
 * 后置守卫最后统一收尾进度条、页面遮罩与分包加载异常。
 */
function setupRouterGuards(router: Router): void {
  setupBeforeEachGuard(router);
  setupAccessGuard(router);
  setupAfterEachGuard(router);
}

export { setupRouterGuards };
