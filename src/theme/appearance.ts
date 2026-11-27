import type { Ref } from 'vue';

import { onScopeDispose, ref } from 'vue';

/**
 * 外观版本号：`<html>` 上的 `style` / `class` 一变就自增。
 *
 * 为什么需要它：库主题层（`src/theme/*`）读的是 `src/style.css` 的 CSS 变量，而
 * 这些变量不是在 `style.css` 里写死的，而是由 setting store 的 `applyStaticAppearance()`
 * 在运行时写到 `document.documentElement.style` 上（主色 / 圆角 / 字号），暗色再靠
 * `html.dark` 覆盖一批变量。所以"用户改了主色"这件事对读值函数是不可见的——
 * `getComputedStyle` 不是响应式的。
 *
 * 原先 5 个产物的主题适配层只订阅了 `isDark`，于是改主色 / 圆角 / 字号后库组件不变色，
 * 必须切一次明暗才"顺带"刷新（vben 在 `50f4ede30` 修过同类问题）。
 *
 * 这里用 MutationObserver 监听 `<html>` 的 style/class 变化：不依赖 store 的具体字段，
 * 也不要求主题层反向 import store（`src/theme` 是产物侧模块，保持零 store 依赖）。
 * 同一次外观变更通常连写多个变量，用微任务合并成一次自增，避免重复重算。
 */
export function useAppearanceVersion(): Readonly<Ref<number>> {
  const version = ref(0);

  if (typeof document === 'undefined' || !document.documentElement) {
    return version;
  }

  let scheduled = false;
  const bump = () => {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      version.value += 1;
    });
  };

  const observer = new MutationObserver(bump);
  observer.observe(document.documentElement, {
    attributeFilter: ['class', 'style'],
    attributes: true,
  });

  onScopeDispose(() => {
    observer.disconnect();
  });

  return version;
}
