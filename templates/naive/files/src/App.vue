<script setup lang="ts">
import {
  NConfigProvider,
  NDialogProvider,
  NNotificationProvider,
  dateEnUS,
  dateZhCN,
  darkTheme,
  enUS,
  zhCN,
} from 'naive-ui';
import { computed, defineAsyncComponent } from 'vue';
import { RouterView } from 'vue-router';

import { useApplication } from '@/composables/use-application';
import { i18n } from '@/locales';
import { useSettingStore } from '@/store/modules/setting';
import { useAppearanceVersion, useNaiveThemeOverrides } from '@/theme';

// 通知容器属于平台外壳（shadcn），naive 产物同样保留它，异步加载避免进首屏。
const QinToaster = defineAsyncComponent(
  () => import('@/components/core/base/qin-toaster/index.vue'),
);

useApplication();

const settingStore = useSettingStore();
const isDark = computed(() => settingStore.isDark);

// 平台 token（src/style.css 的设计变量）→ naive 主题覆盖。
// 外观版本号覆盖了"改主色/圆角/字号"这条路径：这些值由 setting store 写到 <html> 的
// style 上，不是 CSS 文件里的静态声明，只订阅 isDark 会漏掉它们。
const appearance = useAppearanceVersion();
const themeOverrides = useNaiveThemeOverrides(isDark, appearance);

const isZhLocale = computed(() =>
  String(i18n.global.locale.value).startsWith('zh'),
);
const naiveLocale = computed(() => (isZhLocale.value ? zhCN : enUS));
const naiveDateLocale = computed(() =>
  isZhLocale.value ? dateZhCN : dateEnUS,
);
</script>

<template>
  <NConfigProvider
    :date-locale="naiveDateLocale"
    :locale="naiveLocale"
    :theme="isDark ? darkTheme : null"
    :theme-overrides="themeOverrides"
  >
    <NNotificationProvider placement="top">
      <NDialogProvider>
        <RouterView />
        <QinToaster />
      </NDialogProvider>
    </NNotificationProvider>
  </NConfigProvider>
</template>
