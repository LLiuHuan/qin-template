<script lang="ts" setup>
import 'ant-design-vue/dist/reset.css';

import {
  App as AntApp,
  ConfigProvider,
  theme as antdTheme,
} from 'ant-design-vue';
import enUS from 'ant-design-vue/es/locale/en_US';
import zhCN from 'ant-design-vue/es/locale/zh_CN';
import { computed, defineAsyncComponent } from 'vue';
import { RouterView } from 'vue-router';

import { useApplication } from '@/composables/use-application';
import { i18n } from '@/locales';
import { useSettingStore } from '@/store/modules/setting';
import { createAntdThemeTokens, useAppearanceVersion } from '@/theme';

// 通知容器属于平台外壳（shadcn），antd 产物同样保留它，异步加载避免进首屏。
const QinToaster = defineAsyncComponent(
  () => import('@/components/core/base/qin-toaster/index.vue'),
);

useApplication();

const settingStore = useSettingStore();
const isDark = computed(() => settingStore.isDark);

// 平台 token（src/style.css 的设计变量）→ antd 主题 token。
// 暗色不写第二套色值，交给库自带的 darkAlgorithm；主色/圆角/字号由 setting store 写到
// <html> 的 style 上，必须订阅外观版本号，否则改了主色库组件不变色。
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
    <!-- AntApp 提供 message / notification / Modal 的上下文（antd v4 起必需） -->
    <AntApp>
      <RouterView />
      <QinToaster />
    </AntApp>
  </ConfigProvider>
</template>
