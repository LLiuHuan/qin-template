import { computed, onMounted, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useRoute, useRouter } from 'vue-router';

import type { RouteLocationNormalizedLoaded } from 'vue-router';
import type { FrameworkTab } from '@/store/modules/tabbar';
import { $t, $te, i18n } from '@/locales';
import { confirmPageLeave } from '@/composables/use-page-leave-guard';
import { useTabbarStore } from '@/store/modules/tabbar';

interface UseTabbarNavigationOptions {
  maxCount: () => number;
  persist: () => boolean;
  visitHistory: () => boolean;
  onActiveChange: () => void;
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
    if (nextTab) await router.push(nextTab.key);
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
    if (fallback) await router.push(fallback.key);
    else addRouteTab(route);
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
    await ensureActiveTab();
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
