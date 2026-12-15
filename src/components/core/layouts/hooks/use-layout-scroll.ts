import type { Ref } from 'vue';

import { nextTick, ref, useTemplateRef, watch } from 'vue';

interface LayoutScrollOptions {
  headerAuto: Readonly<Ref<boolean>>;
  headerAutoScroll: Readonly<Ref<boolean>>;
  headerFixed: Readonly<Ref<boolean>>;
  headerHeight: () => number;
  isFullContent: Readonly<Ref<boolean>>;
  /** 当前打开的页签路径，用于清理已关闭页签的滚动位置缓存。 */
  openPaths: () => readonly string[];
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
    // 必须读「当前布局真正在滚动的元素」：非 fixed 顶栏时是 layoutScroller，
    // 用 contentScroller 会拿到陈旧基准（甚至 undefined），换页后一滚动就误隐顶栏。
    lastContentScrollTop.value = getActiveScrollElement()?.scrollTop ?? 0;
  }

  /** 只保留仍打开的页签的滚动位置，避免 Map 随访问过的页面无界增长。 */
  function pruneScrollPositions() {
    const alive = new Set(options.openPaths());
    for (const key of scrollPositions.keys()) {
      if (!alive.has(key)) scrollPositions.delete(key);
    }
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

    const scrollTop = getActiveScrollElement()?.scrollTop ?? 0;
    const headerHeight = options.headerHeight();
    if (scrollTop <= headerHeight) {
      headerHidden.value = false;
      return;
    }

    const revealBoundary = headerHidden.value ? 12 : headerHeight;
    headerHidden.value = event.clientY > revealBoundary;
  }

  watch(options.routePath, async (path, previousPath) => {
    pruneScrollPositions();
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
