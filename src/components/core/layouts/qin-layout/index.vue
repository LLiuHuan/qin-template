<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { RouterView, useRoute } from 'vue-router';

import type { QinLayoutEmits, QinLayoutProps } from './types';
import { confirmPageLeave } from '@/composables/use-page-leave-guard';
import {
  BreadcrumbDefaults,
  ContentDefaults,
  FooterDefaults,
  HeaderDefaults,
  LayoutOptions,
  SidebarDefaults,
  TabbarDefaults,
  ThemeModeOptions,
  TransitionDefaults,
} from '@/utils/preference';
import { useTabbarStore } from '@/store/modules/tabbar';
import { QinContent } from '../qin-content';
import { QinFooter } from '../qin-footer';
import { QinHeader } from '../qin-header';
import { QinSidebar } from '../qin-sidebar';
import LayoutBreadcrumb from '../components/layout-breadcrumb.vue';
import LayoutBackTop from '../components/layout-back-top.vue';
import LayoutContentView from '../components/layout-content-view.vue';
import LayoutDualSidebarActions from '../components/layout-dual-sidebar-actions.vue';
import LayoutMenu from '../components/layout-menu.vue';
import LayoutMobileDrawer from '../components/layout-mobile-drawer.vue';
import LayoutRail from '../components/layout-rail.vue';
import LayoutTabbar from '../components/layout-tabbar.vue';
import { useContentCache } from '../hooks/use-content-cache';
import { useMaximizeEscape } from '../hooks/use-maximize-escape';
import { useLayoutNavigation } from '../hooks/use-layout-navigation';
import { useLayoutScroll } from '../hooks/use-layout-scroll';
import { useLayoutMode } from '../hooks/use-layout-mode';

defineOptions({ name: 'QinLayout' });

const props = withDefaults(defineProps<QinLayoutProps>(), {
  menus: () => [],
  layout: LayoutOptions.Left,
  mobileBreakpoint: 768,
  isMobile: undefined,
  title: 'Qin Admin',
  logoSrc: undefined,
  logoSrcDark: undefined,
  headerHeight: HeaderDefaults.height,
  headerHidden: HeaderDefaults.hidden,
  headerEnable: HeaderDefaults.enable,
  headerMode: HeaderDefaults.mode,
  headerMenuAlign: HeaderDefaults.menuAlign,
  headerTheme: ThemeModeOptions.Light,
  headerToggleSidebarButton: true,
  breadcrumbEnable: BreadcrumbDefaults.enable,
  breadcrumbHideOnlyOne: BreadcrumbDefaults.hideOnlyOne,
  breadcrumbShowHome: BreadcrumbDefaults.showHome,
  breadcrumbShowIcon: BreadcrumbDefaults.showIcon,
  breadcrumbStyleType: BreadcrumbDefaults.styleType,
  sidebarTheme: ThemeModeOptions.Dark,
  sidebarThemeSub: ThemeModeOptions.Light,
  sidebarEnable: SidebarDefaults.enable,
  sidebarHidden: SidebarDefaults.hidden,
  sidebarCollapsed: SidebarDefaults.collapsed,
  sidebarExtraCollapsed: SidebarDefaults.extraCollapse,
  sidebarExtraCollapsedWidth: SidebarDefaults.extraCollapsedWidth,
  sidebarExtraFixed: SidebarDefaults.extraFixed,
  sidebarFixedButton: SidebarDefaults.fixedButton,
  sidebarCollapsedButton: SidebarDefaults.collapsedButton,
  sidebarCollapsedShowTitle: SidebarDefaults.collapsedShowTitle,
  sidebarDraggable: SidebarDefaults.draggable,
  sidebarExpandOnHover: SidebarDefaults.expandOnHover,
  sidebarWidth: SidebarDefaults.width,
  sidebarMixedWidth: SidebarDefaults.mixedWidth,
  sidebarMixedCollapsed: SidebarDefaults.mixedCollapse,
  sideCollapseWidth: SidebarDefaults.collapseWidth,
  navigationAccordion: true,
  navigationStyleType: 'rounded',
  sidebarAutoActivateChild: SidebarDefaults.autoActivateChild,
  contentCompact: ContentDefaults.compact,
  contentInert: false,
  contentCompactWidth: ContentDefaults.compactWidth,
  contentPadding: 16,
  contentPaddingBottom: ContentDefaults.paddingBottom,
  contentPaddingLeft: ContentDefaults.paddingLeft,
  contentPaddingRight: ContentDefaults.paddingRight,
  contentPaddingTop: ContentDefaults.paddingTop,
  transitionEnable: TransitionDefaults.enable,
  transitionLoading: TransitionDefaults.loading,
  transitionName: TransitionDefaults.name,
  tabbarEnable: TabbarDefaults.enable,
  tabbarDraggable: TabbarDefaults.draggable,
  tabbarHeight: TabbarDefaults.height,
  tabbarKeepAlive: TabbarDefaults.keepAlive,
  tabbarMaxCount: TabbarDefaults.maxCount,
  tabbarMiddleClickToClose: TabbarDefaults.middleClickToClose,
  tabbarPersist: TabbarDefaults.persist,
  tabbarShowIcon: TabbarDefaults.showIcon,
  tabbarShowMaximize: TabbarDefaults.showMaximize,
  tabbarShowMore: TabbarDefaults.showMore,
  tabbarShowRefresh: TabbarDefaults.showRefresh,
  tabbarStyleType: TabbarDefaults.styleType,
  tabbarVisitHistory: TabbarDefaults.visitHistory,
  tabbarWheelable: TabbarDefaults.wheelable,
  footerEnable: FooterDefaults.enable,
  footerFixed: FooterDefaults.fixed,
  footerCopyright: null,
  footerHeight: FooterDefaults.height,
  footerText: '',
});

const emit = defineEmits<QinLayoutEmits>();

const route = useRoute();
const contentMaximized = ref(false);
const mobileMenuWidth = computed(() =>
  Math.min(Math.max(props.sidebarWidth + 64, 300), 360),
);
/**
 * KeepAlive 缓存上限的保底值：偏好 `tabbar.maxCount` 的校验范围是 0~30，
 * 其中 0 表示页签数量不限（见 `TabbarDefaults.maxCount` 与 `validation.ts`）。
 * 缓存上限至少要覆盖"可同时打开的最大页签数"（30），否则页签开得比缓存多时最早的
 * 缓存会被静默淘汰，切回旧页签会重新挂载页面，表单、滚动位置和筛选条件全部丢失。
 * `maxCount` 为 0 表示页签数量不限，缓存不能用 30 兜底（开满 30 个页签后仍会
 * 淘汰活缓存），改为更宽的上限；`maxCount` 更大时跟随它。
 */
const CACHE_MAX_FLOOR = 30;
/** 「页签不限」时的缓存兜底：只防止无限缓存，不再限制正常使用。 */
const CACHE_MAX_UNLIMITED = 100;
/** 页面缓存实例上限，由页签数量偏好 `tabbar.maxCount` 驱动。 */
const contentCacheMax = computed(() => {
  const maxCount = props.tabbarMaxCount ?? 0;
  if (maxCount <= 0) return CACHE_MAX_UNLIMITED;
  return Math.max(CACHE_MAX_FLOOR, maxCount);
});
const tabbarStore = useTabbarStore();
const { tabs } = storeToRefs(tabbarStore);
/**
 * 页面缓存的键状态：关闭页签会让该地址的代次递增，重新打开时拿到新实例；
 * 刷新当前页只递增该地址的刷新版本，不影响其他缓存页。
 */
const openTabPaths = computed(() => tabs.value.map((tab) => tab.key));
const { cacheKeyFor, refresh: refreshContent } = useContentCache({
  openPaths: openTabPaths,
});
useMaximizeEscape({
  enabled: computed(() => contentMaximized.value),
  onEscape: () => {
    contentMaximized.value = false;
  },
});
const {
  currentLayout,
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
  resolvedIsMobile,
  showFooter,
  showHeader,
} = useLayoutMode(props);

const {
  activeMenuPath,
  activeTopMenuPath,
  currentTopMenu,
  desktopSidebarWidth,
  displayedExtraSidebarTitle,
  displayedSidebarMenus,
  dualExtraFloating,
  dualExtraVisible,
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
  sidebarMixedCollapsed,
  sidebarVisualCollapsed,
  toggleExtraFixed,
  toggleExtraMenu,
  toggleMenu,
} = useLayoutNavigation(
  props,
  {
    currentLayout,
    hasRail,
    hasSidebar,
    hasTopMenu,
    isHeaderMixedNav,
    isHeaderNav,
    isHeaderSidebarNav,
    isMixedNav,
    isSidebarMixedNav,
    resolvedIsMobile,
  },
  emit,
);

const {
  backTopVisible,
  handleContentScroll,
  handleLayoutPointerMove,
  handleLayoutScroll,
  headerHidden,
  resetHeaderVisibility,
  scrollToTop,
} = useLayoutScroll({
  headerAuto,
  headerAutoScroll,
  headerFixed,
  headerHeight: () => props.headerHeight,
  isFullContent,
  openPaths: () => tabs.value.map((tab) => tab.key),
  routePath: () => route.fullPath,
});
const visibleHeaderHeight = computed(() =>
  showHeader.value && !headerHidden.value ? props.headerHeight : 0,
);
const currentContentKey = computed(() => cacheKeyFor(route.fullPath));
/**
 * 内容区是否自己承担滚动。
 *
 * fixed 顶栏时页头和页签固定，由内容滚动容器负责滚动；static 顶栏时整页由布局
 * 外层滚动。内容最大化后容器 `fixed inset-0` 脱离文档流，static 模式下外层滚动
 * 已经失效，必须同样交给内容滚动容器，否则页面完全无法滚动。
 */
const contentOwnsScroll = computed(
  () => headerFixed.value || contentMaximized.value,
);

/** 回到顶部：最大化且顶栏非 fixed 时按唯一标记定位实际滚动容器。 */
function scrollToLayoutTop() {
  // useLayoutScroll 在 static 模式仍以布局外层为滚动目标，最大化后实际滚动的是
  // 内容区，直接调用它会滚错元素，因此按 `data-layout-scroller`（与滚动锁同源）。
  if (contentMaximized.value && !headerFixed.value) {
    document
      .querySelector<HTMLElement>('[data-layout-scroller]')
      ?.scrollTo({ behavior: 'smooth', top: 0 });
    return;
  }
  scrollToTop();
}

// 静态顶栏最大化后滚动容器从布局外层切换为内容区，useLayoutScroll 的滚动位置
// 恢复仍指向外层；这里在路由切换后把内容区滚回顶部，避免新页面沿用上一页偏移。
watch(
  () => route.fullPath,
  () => {
    if (!contentMaximized.value || headerFixed.value) return;
    document
      .querySelector<HTMLElement>('[data-layout-scroller]')
      ?.scrollTo({ top: 0 });
  },
);

watch(currentLayout, () => {
  resetTransientNavigation();
  contentMaximized.value = false;
  resetHeaderVisibility();
});

watch(
  () => props.headerMode,
  () => resetHeaderVisibility(),
);
async function refreshCurrentContent(): Promise<boolean> {
  if (!(await confirmPageLeave([route.fullPath]))) return false;
  refreshContent(route.fullPath);
  return true;
}

defineExpose({ refreshCurrentContent });
</script>

<template>
  <div
    v-if="isFullContent"
    ref="layoutScroller"
    :aria-hidden="contentInert || undefined"
    class="qin-layout-scroller bg-background-deep h-dvh overflow-auto"
    data-layout-scroller
    :inert="contentInert"
    @scroll.passive="handleLayoutScroll"
  >
    <QinContent
      :compact="contentCompact"
      :compact-width="contentCompactWidth"
      :padding="contentPadding"
      :padding-bottom="contentPaddingBottom"
      :padding-left="contentPaddingLeft"
      :padding-right="contentPaddingRight"
      :padding-top="contentPaddingTop"
    >
      <slot name="content">
        <RouterView v-slot="{ Component }">
          <LayoutContentView
            :component="Component"
            :component-key="route.fullPath"
            :iframe-keep-alive="false"
            :keep-alive="false"
            :loading="transitionLoading"
            :transition-enable="transitionEnable"
            :transition-name="transitionName"
          />
        </RouterView>
      </slot>
    </QinContent>
  </div>

  <div
    v-else
    :aria-hidden="contentInert || undefined"
    :data-layout="currentLayout"
    class="bg-background text-foreground flex h-dvh overflow-hidden"
    :inert="contentInert"
  >
    <LayoutRail
      v-if="
        isSidebarMixedNav &&
        hasSidebar &&
        !resolvedIsMobile &&
        railMenus.length > 0
      "
      :active="resolvedRailActivePath"
      :collapsed="sidebarMixedCollapsed"
      :collapse-width="sideCollapseWidth"
      :menus="railMenus"
      :logo-height="headerHeight"
      :logo-src="logoSrc"
      :logo-src-dark="logoSrcDark"
      :theme="sidebarTheme"
      :title="title"
      :width="sidebarMixedWidth"
      :show-collapse-button="sidebarCollapsedButton"
      :style-type="navigationStyleType"
      @leave="scheduleDualExtraClose"
      @menu-enter="handleRailMenuEnter"
      @menu-leave="scheduleDualExtraClose"
      @select="handleRailSelect"
      @update:collapsed="handleMixedCollapsedUpdate"
    />

    <QinSidebar
      v-if="isSideContainedLayout && shouldRenderSidebar"
      :collapsed="sidebarVisualCollapsed"
      height="100dvh"
      :draggable="
        sidebarDraggable && !sidebarVisualCollapsed && !dualExtraFloating
      "
      :floating="
        hasRail ? dualExtraFloating : sidebarCollapsed && sidebarHoverExpanded
      "
      :footer-floating="hasRail"
      :header-title="hasRail ? displayedExtraSidebarTitle : undefined"
      :logo-src="logoSrc"
      :logo-src-dark="logoSrcDark"
      :logo-height="headerHeight"
      :show-logo="!hasRail"
      :theme="hasRail ? sidebarThemeSub : sidebarTheme"
      :title="title"
      :reserved-width="dualExtraFloating ? 0 : sideCollapseWidth"
      :visible="!hasRail || dualExtraVisible"
      :width="desktopSidebarWidth"
      @enter="handleSidebarEnter"
      @leave="handleSidebarLeave"
      @update:width="emit('update:sidebarWidth', $event)"
    >
      <template #logo><slot name="logo" /></template>
      <slot :name="hasRail ? 'side-extra' : 'menu'">
        <LayoutMenu
          :active="activeMenuPath"
          :accordion="navigationAccordion"
          :auto-activate-child="sidebarAutoActivateChild"
          :collapsed="sidebarVisualCollapsed"
          :collapsed-show-title="hasRail ? false : sidebarCollapsedShowTitle"
          :menus="displayedSidebarMenus"
          :style-type="navigationStyleType"
          @select="handleMenuSelect"
        />
      </slot>
      <template
        v-if="hasRail && (props.sidebarCollapsedButton || sidebarFixedButton)"
        #footer
      >
        <LayoutDualSidebarActions
          :collapsed="sidebarExtraCollapsed"
          :fixed="sidebarExtraFixed"
          :show-collapse="props.sidebarCollapsedButton"
          :show-fixed="props.sidebarFixedButton && !sidebarVisualCollapsed"
          @toggle-collapse="toggleExtraMenu"
          @toggle-fixed="toggleExtraFixed"
        />
      </template>
    </QinSidebar>

    <div
      ref="layoutScroller"
      :class="
        contentOwnsScroll
          ? 'overflow-hidden'
          : 'qin-layout-scroller overflow-auto'
      "
      class="flex min-w-0 flex-1 flex-col"
      :data-layout-scroller="contentOwnsScroll ? undefined : 'true'"
      @mousemove="handleLayoutPointerMove"
      @scroll.passive="handleLayoutScroll"
    >
      <div
        v-if="showHeader"
        :style="{ height: `${visibleHeaderHeight}px` }"
        :class="headerHidden ? 'overflow-hidden' : 'overflow-visible'"
        class="relative z-30 shrink-0 transition-[height] duration-200 ease-out"
      >
        <QinHeader
          :class="
            headerHidden
              ? '-translate-y-full opacity-0'
              : 'translate-y-0 opacity-100'
          "
          class="transition-[transform,opacity] duration-200 ease-out"
          :height="headerHeight"
          :logo-min-width="isHeaderSidebarNav ? headerSidebarWidth : undefined"
          :logo-theme="isHeaderSidebarNav ? sidebarTheme : headerTheme"
          :logo-src="logoSrc"
          :logo-src-dark="logoSrcDark"
          :mobile-open="mobileMenuOpen"
          :mobile="resolvedIsMobile"
          :mode="headerMode"
          :show-logo="!isSideContainedLayout"
          :show-toggle="
            shouldRenderSidebar &&
            sidebarCollapsedButton &&
            headerToggleSidebarButton &&
            !hasRail
          "
          :sidebar-collapsed="isHeaderSidebarNav ? false : sidebarCollapsed"
          :theme="headerTheme"
          :title="title"
          @toggle="toggleMenu"
        >
          <template #logo><slot name="logo" /></template>
          <template #left>
            <slot name="header-left">
              <LayoutMenu
                v-if="hasTopMenu"
                :active="isHeaderNav ? activeMenuPath : activeTopMenuPath"
                :align="headerMenuAlign"
                :menus="headerMenus"
                mode="horizontal"
                @select="handleTopMenuSelect"
              />
              <LayoutBreadcrumb
                v-else-if="breadcrumbEnable"
                :hide-only-one="breadcrumbHideOnlyOne"
                :show-home="breadcrumbShowHome"
                :show-icon="breadcrumbShowIcon"
                :style-type="breadcrumbStyleType"
              />
            </slot>
          </template>
          <template #right>
            <slot name="header-right"> </slot>
          </template>
        </QinHeader>
      </div>

      <div
        :class="
          headerFixed ? 'min-h-0 flex-1 overflow-hidden' : 'min-h-0 flex-none'
        "
        :style="{
          minHeight: headerFixed
            ? undefined
            : `calc(100dvh - ${visibleHeaderHeight}px)`,
        }"
        class="flex"
      >
        <LayoutRail
          v-if="
            isHeaderMixedNav &&
            hasSidebar &&
            !resolvedIsMobile &&
            railMenus.length > 0
          "
          :active="resolvedRailActivePath"
          :collapsed="sidebarMixedCollapsed"
          :collapse-width="sideCollapseWidth"
          height="100%"
          :menus="railMenus"
          :show-logo="false"
          :theme="sidebarTheme"
          :title="title"
          :width="sidebarMixedWidth"
          :show-collapse-button="sidebarCollapsedButton"
          :style-type="navigationStyleType"
          @leave="scheduleDualExtraClose"
          @menu-enter="handleRailMenuEnter"
          @menu-leave="scheduleDualExtraClose"
          @select="handleRailSelect"
          @update:collapsed="handleMixedCollapsedUpdate"
        />

        <QinSidebar
          v-if="
            shouldRenderSidebar && !isSideContainedLayout && !resolvedIsMobile
          "
          :collapsed="sidebarVisualCollapsed"
          height="100%"
          :draggable="
            sidebarDraggable && !sidebarVisualCollapsed && !dualExtraFloating
          "
          :floating="
            hasRail
              ? dualExtraFloating
              : sidebarCollapsed && sidebarHoverExpanded
          "
          :footer-floating="hasRail"
          :header-title="hasRail ? displayedExtraSidebarTitle : undefined"
          :logo-height="headerHeight"
          :theme="hasRail ? sidebarThemeSub : sidebarTheme"
          :title="displayedExtraSidebarTitle ?? currentTopMenu?.name ?? title"
          :reserved-width="dualExtraFloating ? 0 : sideCollapseWidth"
          :visible="!hasRail || dualExtraVisible"
          :width="desktopSidebarWidth"
          @enter="handleSidebarEnter"
          @leave="handleSidebarLeave"
          @update:width="emit('update:sidebarWidth', $event)"
        >
          <slot :name="hasRail ? 'side-extra' : 'menu'">
            <LayoutMenu
              :active="activeMenuPath"
              :accordion="navigationAccordion"
              :auto-activate-child="sidebarAutoActivateChild"
              :collapsed="sidebarVisualCollapsed"
              :collapsed-show-title="
                hasRail ? false : sidebarCollapsedShowTitle
              "
              :menus="displayedSidebarMenus"
              :style-type="navigationStyleType"
              @select="handleMenuSelect"
            />
          </slot>
          <template
            v-if="hasRail && (sidebarCollapsedButton || sidebarFixedButton)"
            #footer
          >
            <LayoutDualSidebarActions
              :collapsed="sidebarExtraCollapsed"
              :fixed="sidebarExtraFixed"
              :show-collapse="props.sidebarCollapsedButton"
              :show-fixed="props.sidebarFixedButton && !sidebarVisualCollapsed"
              @toggle-collapse="toggleExtraMenu"
              @toggle-fixed="toggleExtraFixed"
            />
          </template>
        </QinSidebar>

        <div
          :class="{
            'overflow-hidden': contentOwnsScroll,
            'bg-background fixed inset-0 z-40': contentMaximized,
          }"
          class="flex min-w-0 flex-1 flex-col"
        >
          <LayoutTabbar
            v-if="tabbarEnable"
            :draggable="tabbarDraggable"
            :height="tabbarHeight"
            :maximized="contentMaximized"
            :max-count="tabbarMaxCount"
            :middle-click-to-close="tabbarMiddleClickToClose"
            :persist="tabbarPersist"
            :show-icon="tabbarShowIcon"
            :show-maximize="tabbarShowMaximize"
            :show-more="tabbarShowMore"
            :show-refresh="tabbarShowRefresh"
            :style-type="tabbarStyleType"
            :visit-history="tabbarVisitHistory"
            :wheelable="tabbarWheelable"
            @refresh="refreshCurrentContent"
            @update:maximized="contentMaximized = $event"
          />
          <div
            ref="contentScroller"
            :class="
              contentOwnsScroll
                ? 'qin-layout-scroller overflow-auto'
                : 'overflow-visible'
            "
            class="flex min-h-0 flex-1 flex-col"
            :data-layout-scroller="contentOwnsScroll ? 'true' : undefined"
            @scroll.passive="handleContentScroll"
          >
            <QinContent
              :compact="contentCompact"
              :compact-width="contentCompactWidth"
              :padding="contentPadding"
              :padding-bottom="contentPaddingBottom"
              :padding-left="contentPaddingLeft"
              :padding-right="contentPaddingRight"
              :padding-top="contentPaddingTop"
            >
              <slot name="content">
                <RouterView v-slot="{ Component }">
                  <LayoutContentView
                    :cache-max="contentCacheMax"
                    :component="Component"
                    :component-key="currentContentKey"
                    :iframe-keep-alive="tabbarEnable && tabbarKeepAlive"
                    :keep-alive="
                      tabbarKeepAlive && route.meta.keepAlive !== false
                    "
                    :loading="transitionLoading"
                    :transition-enable="transitionEnable"
                    :transition-name="transitionName"
                  />
                </RouterView>
              </slot>
            </QinContent>
            <QinFooter
              v-if="showFooter && !footerFixed && !contentMaximized"
              :copyright="footerCopyright"
              :fixed="false"
              :height="footerHeight"
              :text="footerText"
            >
              <slot name="footer" />
            </QinFooter>
          </div>
          <QinFooter
            v-if="showFooter && footerFixed && !contentMaximized"
            :copyright="footerCopyright"
            fixed
            :height="footerHeight"
            :text="footerText"
          >
            <slot name="footer" />
          </QinFooter>
        </div>
      </div>
    </div>
  </div>

  <LayoutBackTop :visible="backTopVisible" @click="scrollToLayoutTop" />

  <LayoutMobileDrawer
    v-if="!isFullContent"
    :active="activeMenuPath"
    :logo-src="logoSrc"
    :logo-src-dark="logoSrcDark"
    :menus="resolvedMenus"
    :open="mobileMenuOpen"
    :theme="sidebarTheme"
    :title="title"
    :width="mobileMenuWidth"
    @close="mobileMenuOpen = false"
    @select="handleMenuSelect"
  >
    <template #logo
      ><slot name="mobile-logo"><slot name="logo" /></slot
    ></template>
  </LayoutMobileDrawer>

  <!-- 全局弹窗、设置面板、锁屏等框架扩展统一挂在该插槽。 -->
  <slot name="extra" />
</template>
