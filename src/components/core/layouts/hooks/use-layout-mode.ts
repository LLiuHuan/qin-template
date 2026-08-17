import { computed } from 'vue';
import { useWindowSize } from '@vueuse/core';

import type { HeaderModeType, LayoutOptionsType } from '@/utils/preference';
import { LayoutOptions } from '@/utils/preference';

interface LayoutModeOptions {
  headerEnable: boolean;
  headerHidden: boolean;
  headerMode: HeaderModeType;
  isMobile?: boolean;
  layout: LayoutOptionsType;
  mobileBreakpoint: number;
  sidebarEnable: boolean;
  sidebarHidden: boolean;
  footerEnable: boolean;
}

/**
 * 统一推导布局模式能力。
 *
 * 组件模板只消费“是否显示顶栏/侧栏/双列”等结果，不再自行重复组合布局枚举。
 */
export function useLayoutMode(props: LayoutModeOptions) {
  const { width } = useWindowSize();
  const isMobile = computed(
    () => props.isMobile ?? width.value < props.mobileBreakpoint,
  );
  const layout = computed(() =>
    isMobile.value && props.layout !== LayoutOptions.Full
      ? LayoutOptions.Left
      : props.layout,
  );

  const isFullContent = computed(() => layout.value === LayoutOptions.Full);
  const isHeaderNav = computed(() => layout.value === LayoutOptions.Top);
  const isHeaderSidebarNav = computed(
    () => layout.value === LayoutOptions.TopLeft,
  );
  const isMixedNav = computed(() => layout.value === LayoutOptions.MixTopLeft);
  const isSidebarMixedNav = computed(
    () => layout.value === LayoutOptions.LeftDual,
  );
  const isHeaderMixedNav = computed(
    () => layout.value === LayoutOptions.MixTopLeftDual,
  );
  const hasRail = computed(
    () => isSidebarMixedNav.value || isHeaderMixedNav.value,
  );
  const hasTopMenu = computed(
    () => isHeaderNav.value || isMixedNav.value || isHeaderMixedNav.value,
  );
  const hasSidebar = computed(
    () =>
      !isFullContent.value &&
      props.sidebarEnable &&
      !props.sidebarHidden &&
      !isHeaderNav.value,
  );
  const isSideContainedLayout = computed(
    () =>
      !isMobile.value &&
      (layout.value === LayoutOptions.Left || isSidebarMixedNav.value),
  );
  const showHeader = computed(
    () => props.headerEnable && !props.headerHidden && !isFullContent.value,
  );
  const showFooter = computed(() => props.footerEnable && !isFullContent.value);
  const headerFixed = computed(() => props.headerMode !== 'static');
  const headerAuto = computed(
    () => showHeader.value && props.headerMode === 'auto',
  );
  const headerAutoScroll = computed(
    () => showHeader.value && props.headerMode === 'auto-scroll',
  );

  return {
    currentLayout: layout,
    hasRail,
    hasSidebar,
    hasTopMenu,
    headerAuto,
    headerAutoScroll,
    headerFixed,
    isFullContent,
    isHeaderMixedNav,
    isHeaderNav,
    isHeaderSidebarNav,
    isMixedNav,
    isSideContainedLayout,
    isSidebarMixedNav,
    resolvedIsMobile: isMobile,
    showFooter,
    showHeader,
  };
}
