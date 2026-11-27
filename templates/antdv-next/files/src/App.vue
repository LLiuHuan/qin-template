<script lang="ts" setup>
import 'antdv-next/dist/reset.css';

import { App as AntApp, ConfigProvider, theme as antdTheme } from 'antdv-next';
import enUS from 'antdv-next/dist/locale/en_US';
import zhCN from 'antdv-next/dist/locale/zh_CN';
import { computed, defineAsyncComponent } from 'vue';
import { RouterView } from 'vue-router';

import { useApplication } from '@/composables/use-application';
import { i18n } from '@/locales';
import { useSettingStore } from '@/store/modules/setting';
import { createAntdThemeTokens, useAppearanceVersion } from '@/theme';

// 通知容器属于平台外壳（shadcn），antdv-next 产物同样保留它，异步加载避免进首屏。
const QinToaster = defineAsyncComponent(
  () => import('@/components/core/base/qin-toaster/index.vue'),
);

useApplication();

const settingStore = useSettingStore();
const isDark = computed(() => settingStore.isDark);

// 主色/圆角/字号由 setting store 写到 <html> style 上，订阅外观版本号才能跟变。
const appearance = useAppearanceVersion();
const themeConfig = computed(() => {
  // 建立对 <html> style 变化的依赖（读值函数本身不是响应式的）。
  void appearance.value;
  return {
    algorithm: isDark.value
      ? antdTheme.darkAlgorithm
      : antdTheme.defaultAlgorithm,
    token: createAntdThemeTokens(),
  };
});

const isZhLocale = computed(() =>
  String(i18n.global.locale.value).startsWith('zh'),
);
const antdLocale = computed(() => (isZhLocale.value ? zhCN : enUS));
</script>

<template>
  <ConfigProvider :locale="antdLocale" :theme="themeConfig">
    <AntApp>
      <RouterView />
      <QinToaster />
    </AntApp>
  </ConfigProvider>
</template>
