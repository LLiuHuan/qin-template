import { ref } from 'vue';

/**
 * 列设置的拖拽排序：各组件库适配层共用同一套 HTML5 拖放手势。
 *
 * 用法：列表项上 `v-bind="handlers(column.prop)"`，把 `dragging` / `over` 用来
 * 加视觉反馈（半透明、落点描边）。真正的顺序调整交给逻辑层的 moveColumnTo，
 * 适配层不要自己维护顺序数组。
 *
 * 之所以不依赖具体组件库的拖拽组件：六个产物里只有部分库自带拖拽列表，
 * 统一用原生 HTML5 拖放可以让交互在各库产物里完全一致。
 */
export function useColumnDrag(options: {
  moveTo: (prop: string, targetProp: string) => void;
}) {
  /** 正在拖拽的列 prop，用来把该项置灰。 */
  const dragging = ref<string | null>(null);
  /** 当前经过的列 prop，用来画落点提示。 */
  const over = ref<string | null>(null);

  function reset(): void {
    dragging.value = null;
    over.value = null;
  }

  function handlers(prop: string) {
    return {
      'data-column-drag': prop,
      draggable: true,
      onDragend: reset,
      onDragleave: (): void => {
        if (over.value === prop) over.value = null;
      },
      onDragover: (event: DragEvent): void => {
        event.preventDefault();
        over.value = prop;
        if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
      },
      onDragstart: (event: DragEvent): void => {
        dragging.value = prop;
        if (event.dataTransfer) {
          event.dataTransfer.effectAllowed = 'move';
          // 部分浏览器在 dragover 期间拿不到自定义类型，这里用 text/plain 兜底。
          event.dataTransfer.setData('text/plain', prop);
        }
      },
      onDrop: (event: DragEvent): void => {
        event.preventDefault();
        const from =
          dragging.value ?? event.dataTransfer?.getData('text/plain') ?? '';
        if (from && from !== prop) options.moveTo(from, prop);
        reset();
      },
    };
  }

  return { dragging, handlers, over };
}
