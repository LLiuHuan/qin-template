import { createApp } from 'vue';

import App from './App.vue';
import '@/assets/styles/reset.scss';
import './style.css';
import { setupI18n } from './locales';
import { initStore, store } from './store';
import { initRouter, router } from './router';
import { useSettingStore } from './store/modules/setting';
import { useSessionStore } from './store/modules/session';
import { initializeCrossTabSync } from './store/cross-tab-sync';
import { registerAccessDirective } from './directives/access';
import {
  configureErrorReporter,
  installGlobalErrorHandlers,
  installVueErrorHandler,
  reportApplicationError,
} from './utils/error-reporter';

/**
 * 应用启动失败时的兜底提示。
 *
 * 此时 i18n 可能还没装好，用中英双语写死，避免只显示中文或只显示英文。
 */
function renderStartupError(): void {
  const container = document.querySelector<HTMLElement>('#app');
  if (!container) return;
  container.setAttribute('role', 'alert');
  container.textContent =
    '应用启动失败，请刷新页面重试。 Failed to start the application. Please refresh the page.';
}

/** 按依赖顺序完成基础设施注册，避免守卫读取尚未初始化的 Store。 */
async function bootstrap(): Promise<void> {
  configureErrorReporter({
    getContext: () => ({ route: router.currentRoute.value.fullPath }),
  });
  installGlobalErrorHandlers();
  const app = createApp(App);
  installVueErrorHandler(app);

  initStore(app);
  /*
   * 偏好必须先于 Router 安装完成规范化与迁移：首次导航守卫会读取
   * `app.accessMode` 与 `app.defaultHomePath`，若此时仍是持久化插件原样水合
   * 的旧值，动态路由会按旧配置生成且之后不会重建。该方法内部幂等，
   * 应用挂载后 useApplication 中的调用不会重复迁移或重复应用外观。
   */
  useSettingStore(store).initializePreferences();
  registerAccessDirective(app);
  useSessionStore(store).restoreSession();
  initRouter(app);
  await setupI18n(app);
  await router.isReady();
  initializeCrossTabSync(router);
  app.mount('#app');
}

void bootstrap().catch((error: unknown) => {
  reportApplicationError(error, { source: 'bootstrap' });
  renderStartupError();
});
