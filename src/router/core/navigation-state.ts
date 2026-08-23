import { readonly, ref } from 'vue';

/**
 * 路由切换状态由守卫统一维护，布局层只负责读取。
 * 使用模块级响应式状态可以避免让纯界面状态进入持久化 Store。
 */
const navigationLoadingState = ref(false);
const loadedPaths = new Map<string, true>();
const MAX_LOADED_PATHS = 200;

function startNavigationLoading() {
  navigationLoadingState.value = true;
}

function stopNavigationLoading() {
  navigationLoadingState.value = false;
}

function hasLoadedPath(path: string): boolean {
  return loadedPaths.has(path);
}

/** 路径级 LRU，避免动态参数页面共用 route.meta，也限制长期运行的内存占用。 */
function markPathAsLoaded(path: string): void {
  loadedPaths.delete(path);
  loadedPaths.set(path, true);
  if (loadedPaths.size <= MAX_LOADED_PATHS) return;
  const oldestPath = loadedPaths.keys().next().value;
  if (oldestPath) loadedPaths.delete(oldestPath);
}

const navigationLoading = readonly(navigationLoadingState);

export {
  hasLoadedPath,
  markPathAsLoaded,
  navigationLoading,
  startNavigationLoading,
  stopNavigationLoading,
};
