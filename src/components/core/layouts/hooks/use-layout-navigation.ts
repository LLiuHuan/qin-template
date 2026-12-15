import type { Ref } from 'vue';

import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import type { FrameworkMenu } from '../menu';
import type { QinLayoutEmit } from '../qin-layout/types';
import type { LayoutOptionsType } from '@/utils/preference';
import { LayoutOptions } from '@/utils/preference';
import {
  findMenuByPath,
  findTopMenuByPath,
  normalizeMenus,
  pickNavigableMenu,
  resolveActiveMenuContext,
} from './layout-menu';

interface LayoutNavigationProps {
  menus: FrameworkMenu[];
  sideCollapseWidth: number;
  sidebarAutoActivateChild: boolean;
  sidebarCollapsed: boolean;
  sidebarCollapsedShowTitle: boolean;
  sidebarExpandOnHover: boolean;
  sidebarExtraCollapsed: boolean;
  sidebarExtraCollapsedWidth: number;
  sidebarExtraFixed: boolean;
  sidebarMixedCollapsed: boolean;
  sidebarWidth: number;
}

interface LayoutNavigationMode {
  currentLayout: Readonly<Ref<LayoutOptionsType>>;
  hasRail: Readonly<Ref<boolean>>;
  hasSidebar: Readonly<Ref<boolean>>;
  hasTopMenu: Readonly<Ref<boolean>>;
  isHeaderMixedNav: Readonly<Ref<boolean>>;
  isHeaderNav: Readonly<Ref<boolean>>;
  isHeaderSidebarNav: Readonly<Ref<boolean>>;
  isMixedNav: Readonly<Ref<boolean>>;
  isSidebarMixedNav: Readonly<Ref<boolean>>;
  resolvedIsMobile: Readonly<Ref<boolean>>;
}

/** 双列悬浮菜单的淡出时长，与 qin-sidebar 上的 `duration-200` 保持一致。 */
const DUAL_EXTRA_FADE_MS = 200;

/**
 * 统一管理六种布局共享的菜单派生状态和侧栏瞬时交互。
 *
 * 布局组件只负责结构编排；菜单切换、双列固定、悬浮延时和外链导航都在
 * 这里保持同一套行为，避免不同布局逐渐产生交互差异。
 */
export function useLayoutNavigation(
  props: LayoutNavigationProps,
  mode: LayoutNavigationMode,
  emit: QinLayoutEmit,
) {
  const route = useRoute();
  const router = useRouter();
  const sidebarCollapsed = ref(props.sidebarCollapsed);
  const sidebarExtraCollapsed = ref(props.sidebarExtraCollapsed);
  const sidebarExtraFixed = ref(props.sidebarExtraFixed);
  const sidebarMixedCollapsed = ref(props.sidebarMixedCollapsed);
  const mobileMenuOpen = ref(false);
  const activeTopMenuPath = ref('');
  const activeRailMenuPath = ref('');
  const sidebarHoverExpanded = ref(false);
  const dualExtraOpen = ref(props.sidebarExtraFixed);
  // 一级菜单 → 上次访问的子菜单。自动激活子菜单时优先用它回到上次的位置，
  // 没有记忆时才落到第一个子项（首次点开某个一级菜单）。
  const lastActiveMenuByTop = new Map<string, string>();
  // 收起动画期间冻结第二列的分组内容，避免淡出中文字跳变（见 releaseDualExtraContext）。
  const dualExtraFrozen = ref(false);
  const frozenSidebarMenus = ref<FrameworkMenu[]>([]);
  const frozenExtraSidebarTitle = ref<string | undefined>(undefined);
  let sidebarHoverTimer: ReturnType<typeof setTimeout> | undefined;
  let dualExtraCloseTimer: ReturnType<typeof setTimeout> | undefined;
  let dualExtraRestoreTimer: ReturnType<typeof setTimeout> | undefined;

  const resolvedMenus = computed(() => normalizeMenus(props.menus));
  const activeMenuPath = computed(
    () => (route.meta.activePath as string | undefined) ?? route.path,
  );
  const currentTopMenu = computed(() => {
    const path = activeTopMenuPath.value || resolvedMenus.value[0]?.path;
    return resolvedMenus.value.find((item) => item.path === path);
  });
  const railMenus = computed(() =>
    mode.isHeaderMixedNav.value
      ? (currentTopMenu.value?.children ?? [])
      : resolvedMenus.value,
  );
  const currentRailMenu = computed(() =>
    railMenus.value.find((item) => item.path === activeRailMenuPath.value),
  );
  const extraSidebarTitle = computed(() =>
    mode.isHeaderMixedNav.value
      ? currentRailMenu.value?.name
      : currentTopMenu.value?.name,
  );
  const resolvedRailActivePath = computed(() =>
    mode.isHeaderMixedNav.value
      ? activeRailMenuPath.value
      : activeTopMenuPath.value,
  );
  const shouldSplitHeaderMenus = computed(
    () =>
      (mode.isMixedNav.value || mode.isHeaderMixedNav.value) &&
      !mode.resolvedIsMobile.value,
  );
  const headerMenus = computed(() => {
    if (!mode.hasTopMenu.value) return [];
    if (!shouldSplitHeaderMenus.value) return resolvedMenus.value;

    return resolvedMenus.value.map((menu) => ({
      ...menu,
      children: undefined,
    }));
  });
  const sidebarMenus = computed(() => {
    if (!mode.hasSidebar.value || mode.isHeaderNav.value) return [];
    if (
      mode.resolvedIsMobile.value ||
      mode.currentLayout.value === LayoutOptions.Left ||
      mode.isHeaderSidebarNav.value
    ) {
      return resolvedMenus.value;
    }
    if (mode.isMixedNav.value) {
      return currentTopMenu.value?.children ?? [];
    }
    if (mode.isHeaderMixedNav.value) {
      return currentRailMenu.value?.children ?? [];
    }
    return mode.isSidebarMixedNav.value
      ? (currentTopMenu.value?.children ?? [])
      : [];
  });
  const displayedSidebarMenus = computed(() =>
    dualExtraFrozen.value ? frozenSidebarMenus.value : sidebarMenus.value,
  );
  const displayedExtraSidebarTitle = computed(() =>
    dualExtraFrozen.value
      ? frozenExtraSidebarTitle.value
      : extraSidebarTitle.value,
  );
  const shouldRenderSidebar = computed(
    () =>
      mode.hasSidebar.value &&
      (mode.resolvedIsMobile.value ||
        (!mode.isMixedNav.value && !mode.hasRail.value) ||
        sidebarMenus.value.length > 0),
  );
  const sidebarVisualCollapsed = computed(
    () =>
      (mode.hasRail.value
        ? sidebarExtraFixed.value && sidebarExtraCollapsed.value
        : sidebarCollapsed.value) &&
      !(props.sidebarExpandOnHover && sidebarHoverExpanded.value),
  );
  const dualExtraFloating = computed(
    () => mode.hasRail.value && !sidebarExtraFixed.value,
  );
  const dualExtraVisible = computed(
    () => sidebarExtraFixed.value || dualExtraOpen.value,
  );
  const desktopSidebarWidth = computed(() =>
    sidebarVisualCollapsed.value
      ? mode.hasRail.value
        ? Math.max(
            props.sidebarExtraCollapsedWidth,
            props.sidebarCollapsedShowTitle ? 64 : 0,
          )
        : Math.max(
            props.sideCollapseWidth,
            props.sidebarCollapsedShowTitle ? 64 : 0,
          )
      : props.sidebarWidth,
  );
  // 顶部通栏 + 侧边导航布局中，Logo 属于 Header，不应跟随下方侧栏折叠。
  const headerSidebarWidth = computed(() => props.sidebarWidth);

  function clearSidebarHoverTimer() {
    if (sidebarHoverTimer) clearTimeout(sidebarHoverTimer);
    sidebarHoverTimer = undefined;
  }

  function clearDualExtraCloseTimer() {
    if (dualExtraCloseTimer) clearTimeout(dualExtraCloseTimer);
    dualExtraCloseTimer = undefined;
  }

  function clearDualExtraRestoreTimer() {
    if (dualExtraRestoreTimer) clearTimeout(dualExtraRestoreTimer);
    dualExtraRestoreTimer = undefined;
  }

  /** 冻结第二列当前展示的分组，让收起动画不换内容。 */
  function freezeDualExtraContext() {
    frozenSidebarMenus.value = sidebarMenus.value;
    frozenExtraSidebarTitle.value = extraSidebarTitle.value;
    dualExtraFrozen.value = true;
  }

  function releaseDualExtraContext() {
    clearDualExtraRestoreTimer();
    if (!dualExtraFrozen.value) return;
    dualExtraFrozen.value = false;
    frozenSidebarMenus.value = [];
    frozenExtraSidebarTitle.value = undefined;
  }

  /**
   * 根据当前路由恢复菜单上下文。
   *
   * 菜单外页面（个人中心、异常页等 `isHide` 路由）不在一级菜单里，此时必须
   * **保留上一次命中的上下文**：回落到第一个菜单会把侧栏切到无关分组，
   * 若第一个菜单恰好没有子项还会整列消失。
   */
  function restoreActiveMenuContext() {
    const context = resolveActiveMenuContext(
      resolvedMenus.value,
      activeMenuPath.value,
      activeTopMenuPath.value,
      activeRailMenuPath.value,
      mode.isHeaderMixedNav.value,
    );
    activeTopMenuPath.value = context.topPath;
    if (mode.isHeaderMixedNav.value) {
      activeRailMenuPath.value = context.railPath;
    }
  }

  async function handleMenuSelect(
    path: string,
    closeDualExtra = true,
    activateChild = false,
  ) {
    const menu = findMenuByPath(resolvedMenus.value, path);
    if (!menu) return;

    // 目录点击只负责展开或切换菜单上下文，不能隐式改变当前页面。
    // 仅在用户明确开启“自动激活子菜单”时才解析到首个叶子节点。
    // 例外：目录与它的默认页同地址时，该地址本身就是这个目录的首页。
    if (menu.children?.length && !activateChild) return;
    const target = activateChild ? pickNavigableMenu(menu) : menu;
    emit('menuSelect', target);
    mobileMenuOpen.value = false;
    if (closeDualExtra && dualExtraFloating.value) {
      dualExtraOpen.value = false;
    }

    if (/^https?:\/\//u.test(target.path)) {
      globalThis.open(
        target.path,
        target.openInNewWindow === false ? '_self' : '_blank',
        'noopener,noreferrer',
      );
      return;
    }

    await router.push({ path: target.path, query: target.query });
  }

  async function handleTopMenuSelect(path: string) {
    // 这里要的是一级菜单节点本身（需要它的 children 决定第二列内容），
    // 不能用 findMenuByPath 的"最具体节点"，否则目录默认页会把目录顶掉。
    const menu = findTopMenuByPath(resolvedMenus.value, path);
    if (!menu) return;

    // 点击一级菜单下拉面板里的子项：path 指向的不是这个一级菜单自身，
    // 直接按最具体节点导航，不能再当成"点击目录"吞掉。
    if (menu.path !== path) {
      await handleMenuSelect(path, false);
      return;
    }

    if (/^https?:\/\//u.test(menu.path) && menu.openInNewWindow !== false) {
      await handleMenuSelect(menu.path, false);
      return;
    }

    activeTopMenuPath.value = menu.path;
    if (mode.isHeaderMixedNav.value) {
      const activeRailMenu = findTopMenuByPath(
        menu.children ?? [],
        activeMenuPath.value,
      );
      activeRailMenuPath.value = activeRailMenu?.path ?? '';
      dualExtraOpen.value = Boolean(activeRailMenu?.children?.length);
    }
    if (!shouldSplitHeaderMenus.value || !menu.children?.length) {
      await handleMenuSelect(menu.path, false);
      return;
    }

    // 有记忆就回到上次访问的子菜单，没有记忆（首次点开这一组）才用默认的第一个子项。
    if (props.sidebarAutoActivateChild) {
      const rememberedPath = lastActiveMenuByTop.get(menu.path);
      const rememberedMenu = rememberedPath
        ? findMenuByPath(menu.children, rememberedPath)
        : undefined;
      await handleMenuSelect(rememberedMenu?.path ?? menu.path, false, true);
    }
  }

  function handleRailSelect(menu: FrameworkMenu) {
    // 选中第一列菜单会自行确定上下文，立刻放行冻结的分组内容。
    releaseDualExtraContext();
    if (mode.isHeaderMixedNav.value) {
      activeRailMenuPath.value = menu.path;
    } else {
      activeTopMenuPath.value = menu.path;
    }
    // 叶子项没有第二列内容，必须收起此前打开的浮动菜单，避免残留上一分组。
    const hasChildren = Boolean(menu.children?.length);
    dualExtraOpen.value = hasChildren;

    if (!hasChildren) {
      void handleMenuSelect(menu.path, false);
    } else if (props.sidebarAutoActivateChild) {
      void handleMenuSelect(menu.path, false, true);
    }
  }

  function toggleMenu() {
    if (mode.resolvedIsMobile.value) {
      mobileMenuOpen.value = !mobileMenuOpen.value;
      return;
    }
    sidebarCollapsed.value = !sidebarCollapsed.value;
    emit('update:sidebarCollapsed', sidebarCollapsed.value);
  }

  function toggleExtraMenu() {
    sidebarExtraCollapsed.value = !sidebarExtraCollapsed.value;
    emit('update:sidebarExtraCollapsed', sidebarExtraCollapsed.value);
  }

  function toggleExtraFixed() {
    sidebarExtraFixed.value = !sidebarExtraFixed.value;
    dualExtraOpen.value = true;
    emit('update:sidebarExtraFixed', sidebarExtraFixed.value);
  }

  function handleMixedCollapsedUpdate(collapsed: boolean) {
    sidebarMixedCollapsed.value = collapsed;
    emit('update:sidebarMixedCollapsed', collapsed);
  }

  function handleSidebarEnter() {
    if (mode.hasRail.value) {
      clearDualExtraCloseTimer();
      return;
    }
    if (!props.sidebarExpandOnHover || !sidebarCollapsed.value) return;
    clearSidebarHoverTimer();
    sidebarHoverTimer = setTimeout(() => {
      sidebarHoverExpanded.value = true;
      sidebarHoverTimer = undefined;
    }, 80);
  }

  function handleSidebarLeave() {
    if (mode.hasRail.value && !sidebarExtraFixed.value) {
      scheduleDualExtraClose();
      return;
    }
    clearSidebarHoverTimer();
    sidebarHoverExpanded.value = false;
  }

  function handleRailMenuEnter(menu: FrameworkMenu) {
    clearDualExtraCloseTimer();
    if (sidebarExtraFixed.value) return;
    if (!menu.children?.length) {
      dualExtraOpen.value = false;
      return;
    }

    if (mode.isHeaderMixedNav.value) {
      activeRailMenuPath.value = menu.path;
    } else {
      activeTopMenuPath.value = menu.path;
    }
    dualExtraOpen.value = true;
  }

  function scheduleDualExtraClose() {
    if (sidebarExtraFixed.value) return;
    clearDualExtraCloseTimer();
    dualExtraCloseTimer = setTimeout(() => {
      // 混合双列只收起第二列，不回位第一列的选中态：鼠标移出后仍停留在用户
      // 当前选择的分组上，不要自动跳回"已打开页面"所属的分组。
      freezeDualExtraContext();
      dualExtraOpen.value = false;
      // 双列菜单的第一列本身就是分组选择器，移出后要回到当前页面所在分组，
      // 否则第一列高亮与右侧内容对不上（混合双列的第二列只是预览，故不回位）。
      if (mode.isSidebarMixedNav.value) restoreActiveMenuContext();
      clearDualExtraRestoreTimer();
      dualExtraRestoreTimer = setTimeout(() => {
        dualExtraRestoreTimer = undefined;
        releaseDualExtraContext();
      }, DUAL_EXTRA_FADE_MS);
      dualExtraCloseTimer = undefined;
    }, 140);
  }

  function resetTransientNavigation() {
    mobileMenuOpen.value = false;
    sidebarHoverExpanded.value = false;
    dualExtraOpen.value = sidebarExtraFixed.value;
    clearSidebarHoverTimer();
    clearDualExtraCloseTimer();
    releaseDualExtraContext();
  }

  watch(
    [resolvedMenus, activeMenuPath, mode.isHeaderMixedNav],
    () => {
      const topMenu = findTopMenuByPath(
        resolvedMenus.value,
        activeMenuPath.value,
      );
      if (topMenu && activeMenuPath.value !== topMenu.path) {
        lastActiveMenuByTop.set(topMenu.path, activeMenuPath.value);
      }
      // 菜单外页面（个人中心、异常页等）不改变当前菜单上下文，
      // 由 restoreActiveMenuContext 保留上一次命中的分组。
      restoreActiveMenuContext();
    },
    { immediate: true },
  );

  // 悬浮菜单重新打开时立刻解冻，展示新悬浮的分组内容。
  watch(dualExtraOpen, (open) => {
    if (open) releaseDualExtraContext();
  });

  watch(
    mode.resolvedIsMobile,
    () => {
      mobileMenuOpen.value = false;
    },
    { immediate: true },
  );
  watch(
    () => props.sidebarCollapsed,
    (value) => (sidebarCollapsed.value = value),
  );
  watch(
    () => props.sidebarExtraCollapsed,
    (value) => (sidebarExtraCollapsed.value = value),
  );
  watch(
    () => props.sidebarExtraFixed,
    (value) => {
      sidebarExtraFixed.value = value;
      if (value) dualExtraOpen.value = true;
    },
  );
  watch(
    () => props.sidebarMixedCollapsed,
    (value) => (sidebarMixedCollapsed.value = value),
  );

  onBeforeUnmount(() => {
    clearSidebarHoverTimer();
    clearDualExtraCloseTimer();
    releaseDualExtraContext();
  });

  return {
    activeMenuPath,
    activeTopMenuPath,
    currentTopMenu,
    desktopSidebarWidth,
    displayedExtraSidebarTitle,
    displayedSidebarMenus,
    dualExtraFloating,
    dualExtraVisible,
    extraSidebarTitle,
    handleMenuSelect,
    handleMixedCollapsedUpdate,
    handleRailMenuEnter,
    handleRailSelect,
    handleSidebarEnter,
    handleSidebarLeave,
    handleTopMenuSelect,
    headerMenus,
    headerSidebarWidth,
    mobileMenuOpen,
    railMenus,
    resetTransientNavigation,
    resolvedMenus,
    resolvedRailActivePath,
    scheduleDualExtraClose,
    shouldRenderSidebar,
    sidebarCollapsed,
    sidebarExtraCollapsed,
    sidebarExtraFixed,
    sidebarHoverExpanded,
    sidebarMenus,
    sidebarMixedCollapsed,
    sidebarVisualCollapsed,
    toggleExtraFixed,
    toggleExtraMenu,
    toggleMenu,
  };
}
