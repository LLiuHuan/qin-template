<script lang="ts" setup>
// 不引入 antdv-next/dist/reset.css：它是未分层 CSS，优先级高于 Tailwind 的 @layer utilities，
// 会把按钮/输入框上的 text-* 颜色与字号工具类压成继承值（头部图标变黑、输入框字号变成 16px）。
// Tailwind preflight 已提供等价的归一化，antdv-next 组件样式自带所需的重置。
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

<style>
/*
 * antdv-next 的实心主色按钮文字由 --ant-btn-text-color 提供（库内默认取全局
 * colorTextLightSolid，即白色）；橙黄、淡黄这类浅主色下白字对比度不足，这里改接外壳
 * 的 --primary-foreground（setting store 按主色亮度派生的白或深灰）。hover / active
 * 的文字变量在库内写法里本身就引用 --ant-btn-text-color，覆盖后各态一起跟随；
 * 不要改全局 colorTextLightSolid token——tooltip 等深底组件也用它。
 */
.ant-btn.ant-btn-primary.ant-btn-color-primary.ant-btn-variant-solid {
  --ant-btn-text-color: var(--primary-foreground);
}
</style>
