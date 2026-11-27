<script setup lang="ts">
import 'element-plus/dist/index.css';
// 暗色：element 的深色变量挂在 html.dark 上，与 setting store 切换的 class 同名。
import 'element-plus/theme-chalk/dark/css-vars.css';

import { ElConfigProvider, ElLoading } from 'element-plus';
import en from 'element-plus/es/locale/lang/en';
import zhCn from 'element-plus/es/locale/lang/zh-cn';
import { computed, defineAsyncComponent, getCurrentInstance, watch } from 'vue';
import { RouterView } from 'vue-router';

import { useApplication } from '@/composables/use-application';
import { i18n } from '@/locales';
import { useSettingStore } from '@/store/modules/setting';
import { applyElementTheme, useAppearanceVersion } from '@/theme';

// 通知容器属于平台外壳（shadcn），element 产物同样保留它，异步加载避免进首屏。
const QinToaster = defineAsyncComponent(
  () => import('@/components/core/base/qin-toaster/index.vue'),
);

useApplication();

const settingStore = useSettingStore();
const isDark = computed(() => settingStore.isDark);

const isZhLocale = computed(() =>
  String(i18n.global.locale.value).startsWith('zh'),
);
const elementLocale = computed(() => (isZhLocale.value ? zhCn : en));

// 平台 token（src/style.css）→ element 的 CSS 变量。
// 主色/圆角/字号改的是 <html> 上的内联变量，读值函数不响应式，所以订阅外观版本号 +
// 暗色状态，用 post 刷新确保读到的是切换后的变量；暗色底盘仍交给上面的 dark 样式表。
const appearance = useAppearanceVersion();
watch([appearance, isDark], () => applyElementTheme(), {
  flush: 'post',
  immediate: true,
});

// v-loading 是 element 里少数"必须全局注册才能用"的能力（表格加载遮罩）。
// 其余组件保持按需显式 import；样式已在上面整包引入，无需再引单独样式。
const app = getCurrentInstance()?.appContext.app;
app?.use(ElLoading);
</script>

<template>
  <ElConfigProvider :locale="elementLocale">
    <RouterView />
    <QinToaster />
  </ElConfigProvider>
</template>
