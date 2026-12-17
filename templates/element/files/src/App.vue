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

<style>
/*
 * 主色实心按钮的底色已由 --el-color-primary 跟随主题色，但文字被 element 写死成
 * --el-color-white；橙黄、淡黄这类浅主色下白字对比度不足。这里改接外壳的
 * --primary-foreground（setting store 按主色亮度派生的白或深灰），hover / active /
 * disabled 各态同步。排除 is-plain / is-text / is-link / is-dashed：它们本来就用主色
 * 文字配浅色底，不能被实心按钮的前景色覆盖。
 */
.el-button.el-button--primary:not(.is-plain):not(.is-text):not(.is-link):not(
    .is-dashed
  ) {
  --el-button-text-color: var(--primary-foreground);
  --el-button-hover-text-color: var(--primary-foreground);
  --el-button-active-text-color: var(--primary-foreground);
  --el-button-disabled-text-color: var(--primary-foreground);
}
</style>
