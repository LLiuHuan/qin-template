import { createApp } from 'vue';

import App from './App.vue';
import '@/assets/styles/reset.scss';
import './style.css';
import { setupI18n } from './locales';
import { initStore, store } from './store';
import { initRouter, router } from './router';
import { useSessionStore } from './store/modules/session';
import { initializeCrossTabSync } from './store/cross-tab-sync';
import { registerAccessDirective } from './directives/access';
import {
  configureErrorReporter,
  installGlobalErrorHandlers,
  installVueErrorHandler,
  reportApplicationError,
} from './utils/error-reporter';

function renderStartupError(): void {
  const container = document.querySelector<HTMLElement>('#app');
  if (!container) return;
  container.setAttribute('role', 'alert');
  container.textContent = '应用启动失败，请刷新页面重试。';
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
