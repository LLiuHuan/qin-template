import type Sortable from 'sortablejs';

import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

import type { FrameworkTab, useTabbarStore } from '@/store/modules/tabbar';

interface UseTabbarSortableOptions {
  draggable: () => boolean;
  element: { value: HTMLElement | undefined };
  store: ReturnType<typeof useTabbarStore>;
  tabs: { value: FrameworkTab[] };
}

/** 使用 SortableJS 提供触摸拖拽、占位动画和固定标签边界控制。 */
export function useTabbarSortable(options: UseTabbarSortableOptions) {
  const draggingKey = ref('');
  let sortableInstance: Sortable | undefined;
  let disposed = false;

  onMounted(() => void initialize());

  onBeforeUnmount(() => {
    disposed = true;
    sortableInstance?.destroy();
  });

  watch(options.draggable, (enabled) => {
    sortableInstance?.option('disabled', !enabled);
  });

  async function initialize() {
    await nextTick();
    const element = options.element.value;
    if (!element || sortableInstance) return;

    const { default: SortableConstructor } = await import('sortablejs');
    if (disposed || !element.isConnected || options.element.value !== element) {
      return;
    }

    sortableInstance = SortableConstructor.create(element, {
      animation: 200,
      chosenClass: 'tab-sortable-chosen',
      delay: 180,
      delayOnTouchOnly: true,
      direction: 'horizontal',
      disabled: !options.draggable(),
      dragClass: 'tab-sortable-drag',
      draggable: '[data-tab-draggable="true"]',
      fallbackOnBody: true,
      fallbackTolerance: 3,
      filter: '[data-tab-close]',
      forceFallback: true,
      ghostClass: 'tab-sortable-ghost',
      onEnd(event) {
        const sourceKey = event.item.dataset.tabKey ?? '';
        const target = options.tabs.value[event.newIndex ?? -1];
        if (sourceKey && target && sourceKey !== target.key) {
          options.store.moveTab(sourceKey, target.key);
        }
        draggingKey.value = '';
      },
      onMove(event) {
        const relatedTab = event.related.closest<HTMLElement>(
          '[data-tab-draggable]',
        );
        return relatedTab?.dataset.tabDraggable === 'true';
      },
      onStart(event) {
        draggingKey.value = event.item.dataset.tabKey ?? '';
      },
    });
  }

  return { draggingKey };
}
