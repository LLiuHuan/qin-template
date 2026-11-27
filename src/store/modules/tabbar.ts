import type { StateTree } from 'pinia';

import { ref } from 'vue';
import { defineStore } from 'pinia';

export interface FrameworkTab {
  /** 路由声明的常驻标签；与用户手动固定区分，常驻标签不可取消固定。 */
  affix: boolean;
  /** 路由完整地址，也是页签唯一标识。 */
  key: string;
  /** 路由图标。 */
  icon?: string;
  /** 是否固定在标签栏。 */
  fixed: boolean;
  /** 页签标题。 */
  title: string;
  /** iframe 地址；存在时由布局的常驻 iframe 容器渲染。 */
  iframeSrc?: string;
  /** iframe Permissions Policy。 */
  iframeAllow?: string;
  /** iframe sandbox 配置。 */
  iframeSandbox?: string;
  /** 当前标签是否允许缓存。 */
  keepAlive?: boolean;
}

export const useTabbarStore = defineStore(
  'tabbarStore',
  () => {
    const tabs = ref<FrameworkTab[]>([]);
    /** 最近访问顺序，尾部是最后访问的标签。 */
    const visitHistory = ref<string[]>([]);
    /** 是否将当前会话标签写入本地存储。 */
    const persistEnabled = ref(true);

    function addTab(tab: FrameworkTab, maxCount = 0) {
      const current = tabs.value.find((item) => item.key === tab.key);
      if (current) {
        Object.assign(current, tab, {
          affix: current.affix || tab.affix,
          fixed: current.fixed || tab.fixed,
        });
        return;
      }

      if (!tab.fixed && maxCount > 0 && tabs.value.length >= maxCount) {
        const removableIndex = tabs.value.findIndex((item) => !item.fixed);
        const removable = tabs.value[removableIndex];
        if (removableIndex >= 0 && removable) {
          tabs.value.splice(removableIndex, 1);
          removeHistoryKeys([removable.key]);
        }
      }

      if (tab.fixed) {
        const firstNormalIndex = tabs.value.findIndex((item) => !item.fixed);
        if (firstNormalIndex < 0) tabs.value.push(tab);
        else tabs.value.splice(firstNormalIndex, 0, tab);
        return;
      }
      tabs.value.push(tab);
    }

    function removeTab(key: string, force = false) {
      const index = tabs.value.findIndex((item) => item.key === key);
      if (index >= 0 && (force || !tabs.value[index]?.fixed)) {
        tabs.value.splice(index, 1);
        removeHistoryKeys([key]);
      }
    }

    function closeLeft(key: string) {
      const index = tabs.value.findIndex((item) => item.key === key);
      if (index < 0) return;
      tabs.value = tabs.value.filter(
        (tab, tabIndex) => tab.fixed || tabIndex >= index,
      );
      retainVisitHistory();
    }

    function closeRight(key: string) {
      const index = tabs.value.findIndex((item) => item.key === key);
      if (index < 0) return;
      tabs.value = tabs.value.filter(
        (tab, tabIndex) => tab.fixed || tabIndex <= index,
      );
      retainVisitHistory();
    }

    function closeOther(key: string) {
      tabs.value = tabs.value.filter((tab) => tab.fixed || tab.key === key);
      retainVisitHistory();
    }

    function closeAll() {
      tabs.value = tabs.value.filter((tab) => tab.fixed);
      retainVisitHistory();
    }

    /** 清除整个页签会话，用于清缓存退出时避免内存状态重新写回。 */
    function clearTabs() {
      tabs.value = [];
      visitHistory.value = [];
    }

    function toggleFixed(key: string) {
      const tab = tabs.value.find((item) => item.key === key);
      if (!tab || tab.affix) return;
      tab.fixed = !tab.fixed;
      tabs.value = [
        ...tabs.value.filter((item) => item.fixed),
        ...tabs.value.filter((item) => !item.fixed),
      ];
    }

    function moveTab(sourceKey: string, targetKey: string) {
      const sourceIndex = tabs.value.findIndex((tab) => tab.key === sourceKey);
      const targetIndex = tabs.value.findIndex((tab) => tab.key === targetKey);
      const source = tabs.value[sourceIndex];
      const target = tabs.value[targetIndex];
      if (
        sourceIndex < 0 ||
        targetIndex < 0 ||
        !source ||
        !target ||
        source.fixed ||
        target.fixed
      ) {
        return;
      }

      tabs.value.splice(sourceIndex, 1);
      tabs.value.splice(targetIndex, 0, source);
    }

    function setPersistence(enabled: boolean) {
      persistEnabled.value = enabled;
    }

    function recordVisit(key: string, enabled = true) {
      if (!enabled) {
        visitHistory.value = [];
        return;
      }
      visitHistory.value = [
        ...visitHistory.value.filter((item) => item !== key),
        key,
      ].slice(-50);
    }

    function getLastVisited(excludeKey?: string) {
      for (let index = visitHistory.value.length - 1; index >= 0; index -= 1) {
        const key = visitHistory.value[index];
        if (
          key &&
          key !== excludeKey &&
          tabs.value.some((tab) => tab.key === key)
        ) {
          return key;
        }
      }
      return undefined;
    }

    function enforceMaxCount(maxCount: number, activeKey: string) {
      if (maxCount <= 0) return;
      while (tabs.value.length > maxCount) {
        const removableIndex = tabs.value.findIndex(
          (tab) => !tab.fixed && tab.key !== activeKey,
        );
        const removable = tabs.value[removableIndex];
        if (removableIndex < 0 || !removable) break;
        tabs.value.splice(removableIndex, 1);
        removeHistoryKeys([removable.key]);
      }
    }

    function removeHistoryKeys(keys: string[]) {
      const removed = new Set(keys);
      visitHistory.value = visitHistory.value.filter(
        (key) => !removed.has(key),
      );
    }

    function retainVisitHistory() {
      const validKeys = new Set(tabs.value.map((tab) => tab.key));
      visitHistory.value = visitHistory.value.filter((key) =>
        validKeys.has(key),
      );
    }

    return {
      tabs,
      persistEnabled,
      visitHistory,
      addTab,
      closeAll,
      clearTabs,
      closeLeft,
      closeOther,
      closeRight,
      enforceMaxCount,
      getLastVisited,
      moveTab,
      recordVisit,
      removeTab,
      setPersistence,
      toggleFixed,
    };
  },
  {
    persist: {
      serializer: {
        deserialize: (data: string) => JSON.parse(data) as StateTree,
        serialize: (data: StateTree) =>
          JSON.stringify({
            ...data,
            // 禁用持久化时仅保留当前会话内存状态，存储中不再写入标签。
            tabs: data.persistEnabled === false ? [] : data.tabs,
            visitHistory:
              data.persistEnabled === false ? [] : data.visitHistory,
          }),
      },
    },
  },
);
