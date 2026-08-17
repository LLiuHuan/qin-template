import { computed, ref, useTemplateRef } from 'vue';
import { useEventListener } from '@vueuse/core';
import { useRouter } from 'vue-router';

import type LayoutLockScreen from '@/components/core/layouts/components/layout-lock-screen.vue';
import { applicationRoutes } from '@/router/routers/applicationRoutes';
import { i18n } from '@/locales';
import { useSessionStore } from '@/store/modules/session';
import { useSettingStore } from '@/store/modules/setting';
import { useTabbarStore } from '@/store/modules/tabbar';
import { ThemeModeOptions } from '@/utils/preference';
import { routesToMenus } from '@/utils/router';
import { runThemeTransition } from '@/utils/ui/theme-transition';

/** 管理基础后台布局的状态和交互，避免布局模板混入应用初始化逻辑。 */
export function useBasicLayout() {
  const router = useRouter();
  const settingStore = useSettingStore();
  const sessionStore = useSessionStore();
  const tabbarStore = useTabbarStore();
  const preferences = settingStore.preferences;
  // 语言包实际切换完成后重新生成菜单，避免异步加载期间短暂显示语言键。
  const menus = computed(() => {
    void i18n.global.locale.value;
    return routesToMenus(applicationRoutes);
  });
  const lockScreenRef =
    useTemplateRef<InstanceType<typeof LayoutLockScreen>>('lockScreenRef');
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

  function handleLogout(): void {
    lockScreenRef.value?.clearLockState();
    // 退出后清理身份和页签会话，避免下一位用户看到上一会话的页面记录。
    sessionStore.clearSession();
    tabbarStore.clearTabs();
    void router.push('/auth/login');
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
    if (locale !== 'zh-CN' && locale !== 'en-US') return;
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
      handleLogout();
    }
  }

  useEventListener(globalThis, 'keydown', handleGlobalShortcut);

  return {
    footerText,
    handleLocaleChange,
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
  };
}
