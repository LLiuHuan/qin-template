import { computed, onMounted, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useRoute, useRouter } from 'vue-router';

import type { RouteLocationNormalizedLoaded } from 'vue-router';
import type { FrameworkMenu } from '@/components/core/layouts/menu';
import type { FrameworkTab } from '@/store/modules/tabbar';
import { $t, $te, i18n } from '@/locales';
import { confirmPageLeave } from '@/composables/use-page-leave-guard';
import { useAccessStore } from '@/store/modules/access';
import { useSettingStore } from '@/store/modules/setting';
import { useTabbarStore } from '@/store/modules/tabbar';
import { routesToMenus } from '@/utils/router/menu';

interface UseTabbarNavigationOptions {
  maxCount: () => number;
  persist: () => boolean;
  visitHistory: () => boolean;
  onActiveChange: () => void;
}

/** 偏好里的默认首页指向未注册路径时的保底页面。 */
const FALLBACK_HOME_PATH = '/dashboard/overview';

/**
 * 从候选路径里挑第一个可真实访问的目标。
 *
 * 抽成纯函数便于单测：路由是否可访问由调用方以 `isNavigable` 注入，这里只负责
 * 按顺序取第一个命中的候选。
 */
export function pickFirstNavigablePath(
  candidates: readonly string[],
  isNavigable: (path: string) => boolean,
): string | undefined {
  return candidates.find((path) => path.length > 0 && isNavigable(path));
}

/** 递归收集菜单里的叶子路径，作为默认首页失效时按菜单顺序回退的候选。 */
export function collectMenuLeafPaths(
  menus: readonly FrameworkMenu[],
): string[] {
  return menus.flatMap((menu) =>
    menu.children?.length
      ? collectMenuLeafPaths(menu.children)
      : menu.path
        ? [menu.path]
        : [],
  );
}

/**
 * 统一管理标签栏与 Vue Router、Pinia 之间的状态同步。
 *
 * DOM 滚动和拖拽等视图行为由组件及独立 composable 负责，这里只处理标签数据、
 * 固定标签初始化、关闭策略和路由跳转，避免展示组件同时维护多套状态规则。
 */
export function useTabbarNavigation(options: UseTabbarNavigationOptions) {
  const route = useRoute();
  const router = useRouter();
  const tabbarStore = useTabbarStore();
  const accessStore = useAccessStore();
  const { preferences } = useSettingStore();
  const { tabs } = storeToRefs(tabbarStore);

  const activeKey = computed(() => route.fullPath);
  const currentTab = computed(() =>
    tabs.value.find((tab) => tab.key === activeKey.value),
  );
  const canCloseCurrent = computed(() => canCloseTab(currentTab.value));
  const canCloseLeft = computed(() => canCloseTabsLeftOf(currentTab.value));
  const canCloseRight = computed(() => canCloseTabsRightOf(currentTab.value));
  const canCloseOther = computed(() => canCloseOtherTabsOf(currentTab.value));
  const canCloseAll = computed(() => tabs.value.some((tab) => !tab.fixed));

  watch(
    () => route.fullPath,
    () => {
      if (!route.matched.length || route.meta.isHideTab) return;
      addRouteTab(route);
      tabbarStore.recordVisit(route.fullPath, options.visitHistory());
      options.onActiveChange();
    },
    { immediate: true },
  );

  watch(
    options.maxCount,
    (maxCount) => tabbarStore.enforceMaxCount(maxCount, activeKey.value),
    { immediate: true },
  );

  watch(
    options.visitHistory,
    (enabled) => {
      if (enabled) tabbarStore.recordVisit(activeKey.value);
      else tabbarStore.recordVisit('', false);
    },
    { immediate: true },
  );

  watch(
    options.persist,
    (persist) => {
      tabbarStore.setPersistence(persist);
      // 关闭持久化时只保留当前页和固定页，避免旧会话页签影响当前会话。
      if (!persist) tabbarStore.closeOther(activeKey.value);
    },
    { immediate: true },
  );

  // 语言包切换完成后同步刷新已持久化的标签标题。
  watch(() => i18n.global.locale.value, refreshTabTitles);

  onMounted(() => {
    initializeFixedTabs();
    removeInvalidTabs();
    addRouteTab(route);
    options.onActiveChange();
  });

  function initializeFixedTabs() {
    router
      .getRoutes()
      .filter((record) => record.meta.fixedTab && !record.meta.isHideTab)
      .forEach((record) => {
        if (record.path.includes(':')) return;
        tabbarStore.addTab({
          affix: true,
          fixed: true,
          icon: getMetaIcon(record.meta.icon),
          iframeAllow: getMetaString(record.meta.iframeAllow),
          iframeSandbox: getMetaString(record.meta.iframeSandbox, true),
          iframeSrc: getMetaString(record.meta.iframeSrc),
          key: record.path,
          keepAlive: record.meta.keepAlive !== false,
          title: resolveTitle(record.meta.title, record.name),
        });
      });
  }

  function removeInvalidTabs() {
    // 倒序删除，避免响应式数组收缩后跳过相邻的无效页签。
    for (let index = tabs.value.length - 1; index >= 0; index -= 1) {
      const tab = tabs.value[index];
      if (!tab) continue;
      if (!tab.key) {
        tabbarStore.removeTab(tab.key, true);
        continue;
      }
      const resolved = router.resolve(tab.key);
      const deepestRecord = resolved.matched.at(-1);
      if (
        !resolved.matched.length ||
        Boolean(deepestRecord?.redirect) ||
        resolved.meta.isHideTab
      ) {
        tabbarStore.removeTab(tab.key, true);
      }
    }
  }

  function addRouteTab(currentRoute: RouteLocationNormalizedLoaded) {
    // Router 完成首次导航前 matched 为空，不能生成空白占位标签。
    if (!currentRoute.matched.length || currentRoute.meta.isHideTab) return;

    const deepestRecord = currentRoute.matched.at(-1);
    const affix = Boolean(currentRoute.meta.fixedTab);
    tabbarStore.addTab(
      {
        affix,
        fixed: affix,
        icon: getMetaIcon(currentRoute.meta.icon ?? deepestRecord?.meta.icon),
        iframeAllow: getMetaString(currentRoute.meta.iframeAllow),
        iframeSandbox: getMetaString(currentRoute.meta.iframeSandbox, true),
        iframeSrc: getMetaString(currentRoute.meta.iframeSrc),
        key: currentRoute.fullPath,
        keepAlive: currentRoute.meta.keepAlive !== false,
        title: resolveTitle(
          currentRoute.meta.title ?? deepestRecord?.meta.title,
          currentRoute.name,
        ),
      },
      options.maxCount(),
    );
  }

  function refreshTabTitles() {
    for (const tab of tabs.value) {
      const resolved = router.resolve(tab.key);
      const deepestRecord = resolved.matched.at(-1);
      if (!deepestRecord) continue;
      tabbarStore.addTab({
        ...tab,
        icon:
          getMetaIcon(resolved.meta.icon ?? deepestRecord.meta.icon) ??
          tab.icon,
        title: resolveTitle(
          resolved.meta.title ?? deepestRecord.meta.title,
          resolved.name ?? tab.title,
        ),
      });
    }
  }

  function resolveTitle(title: unknown, fallback: unknown) {
    // 路由元数据可能来自后端，非原始值不能直接 String 化，否则会显示 [object Object]。
    const candidate = title ?? fallback;
    const rawTitle =
      typeof candidate === 'string' || typeof candidate === 'number'
        ? String(candidate)
        : $t('common.untitledPage');
    return $te(rawTitle) ? $t(rawTitle) : rawTitle;
  }

  function getMetaIcon(icon: unknown) {
    return typeof icon === 'string' ? icon : undefined;
  }

  function getMetaString(value: unknown, allowEmpty = false) {
    return typeof value === 'string' && (allowEmpty || value.trim())
      ? value
      : undefined;
  }

  async function selectTab(tab: FrameworkTab) {
    if (tab.key !== activeKey.value) await router.push(tab.key);
  }

  /** catch-all 404 路由同样会出现在 matched 里，用通配参数识别。 */
  function isNavigablePath(path: string) {
    const resolved = router.resolve(path);
    return (
      resolved.matched.length > 0 &&
      !resolved.matched.some((record) => record.path.includes(':pathMatch'))
    );
  }

  /**
   * 解析可用的默认首页：偏好配置 → `/dashboard/overview` → 应用菜单第一个叶子页。
   * 全部不可用时返回 undefined，由调用方保持当前页。
   */
  function resolveDefaultHomePath() {
    const menuLeafPaths = collectMenuLeafPaths(
      routesToMenus(accessStore.accessRoutes),
    );
    return pickFirstNavigablePath(
      [preferences.app.defaultHomePath, FALLBACK_HOME_PATH, ...menuLeafPaths],
      isNavigablePath,
    );
  }

  /**
   * 回到偏好里配置的默认首页。
   *
   * 页签全部关闭后 tabs 可能为空，此时若停留在已关闭的页面，会出现
   * 「页签栏为空、内容仍是旧页且无高亮」的割裂状态，因此统一跳回首页；
   * 首页路由由路由 watcher 负责重新登记页签（hideTab 页面除外）。
   */
  async function goDefaultHome() {
    const current = router.currentRoute.value;
    const preferred = preferences.app.defaultHomePath;
    if (preferred === current.fullPath) {
      // replace 相同地址属于重复导航，不会触发路由 watcher，页签会保持空态、
      // 内容停留在已关闭页面；这里直接把当前页重新登记为页签。
      if (current.matched.length && !current.meta.isHideTab) {
        addRouteTab(current);
        tabbarStore.recordVisit(current.fullPath, options.visitHistory());
        options.onActiveChange();
      }
      return;
    }
    const target = resolveDefaultHomePath();
    // 首页与菜单候选都不可用（或只解析出当前页）时保持当前页，避免落到
    // catch-all 404 或再次触发重复导航。
    if (!target || target === current.fullPath) return;
    await router.replace(target);
  }

  async function closeTab(tab: FrameworkTab) {
    if (tab.fixed) return;
    if (!(await confirmPageLeave([tab.key]))) return;
    const closingIndex = tabs.value.findIndex((item) => item.key === tab.key);
    const wasActive = tab.key === activeKey.value;
    const historyFallback = options.visitHistory()
      ? tabbarStore.getLastVisited(tab.key)
      : undefined;
    tabbarStore.removeTab(tab.key);
    if (!wasActive) return;

    const nextTab =
      tabs.value.find((item) => item.key === historyFallback) ??
      tabs.value[Math.min(closingIndex, tabs.value.length - 1)] ??
      tabs.value.at(-1);
    // 历史回退与相邻页签都为空，说明关闭后再无页签：不能直接 return，
    // 否则内容区仍渲染已被关闭的页面，必须显式回首页补位。
    if (nextTab) await router.push(nextTab.key);
    else await goDefaultHome();
  }

  function getTabIndex(tab: FrameworkTab | undefined) {
    return tab ? tabs.value.findIndex((item) => item.key === tab.key) : -1;
  }

  function canCloseTab(tab: FrameworkTab | undefined) {
    return Boolean(tab && !tab.fixed);
  }

  function canCloseTabsLeftOf(tab: FrameworkTab | undefined) {
    const index = getTabIndex(tab);
    return tabs.value.some(
      (item, itemIndex) => itemIndex < index && !item.fixed,
    );
  }

  function canCloseTabsRightOf(tab: FrameworkTab | undefined) {
    const index = getTabIndex(tab);
    return tabs.value.some(
      (item, itemIndex) => itemIndex > index && !item.fixed,
    );
  }

  function canCloseOtherTabsOf(tab: FrameworkTab | undefined) {
    return Boolean(
      tab && tabs.value.some((item) => !item.fixed && item.key !== tab.key),
    );
  }

  async function closeTabsLeftOf(tab: FrameworkTab) {
    const index = getTabIndex(tab);
    if (index < 0) return;
    const keys = tabs.value
      .slice(0, index)
      .filter((item) => !item.fixed)
      .map((item) => item.key);
    if (!(await confirmPageLeave(keys))) return;
    tabbarStore.closeLeft(tab.key);
    await ensureActiveTab();
  }

  async function closeTabsRightOf(tab: FrameworkTab) {
    const index = getTabIndex(tab);
    if (index < 0) return;
    const keys = tabs.value
      .slice(index + 1)
      .filter((item) => !item.fixed)
      .map((item) => item.key);
    if (!(await confirmPageLeave(keys))) return;
    tabbarStore.closeRight(tab.key);
    await ensureActiveTab();
  }

  async function closeOtherTabsOf(tab: FrameworkTab) {
    if (getTabIndex(tab) < 0) return;
    const keys = tabs.value
      .filter((item) => !item.fixed && item.key !== tab.key)
      .map((item) => item.key);
    if (!(await confirmPageLeave(keys))) return;
    tabbarStore.closeOther(tab.key);
    await ensureActiveTab();
  }

  async function ensureActiveTab() {
    if (tabs.value.some((tab) => tab.key === activeKey.value)) return;
    const fallback = tabs.value.at(-1);
    // 有剩余页签时沿用「回退到最后一个」的既有策略；空 tabs 则显式回首页。
    // 这里不能走 addRouteTab(route)：它会把刚被关闭的当前页重新加回页签，
    // 导致「关闭全部/关闭左右」之后页签又冒出来。
    if (fallback) await router.push(fallback.key);
    else await goDefaultHome();
  }

  async function closeCurrent() {
    if (currentTab.value) await closeTab(currentTab.value);
  }

  async function closeLeft() {
    if (currentTab.value) await closeTabsLeftOf(currentTab.value);
  }

  async function closeRight() {
    if (currentTab.value) await closeTabsRightOf(currentTab.value);
  }

  async function closeOther() {
    if (currentTab.value) await closeOtherTabsOf(currentTab.value);
  }

  async function closeAll() {
    const keys = tabs.value.filter((tab) => !tab.fixed).map((tab) => tab.key);
    if (!(await confirmPageLeave(keys))) return;
    tabbarStore.closeAll();
    // 没有 fixed 页签时页签栏会被彻底清空，此时必须直接回首页；
    // 若交给 ensureActiveTab 的统一流程，虽然终点相同，但这里显式表达
    // 「关闭全部后页签为空」的语义，避免后续改动又把当前页 addRouteTab 加回来。
    if (!tabs.value.length) await goDefaultHome();
    else await ensureActiveTab();
  }

  return {
    activeKey,
    canCloseAll,
    canCloseCurrent,
    canCloseLeft,
    canCloseOther,
    canCloseRight,
    canCloseOtherTabsOf,
    canCloseTab,
    canCloseTabsLeftOf,
    canCloseTabsRightOf,
    closeAll,
    closeCurrent,
    closeLeft,
    closeOther,
    closeRight,
    closeTab,
    closeOtherTabsOf,
    closeTabsLeftOf,
    closeTabsRightOf,
    currentTab,
    selectTab,
    tabbarStore,
    tabs,
  };
}
