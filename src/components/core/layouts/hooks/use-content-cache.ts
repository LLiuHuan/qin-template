import { ref, watch } from 'vue';

import type { Ref } from 'vue';

/** 页面缓存代次：页签被关闭时递增，保证重新打开拿到的是新实例。 */
export type ContentRetiredMap = Record<string, number>;

/**
 * 组装页面缓存键。
 *
 * 键里同时包含「代次」和「手动刷新版本」：
 * - 关闭页签后代次递增，重新打开同一地址不会命中上一次残留的缓存实例；
 * - 刷新当前页只递增刷新版本，不影响其他仍在打开的页签。
 */
export function buildContentCacheKey(
  path: string,
  retired: ContentRetiredMap,
  refresh: DataRefreshMap,
): string {
  return `${path}:${retired[path] ?? 0}:${refresh[path] ?? 0}`;
}

/** 每个地址独立维护手动刷新版本。 */
export type DataRefreshMap = Record<string, number>;

/**
 * 计算关闭页签后需要递增代次的地址。
 *
 * 只处理"上一轮还在、这一轮没了"的地址：仍在打开的页签不能被动到代次，
 * 否则当前页会瞬间重挂载。返回去重后的地址列表，避免同一次批量关闭重复递增。
 */
export function collectRetiredPaths(
  previousPaths: readonly string[],
  nextPaths: readonly string[],
): string[] {
  const nextSet = new Set(nextPaths);
  const retired: string[] = [];
  for (const path of previousPaths) {
    if (nextSet.has(path) || retired.includes(path)) continue;
    retired.push(path);
  }
  return retired;
}

interface UseContentCacheOptions {
  /** 当前打开页签的地址列表，顺序变化不影响判定。 */
  openPaths: Ref<readonly string[]>;
}

/**
 * 维护页面缓存的键状态。
 *
 * 选择「代次递增」而不是让 KeepAlive 直接驱逐缓存，原因有两个：
 * 1. Vue 的 `KeepAlive` 只支持按组件名 include/exclude，而缓存的粒度是
 *    「地址 + 刷新版本」。同名组件可能对应多个地址，按名字驱逐会误伤。
 * 2. 代次递增只改变后续查找用到的键，不需要引入 v-show 多实例渲染，
 *    也就不会影响现有的过渡动画、iframe 常驻和滚动恢复逻辑。
 * 残留的旧缓存条目由 `KeepAlive` 的 `:max` 上限兜底回收。
 */
export function useContentCache({ openPaths }: UseContentCacheOptions) {
  /** 关闭过的地址到代次的映射；同一地址多次关闭只保留最新代次。 */
  const retired = ref<ContentRetiredMap>({});
  /** 每个地址手动刷新的版本号。 */
  const refreshKeys = ref<DataRefreshMap>({});
  let generation = 0;

  watch(
    // 复制一份，避免调用方原地修改数组导致比较失真。
    () => [...openPaths.value],
    (nextPaths, previousPaths) => {
      for (const path of collectRetiredPaths(previousPaths ?? [], nextPaths)) {
        generation += 1;
        retired.value[path] = generation;
      }
    },
    { flush: 'sync' },
  );

  function cacheKeyFor(path: string): string {
    return buildContentCacheKey(path, retired.value, refreshKeys.value);
  }

  /** 递增指定地址的刷新版本，用于"刷新当前页"。 */
  function refresh(path: string): void {
    refreshKeys.value[path] = (refreshKeys.value[path] ?? 0) + 1;
  }

  return { cacheKeyFor, refresh };
}
