import { computed } from 'vue';

import type { LayoutOptionsType } from '@/utils/preference';
import { LayoutOptions } from '@/utils/preference';

const SIDEBAR_LAYOUTS = new Set<LayoutOptionsType>([
  LayoutOptions.Left,
  LayoutOptions.LeftDual,
  LayoutOptions.TopLeft,
  LayoutOptions.MixTopLeft,
  LayoutOptions.MixTopLeftDual,
]);
const DUAL_SIDEBAR_LAYOUTS = new Set<LayoutOptionsType>([
  LayoutOptions.LeftDual,
  LayoutOptions.MixTopLeftDual,
]);
const TOP_MENU_LAYOUTS = new Set<LayoutOptionsType>([
  LayoutOptions.Top,
  LayoutOptions.MixTopLeft,
  LayoutOptions.MixTopLeftDual,
]);
const BREADCRUMB_LAYOUTS = new Set<LayoutOptionsType>([
  LayoutOptions.Left,
  LayoutOptions.LeftDual,
  LayoutOptions.TopLeft,
]);

/**
 * 偏好设置使用的布局能力矩阵。
 *
 * 这里描述的是某项配置在当前布局中能否产生可见效果，避免各设置面板分别
 * 维护枚举并逐渐出现不一致。
 */
export function useLayoutCapabilities(layout: () => LayoutOptionsType) {
  const currentLayout = computed(layout);
  const isFullContent = computed(
    () => currentLayout.value === LayoutOptions.Full,
  );
  const hasSidebar = computed(() => SIDEBAR_LAYOUTS.has(currentLayout.value));
  const hasDualSidebar = computed(() =>
    DUAL_SIDEBAR_LAYOUTS.has(currentLayout.value),
  );
  const hasStandardSidebar = computed(
    () => hasSidebar.value && !hasDualSidebar.value,
  );
  const hasTopMenu = computed(() => TOP_MENU_LAYOUTS.has(currentLayout.value));
  const hasBreadcrumb = computed(() =>
    BREADCRUMB_LAYOUTS.has(currentLayout.value),
  );

  return {
    hasBreadcrumb,
    hasDualSidebar,
    hasSidebar,
    hasStandardSidebar,
    hasTopMenu,
    isFullContent,
  };
}
