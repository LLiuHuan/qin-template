<script lang="ts" setup>
// 不引入 ant-design-vue/dist/reset.css：它是未分层 CSS，优先级高于 Tailwind 的 @layer utilities，
// 会把按钮/输入框上的 text-* 颜色与字号工具类压成继承值（头部图标变黑、输入框字号变成 16px）。
// Tailwind preflight 已提供等价的归一化，antd 组件样式自带所需的重置。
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

<style>
/*
  antd v4 的 Button 把 #icon 插槽（以及默认插槽里的图标）直接渲染成 <button> 的子节点，
  不像 antd v5 那样再包一层 .ant-btn-icon；而 Tailwind 的 preflight 会给 svg 设
  `display: block`，block 级图标在 inline-block 的按钮里会独占一行，文字被挤到下一行并
  溢出按钮高度——登录按钮、列表页「展开 / 收起」的串行都是这个原因。
  antd 自家图标的惯例是 -0.125em 的基线偏移，这里沿用，保证图标与文字垂直居中。
  只作用在按钮内的直接子 svg，不碰其它组件里的图标。
*/
.ant-btn > svg {
  display: inline-block;
  vertical-align: -0.125em;
}
/*
 * 主色实心按钮的文字：antd 写死成 colorTextLightSolid（白），橙黄、淡黄这类浅主色下
 * 对比度不足，改接外壳的 --primary-foreground（setting store 按主色亮度派生的白或
 * 深灰）。不能直接改全局 colorTextLightSolid token——tooltip 等深底组件也用它，
 * 这里按按钮类覆盖；ghost、dangerous 与禁用态保持库自身配色。多带 :not() 是为了
 * 压过 CSS-in-JS 的 `:where(.css-hash).ant-btn-primary:not(:disabled):hover` 等规则。
 */
.ant-btn.ant-btn-primary:not(.ant-btn-background-ghost):not(
    .ant-btn-dangerous
  ):not(:disabled),
.ant-btn.ant-btn-primary:not(.ant-btn-background-ghost):not(
    .ant-btn-dangerous
  ):not(:disabled):hover,
.ant-btn.ant-btn-primary:not(.ant-btn-background-ghost):not(
    .ant-btn-dangerous
  ):not(:disabled):active,
.ant-btn.ant-btn-primary:not(.ant-btn-background-ghost):not(
    .ant-btn-dangerous
  ):not(:disabled):focus-visible {
  color: var(--primary-foreground);
}
</style>
