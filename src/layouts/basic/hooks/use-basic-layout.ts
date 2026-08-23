import { computed, ref, useTemplateRef } from 'vue';
import { useEventListener } from '@vueuse/core';
import { useRouter } from 'vue-router';

import { i18n } from '@/locales';
import { useSessionStore } from '@/store/modules/session';
import { useAccessStore } from '@/store/modules/access';
import { useSettingStore } from '@/store/modules/setting';
import { isSupportedLocale } from '@/locales/constants';
import { useTabbarStore } from '@/store/modules/tabbar';
import { ThemeModeOptions } from '@/utils/preference';
import { routesToMenus } from '@/utils/router';
import { runThemeTransition } from '@/utils/ui/theme-transition';

/** 锁屏组件仅向布局公开命令式操作，避免依赖 SFC 实例的内部推导类型。 */
interface LockScreenExpose {
  clearLockState: () => void;
  requestLock: () => void;
}

/** 管理基础后台布局的状态和交互，避免布局模板混入应用初始化逻辑。 */
export function useBasicLayout() {
  const router = useRouter();
  const settingStore = useSettingStore();
  const accessStore = useAccessStore();
  const sessionStore = useSessionStore();
  const tabbarStore = useTabbarStore();
  const preferences = settingStore.preferences;
  // 只从已授权路由派生菜单；监听 locale 可在语言包切换后重新解析标题。
  const menus = computed(() => {
    void i18n.global.locale.value;
    return routesToMenus(accessStore.accessRoutes);
  });
  const lockScreenRef = useTemplateRef<LockScreenExpose>('lockScreenRef');
  const screenLocked = ref(false);

  const footerText = computed(() =>
    preferences.copyright.enable
      ? `© ${preferences.copyright.date} ${preferences.copyright.companyName}`
      : '',
  );
  const headerTheme = computed(() =>
    settingStore.isDark || preferences.theme.semiDarkHeader ? 'dark' : 'light',
  );
  const sidebarTheme = computed(() =>
    settingStore.isDark || preferences.theme.semiDarkSidebar ? 'dark' : 'light',
  );
  const sidebarSubTheme = computed(() =>
    settingStore.isDark || preferences.theme.semiDarkSidebarSub
      ? 'dark'
      : 'light',
  );

  function requestLock(): void {
    lockScreenRef.value?.requestLock();
  }

  function verifyLockPassword(password: string): Promise<boolean> {
    return sessionStore.verifyCurrentPassword(password);
  }

  async function logoutToLogin(redirect?: string): Promise<void> {
    lockScreenRef.value?.clearLockState();
    // Store 会在服务端退出失败时仍清理本地身份，避免残留半失效会话。
    await sessionStore.logout();
    tabbarStore.clearTabs();
    await router.replace({
      path: '/auth/login',
      query: redirect ? { redirect } : undefined,
    });
  }

  /** 用户主动退出不回跳；登录过期重新认证时保留当前站内地址。 */
  function handleLogout(): Promise<void> {
    return logoutToLogin();
  }

  function handleExpiredLogin(): Promise<void> {
    return logoutToLogin(router.currentRoute.value.fullPath);
  }

  /**
   * 从按钮点击位置扩散切换主题。
   * 顶栏按钮使用明确的明暗模式，避免自动模式下连续点击结果不确定。
   */
  function handleThemeToggle(event: MouseEvent): void {
    const nextMode = settingStore.isDark
      ? ThemeModeOptions.Light
      : ThemeModeOptions.Dark;

    void runThemeTransition(event, nextMode === ThemeModeOptions.Dark, () => {
      preferences.theme.mode = nextMode;
    });
  }

  function handleLocaleChange(locale: string): void {
    if (!isSupportedLocale(locale)) return;
    preferences.app.locale = locale;
  }

  function handleTimezoneChange(timezone: string): void {
    preferences.app.timezone = timezone;
  }

  function handleMenuSelect(path: string): void {
    if (/^https?:\/\//u.test(path)) {
      globalThis.open(path, '_blank', 'noopener,noreferrer');
      return;
    }
    void router.push(path);
  }

  function handleRefresh(): void {
    router.go(0);
  }

  function handleGlobalShortcut(event: KeyboardEvent): void {
    if (!preferences.shortcutKeys.enable) return;
    const target = event.target;
    const isEditing =
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      (target instanceof HTMLElement && target.isContentEditable);
    if (isEditing) return;

    if (
      preferences.shortcutKeys.globalLockScreen &&
      event.altKey &&
      event.code === 'KeyL'
    ) {
      event.preventDefault();
      requestLock();
      return;
    }

    if (
      preferences.shortcutKeys.globalLogout &&
      event.altKey &&
      event.code === 'KeyQ'
    ) {
      event.preventDefault();
      void handleLogout();
    }
  }

  useEventListener(globalThis, 'keydown', handleGlobalShortcut);

  return {
    footerText,
    handleLocaleChange,
    handleExpiredLogin,
    handleLogout,
    handleMenuSelect,
    handleRefresh,
    handleThemeToggle,
    handleTimezoneChange,
    headerTheme,
    menus,
    preferences,
    requestLock,
    screenLocked,
    sessionStore,
    settingStore,
    sidebarSubTheme,
    sidebarTheme,
    verifyLockPassword,
  };
}
