<script lang="ts" setup>
// 只引一份主题变量与组件样式，TDesign 没有 reset.css 分离的入口。
import 'tdesign-vue-next/es/style/index.css';

import type { GlobalConfigProvider } from 'tdesign-vue-next';

import { ConfigProvider } from 'tdesign-vue-next';
import enConfig from 'tdesign-vue-next/es/locale/en_US';
import zhConfig from 'tdesign-vue-next/es/locale/zh_CN';
import { computed, defineAsyncComponent, watch } from 'vue';
import { RouterView } from 'vue-router';

import { useApplication } from '@/composables/use-application';
import { i18n } from '@/locales';
import { useSettingStore } from '@/store/modules/setting';
import { applyTDesignTheme, useAppearanceVersion } from '@/theme';

// 通知容器属于平台外壳（shadcn），TDesign 产物同样保留它，异步加载避免进首屏。
const QinToaster = defineAsyncComponent(
  () => import('@/components/core/base/qin-toaster/index.vue'),
);

useApplication();

const settingStore = useSettingStore();
const isDark = computed(() => settingStore.isDark);

// 暗色：TDesign 用 html 上的 theme-mode 属性，而不是 class。
const appearance = useAppearanceVersion();
watch(
  [appearance, isDark],
  ([, dark]) => {
    document.documentElement.setAttribute(
      'theme-mode',
      dark ? 'dark' : 'light',
    );
    // 主色/圆角/字号由 setting store 写到 <html> style 上，外观版本号一变就要重写；
    // 暗色下同名变量也由 theme-mode 覆盖，所以两者都要订阅。
    applyTDesignTheme();
  },
  { flush: 'post', immediate: true },
);

const isZhLocale = computed(() =>
  String(i18n.global.locale.value).startsWith('zh'),
);
// tdesign 把"组件内文案"作为 globalConfig 的一部分下发，语言包就是这种结构；
// 但它导出的是 readonly 字面量对象、与 GlobalConfigProvider 的宽松声明没有重叠，
// 所以这里必须经 unknown 断言一次（运行期结构就是 globalConfig）。
const tdesignLocale = computed<GlobalConfigProvider>(
  () =>
    (isZhLocale.value ? zhConfig : enConfig) as unknown as GlobalConfigProvider,
);
</script>

<template>
  <ConfigProvider :global-config="tdesignLocale">
    <RouterView />
    <QinToaster />
  </ConfigProvider>
</template>

<style>
/*
 * TDesign 的实心主色按钮把文字写死成 --td-text-color-anti（白），浅主色下对比度不足；
 * 改接外壳的 --primary-foreground（setting store 按主色亮度派生的白或深灰）。
 * hover / focus 只改底色与边框，不覆盖文字色；排除禁用态，保住库自己的禁用文字色。
 * 多写一个 .t-button 提高权重，避免依赖样式加载顺序。
 */
.t-button.t-button--variant-base.t-button--theme-primary:not(.t-is-disabled) {
  color: var(--primary-foreground);
}
</style>
