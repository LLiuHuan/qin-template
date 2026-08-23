import { createApp } from 'vue';

import App from './App.vue';
import '@/assets/styles/reset.scss';
import './style.css';
import { setupI18n } from './locales';
import { initStore, store } from './store';
import { initRouter, router } from './router';
import { useSessionStore } from './store/modules/session';
import { registerAccessDirective } from './directives/access';

function reportApplicationError(error: unknown): void {
  if (typeof globalThis.reportError === 'function') {
    globalThis.reportError(error);
    return;
  }
  console.error(error);
}

function renderStartupError(): void {
  const container = document.querySelector<HTMLElement>('#app');
  if (!container) return;
  container.setAttribute('role', 'alert');
  container.textContent = '应用启动失败，请刷新页面重试。';
}

/** 按依赖顺序完成基础设施注册，避免守卫读取尚未初始化的 Store。 */
async function bootstrap(): Promise<void> {
  const app = createApp(App);
  app.config.errorHandler = reportApplicationError;

  initStore(app);
  registerAccessDirective(app);
  useSessionStore(store).restoreSession();
  initRouter(app);
  await setupI18n(app);
  await router.isReady();
  app.mount('#app');
}

void bootstrap().catch((error: unknown) => {
  reportApplicationError(error);
  renderStartupError();
});
