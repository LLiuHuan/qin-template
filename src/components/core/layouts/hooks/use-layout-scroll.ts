import type { Ref } from 'vue';

import { nextTick, ref, useTemplateRef, watch } from 'vue';

interface LayoutScrollOptions {
  headerAuto: Readonly<Ref<boolean>>;
  headerAutoScroll: Readonly<Ref<boolean>>;
  headerFixed: Readonly<Ref<boolean>>;
  headerHeight: () => number;
  isFullContent: Readonly<Ref<boolean>>;
  routePath: () => string;
}

/**
 * 管理布局滚动容器、顶栏自动显隐、回到顶部状态和路由滚动位置。
 *
 * 这些状态彼此依赖但与菜单结构无关，独立后可以避免布局入口继续膨胀。
 */
export function useLayoutScroll(options: LayoutScrollOptions) {
  const contentScroller = useTemplateRef<HTMLElement>('contentScroller');
  const layoutScroller = useTemplateRef<HTMLElement>('layoutScroller');
  const headerHidden = ref(false);
  const backTopVisible = ref(false);
  const lastContentScrollTop = ref(0);
  const scrollPositions = new Map<string, number>();
  let lastPointerY = 0;

  function getActiveScrollElement() {
    return options.isFullContent.value || !options.headerFixed.value
      ? layoutScroller.value
      : contentScroller.value;
  }

  function updateBackTopVisibility(scroller: HTMLElement) {
    backTopVisible.value = scroller.scrollTop > 200;
  }

  /** 路由或模式变化后恢复顶栏，避免新页面继承上一页的隐藏状态。 */
  function resetHeaderVisibility() {
    headerHidden.value = false;
    lastContentScrollTop.value = contentScroller.value?.scrollTop ?? 0;
  }

  /** 向下滚动隐藏顶栏，向上滚动立即恢复，页面顶部始终保持显示。 */
  function handleContentScroll(event: Event) {
    const target = event.currentTarget as HTMLElement;
    const scrollTop = target.scrollTop;
    const headerHeight = options.headerHeight();
    updateBackTopVisibility(target);

    if (scrollTop <= headerHeight) {
      headerHidden.value = false;
    } else if (options.headerAutoScroll.value) {
      const distance = scrollTop - lastContentScrollTop.value;
      if (distance > 2) headerHidden.value = true;
      if (distance < -2) headerHidden.value = false;
    } else if (options.headerAuto.value) {
      headerHidden.value = lastPointerY > headerHeight;
    }

    lastContentScrollTop.value = scrollTop;
  }

  function handleLayoutScroll(event: Event) {
    if (options.headerFixed.value && !options.isFullContent.value) return;
    updateBackTopVisibility(event.currentTarget as HTMLElement);
  }

  function scrollToTop() {
    getActiveScrollElement()?.scrollTo({ behavior: 'smooth', top: 0 });
  }

  /** 鼠标靠近窗口顶部时重新唤出自动隐藏的顶栏。 */
  function handleLayoutPointerMove(event: MouseEvent) {
    lastPointerY = event.clientY;
    if (!options.headerAuto.value) return;

    const scrollTop = contentScroller.value?.scrollTop ?? 0;
    const headerHeight = options.headerHeight();
    if (scrollTop <= headerHeight) {
      headerHidden.value = false;
      return;
    }

    const revealBoundary = headerHidden.value ? 12 : headerHeight;
    headerHidden.value = event.clientY > revealBoundary;
  }

  watch(options.routePath, async (path, previousPath) => {
    const previousScroller = getActiveScrollElement();
    if (previousPath && previousScroller) {
      scrollPositions.set(previousPath, previousScroller.scrollTop);
    }
    resetHeaderVisibility();
    await nextTick();
    const currentScroller = getActiveScrollElement();
    if (currentScroller) {
      currentScroller.scrollTop = scrollPositions.get(path) ?? 0;
      updateBackTopVisibility(currentScroller);
    }
  });

  return {
    backTopVisible,
    handleContentScroll,
    handleLayoutPointerMove,
    handleLayoutScroll,
    headerHidden,
    resetHeaderVisibility,
    scrollToTop,
  };
}
