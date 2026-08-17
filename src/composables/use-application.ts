import { watch, watchEffect } from 'vue';
import { useRoute } from 'vue-router';

import { $t, $te, loadLocaleMessages } from '@/locales';
import { useSettingStore } from '@/store/modules/setting';
import { useWatermark } from './use-watermark';

/**
 * 初始化应用级副作用。
 *
 * 这里仅处理不属于具体布局的能力：偏好初始化、页面标题、语言包与全局水印。
 * 侧栏、顶栏、锁屏和退出等后台外壳行为由路由布局自行管理。
 */
export function useApplication(): void {
  const route = useRoute();
  const settingStore = useSettingStore();
  const { destroyWatermark, updateWatermark } = useWatermark();
  const preferences = settingStore.preferences;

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
      if (locale === 'zh-CN' || locale === 'en-US') {
        void loadLocaleMessages(locale);
      }
    },
    { immediate: true },
  );

  watch(
    () => ({
      content: preferences.app.watermarkContent,
      dark: settingStore.isDark,
      enable: preferences.app.watermark,
    }),
    ({ content, dark, enable }) => {
      if (!enable || !content) {
        void destroyWatermark();
        return;
      }

      void updateWatermark({
        content,
        // 透明度统一交给 globalAlpha，避免 rgba 与 globalAlpha 重复衰减。
        fontColor: dark ? '#ffffff' : '#111827',
      });
    },
    { immediate: true },
  );
}
