<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref } from 'vue';
import { Maximize2, Minimize2, Pin, PinOff } from 'lucide';

import type { FrameworkTab } from '@/store/modules/tabbar';
import { QinIcon, QinMorphIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useTabbarNavigation } from '../hooks/use-tabbar-navigation';
import { useTabbarSortable } from '../hooks/use-tabbar-sortable';
import LayoutTabbarContextMenu from './layout-tabbar-context-menu.vue';
import LayoutTabbarItem from './layout-tabbar-item.vue';

defineOptions({ name: 'LayoutTabbar' });

const props = withDefaults(
  defineProps<{
    draggable?: boolean;
    height?: number;
    maximized?: boolean;
    maxCount?: number;
    middleClickToClose?: boolean;
    persist?: boolean;
    showIcon?: boolean;
    showMaximize?: boolean;
    showMore?: boolean;
    showRefresh?: boolean;
    styleType?: 'brisk' | 'card' | 'chrome' | 'plain';
    visitHistory?: boolean;
    wheelable?: boolean;
  }>(),
  {
    draggable: true,
    height: 40,
    maximized: false,
    maxCount: 0,
    middleClickToClose: false,
    persist: true,
    showIcon: true,
    showMaximize: true,
    showMore: true,
    showRefresh: true,
    styleType: 'chrome',
    visitHistory: true,
    wheelable: true,
  },
);

const emit = defineEmits<{
  refresh: [];
  'update:maximized': [maximized: boolean];
}>();

const scrollElement = ref<HTMLElement>();
const activeElement = ref<HTMLElement>();
const tabElements = new Map<string, HTMLElement>();

const {
  activeKey,
  canCloseAll,
  canCloseCurrent,
  canCloseLeft,
  canCloseOther,
  canCloseOtherTabsOf,
  canCloseRight,
  canCloseTabsLeftOf,
  canCloseTabsRightOf,
  closeAll,
  closeCurrent,
  closeLeft,
  closeOther,
  closeOtherTabsOf,
  closeRight,
  closeTab,
  closeTabsLeftOf,
  closeTabsRightOf,
  currentTab,
  selectTab,
  tabbarStore,
  tabs,
} = useTabbarNavigation({
  maxCount: () => props.maxCount,
  onActiveChange: () => void scrollActiveIntoView(),
  persist: () => props.persist,
  visitHistory: () => props.visitHistory,
});

const { draggingKey } = useTabbarSortable({
  draggable: () => props.draggable,
  element: scrollElement,
  store: tabbarStore,
  tabs,
});

onBeforeUnmount(() => tabElements.clear());

function refreshCurrent() {
  emit('refresh');
}

function handleWheel(event: WheelEvent) {
  if (!props.wheelable || !scrollElement.value) return;
  const element = scrollElement.value;
  if (element.scrollWidth <= element.clientWidth) return;
  const delta =
    Math.abs(event.deltaX) > Math.abs(event.deltaY)
      ? event.deltaX
      : event.deltaY;
  if (!delta) return;
  event.preventDefault();
  event.stopPropagation();
  element.scrollLeft = Math.max(
    0,
    Math.min(
      element.scrollLeft + delta,
      element.scrollWidth - element.clientWidth,
    ),
  );
}

function setTabElement(element: unknown, tab: FrameworkTab) {
  if (element instanceof HTMLElement) tabElements.set(tab.key, element);
  else tabElements.delete(tab.key);
  if (tab.key === activeKey.value) {
    activeElement.value = element instanceof HTMLElement ? element : undefined;
  }
}

/** 支持标准页签方向键导航，并在路由完成切换后把焦点交给新页签。 */
async function navigateTab(
  tab: FrameworkTab,
  direction: 'first' | 'last' | 'next' | 'previous',
) {
  const current = tabs.value.findIndex((item) => item.key === tab.key);
  if (current < 0 || tabs.value.length < 2) return;

  const targetIndex = {
    first: 0,
    last: tabs.value.length - 1,
    next: (current + 1) % tabs.value.length,
    previous: (current - 1 + tabs.value.length) % tabs.value.length,
  }[direction];
  const target = tabs.value[targetIndex];
  if (!target) return;

  await selectTab(target);
  await nextTick();
  tabElements
    .get(target.key)
    ?.querySelector<HTMLElement>('[role="tab"]')
    ?.focus();
}

async function scrollActiveIntoView() {
  await nextTick();
  activeElement.value?.scrollIntoView({
    behavior: 'smooth',
    block: 'nearest',
    inline: 'nearest',
  });
}
</script>

<template>
  <!-- 页签项高 2rem 且容器有纵向内边距：字号放大后固定 px 高度会裁切页签，
       这里取偏好值与 rem 尺寸中的较大值；字号 16 时仍等于偏好值。 -->
  <div
    :style="{
      height: `max(${height}px, calc(2rem + 0.5rem))`,
    }"
    :class="styleType === 'card' ? 'items-center' : 'items-end'"
    class="qin-layout-tabbar border-tabbar-border bg-tabbar text-tabbar-foreground relative z-20 flex shrink-0 overflow-hidden border-b"
  >
    <div
      ref="scrollElement"
      :class="
        styleType === 'card' ? 'h-full items-center py-1' : 'items-end pt-1.5'
      "
      class="qin-layout-tabbar-scroll flex min-h-0 min-w-0 flex-1 gap-0 overflow-x-auto overflow-y-hidden pr-1.5"
      role="tablist"
      :aria-label="$t('tabbar.tablist')"
      @wheel="handleWheel"
    >
      <div
        v-for="tab in tabs"
        :key="tab.key"
        :ref="(element) => setTabElement(element, tab)"
        :data-tab-draggable="String(draggable && !tab.fixed)"
        :data-tab-key="tab.key"
        :class="{ 'opacity-45': draggingKey === tab.key }"
        class="shrink-0 transition-opacity duration-150 data-[tab-draggable=true]:cursor-grab"
      >
        <LayoutTabbarContextMenu
          :active="tab.key === activeKey"
          :can-close-all="canCloseAll"
          :can-close-left="canCloseTabsLeftOf(tab)"
          :can-close-other="canCloseOtherTabsOf(tab)"
          :can-close-right="canCloseTabsRightOf(tab)"
          :tab="tab"
          @close="closeTab(tab)"
          @close-all="closeAll"
          @close-left="closeTabsLeftOf(tab)"
          @close-other="closeOtherTabsOf(tab)"
          @close-right="closeTabsRightOf(tab)"
          @refresh="refreshCurrent"
          @toggle-fixed="tabbarStore.toggleFixed(tab.key)"
        >
          <LayoutTabbarItem
            :active="tab.key === activeKey"
            :middle-click-to-close="props.middleClickToClose"
            :show-icon="props.showIcon"
            :style-type="props.styleType"
            :tab="tab"
            @close="closeTab(tab)"
            @navigate="navigateTab(tab, $event)"
            @select="selectTab(tab)"
          />
        </LayoutTabbarContextMenu>
      </div>
    </div>

    <div
      v-if="showRefresh || showMaximize || showMore"
      class="qin-layout-tabbar-actions flex h-full shrink-0 items-center bg-transparent px-1"
    >
      <Button
        v-if="showRefresh"
        :aria-label="$t('tabbar.refreshCurrent')"
        class="text-tabbar-muted-foreground hover:bg-tabbar-accent hover:text-tabbar-foreground dark:hover:bg-tabbar-accent size-7 rounded-md max-sm:hidden"
        size="icon"
        variant="ghost"
        @click="refreshCurrent"
      >
        <QinIcon class="size-3.5" icon="lucide:rotate-cw" />
      </Button>
      <Button
        v-if="showMaximize"
        :aria-label="
          maximized ? $t('tabbar.unmaximize') : $t('tabbar.maximize')
        "
        class="text-tabbar-muted-foreground hover:bg-tabbar-accent hover:text-tabbar-foreground dark:hover:bg-tabbar-accent size-7 rounded-md max-sm:hidden"
        size="icon"
        variant="ghost"
        @click="emit('update:maximized', !maximized)"
      >
        <QinMorphIcon
          class="size-3.5"
          :icon="maximized ? Minimize2 : Maximize2"
        />
      </Button>

      <DropdownMenu v-if="showMore">
        <DropdownMenuTrigger as-child>
          <Button
            :aria-label="$t('tabbar.actions')"
            class="text-tabbar-muted-foreground hover:bg-tabbar-accent hover:text-tabbar-foreground dark:hover:bg-tabbar-accent size-7 rounded-md"
            size="icon"
            variant="ghost"
          >
            <QinIcon class="size-4" icon="lucide:chevron-down" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" class="w-44">
          <DropdownMenuItem
            :disabled="!currentTab || currentTab.affix"
            @select="currentTab && tabbarStore.toggleFixed(currentTab.key)"
          >
            <QinMorphIcon
              class="size-4"
              :icon="currentTab?.fixed ? PinOff : Pin"
            />
            {{
              currentTab?.affix
                ? $t('tabbar.fixed')
                : currentTab?.fixed
                  ? $t('tabbar.unpin')
                  : $t('tabbar.pin')
            }}
          </DropdownMenuItem>
          <DropdownMenuItem @select="refreshCurrent">
            <QinIcon icon="lucide:rotate-cw" />
            {{ $t('tabbar.refresh') }}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem :disabled="!canCloseCurrent" @select="closeCurrent">
            <QinIcon icon="lucide:x" />
            {{ $t('tabbar.closeCurrent') }}
          </DropdownMenuItem>
          <DropdownMenuItem :disabled="!canCloseLeft" @select="closeLeft">
            <QinIcon icon="lucide:arrow-left-to-line" />
            {{ $t('tabbar.closeLeft') }}
          </DropdownMenuItem>
          <DropdownMenuItem :disabled="!canCloseRight" @select="closeRight">
            <QinIcon icon="lucide:arrow-right-to-line" />
            {{ $t('tabbar.closeRight') }}
          </DropdownMenuItem>
          <DropdownMenuItem :disabled="!canCloseOther" @select="closeOther">
            <QinIcon icon="lucide:circle-x" />
            {{ $t('tabbar.closeOther') }}
          </DropdownMenuItem>
          <DropdownMenuItem :disabled="!canCloseAll" @select="closeAll">
            <QinIcon icon="lucide:trash-2" />
            {{ $t('tabbar.closeAll') }}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  </div>
</template>

<style>
.qin-layout-tabbar-scroll {
  scrollbar-width: none;
  -ms-overflow-style: none;
}

.qin-layout-tabbar-scroll::-webkit-scrollbar {
  display: none;
  width: 0;
  height: 0;
}

.tab-sortable-ghost {
  opacity: 0.35;
}

.tab-sortable-chosen {
  cursor: grabbing;
}

.tab-sortable-drag {
  opacity: 1;
  transform: translateZ(0) scale(1.02);
}

/* Sortable 的拖影（fallback ghost）是整块 cloneNode 出来的，里面可能带着调用方写在
   元素上的内联 pointer-events（例如 reka-ui 的 ContextMenuTrigger 会给触发元素加
   pointer-events: auto）。拖影本身虽然被设为 pointer-events: none，但后代的内联样式会
   覆盖继承值，导致 document.elementFromPoint 一直命中拖影，Sortable 找不到列表容器，
   拖拽排序静默失效。这里用 !important 把整棵拖影子树都变成不可命中。 */
.tab-sortable-drag,
.tab-sortable-drag * {
  pointer-events: none !important;
}
</style>
