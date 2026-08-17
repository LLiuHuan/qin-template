import { readonly, ref } from 'vue';

/**
 * 路由切换状态由守卫统一维护，布局层只负责读取。
 * 使用模块级响应式状态可以避免让纯界面状态进入持久化 Store。
 */
const navigationLoadingState = ref(false);

function startNavigationLoading() {
  navigationLoadingState.value = true;
}

function stopNavigationLoading() {
  navigationLoadingState.value = false;
}

const navigationLoading = readonly(navigationLoadingState);

export { navigationLoading, startNavigationLoading, stopNavigationLoading };
