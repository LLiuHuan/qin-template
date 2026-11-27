import { readonly, ref } from 'vue';

/**
 * 路由切换状态由守卫统一维护，布局层只负责读取。
 * 使用模块级响应式状态可以避免让纯界面状态进入持久化 Store。
 *
 * 除了"是否在加载"，这里还维护两个时间信息，用于避免遮罩闪烁：
 * - `startedAt`：本次导航开始的时刻，决定遮罩何时**该出现**（延迟展示）；
 * - `visible`：遮罩当前是否真的显示，出现后至少保持一段时间再消失。
 *
 * 只记录时间戳而不在这里 setTimeout，是为了让布局层在 `watch` 里统一管理
 * 定时器，组件卸载时能干净地清理。
 */
const navigationLoadingState = ref(false);
const navigationLoadingStartedAt = ref(0);
const loadedPaths = new Map<string, true>();
const MAX_LOADED_PATHS = 200;

function startNavigationLoading() {
  if (navigationLoadingState.value) return;
  navigationLoadingStartedAt.value = Date.now();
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
const navigationLoadingStartedAtReadonly = readonly(navigationLoadingStartedAt);

export {
  hasLoadedPath,
  markPathAsLoaded,
  navigationLoading,
  navigationLoadingStartedAtReadonly as navigationLoadingStartedAt,
  startNavigationLoading,
  stopNavigationLoading,
};
