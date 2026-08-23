import { onScopeDispose, watch, watchEffect } from 'vue';
import { useRoute } from 'vue-router';

import { $t, $te, loadLocaleMessages } from '@/locales';
import { isSupportedLocale } from '@/locales/constants';
import { useSettingStore } from '@/store/modules/setting';
import { useWatermark } from './use-watermark';

/**
 * 这里仅处理不属于具体布局的能力：偏好初始化、页面标题、语言包与全局水印。
 * 侧栏、顶栏、锁屏和退出等后台外壳行为由路由布局自行管理。
 */
export function useApplication(): void {
  const route = useRoute();
  const settingStore = useSettingStore();
  const { destroyWatermark, updateWatermark } = useWatermark();
  const preferences = settingStore.preferences;
  let watermarkThemeTimer: ReturnType<typeof setTimeout> | undefined;

  settingStore.initializePreferences();

  watchEffect(() => {
    const routeTitleKey =
      typeof route.meta.title === 'string' ? route.meta.title : undefined;
    const routeTitle =
      routeTitleKey && $te(routeTitleKey) ? $t(routeTitleKey) : routeTitleKey;
    document.title =
      preferences.app.dynamicTitle && routeTitle
        ? `${routeTitle} - ${preferences.app.name}`
        : preferences.app.name;
  });

  watch(
    () => preferences.app.locale,
    (locale) => {
      if (isSupportedLocale(locale)) {
        void loadLocaleMessages(locale);
      }
    },
    { immediate: true },
  );

  watch(
    () => ({
      content: preferences.app.watermarkContent,
      enable: preferences.app.watermark,
    }),
    ({ content, enable }) => {
      if (!enable || !content) {
        void destroyWatermark();
        return;
      }

      void updateWatermark({
        content,
        // 透明度统一交给 globalAlpha，避免 rgba 与 globalAlpha 重复衰减。
        fontColor: settingStore.isDark ? '#ffffff' : '#111827',
      });
    },
    { immediate: true },
  );

  watch(
    () => settingStore.isDark,
    (dark) => {
      if (!preferences.app.watermark || !preferences.app.watermarkContent) {
        return;
      }
      if (watermarkThemeTimer) clearTimeout(watermarkThemeTimer);
      // 全屏水印重绘成本较高，等待主题扩散动画结束后再同步颜色。
      watermarkThemeTimer = setTimeout(() => {
        void updateWatermark({ fontColor: dark ? '#ffffff' : '#111827' });
      }, 520);
    },
  );

  onScopeDispose(() => {
    if (watermarkThemeTimer) clearTimeout(watermarkThemeTimer);
  });
}
