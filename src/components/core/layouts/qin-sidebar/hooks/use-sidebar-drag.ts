import { ref } from 'vue';
import { useEventListener } from '@vueuse/core';

interface DragOptions {
  max: number;
  min: number;
}

interface DragElements {
  dragBar: HTMLElement | null;
  target: HTMLElement | null;
}

type DragCallback = (newWidth: number) => void;

export function useSidebarDrag() {
  const isDragging = ref(false);
  let cleanup: (() => void) | null = null;
  let dragOverlay: HTMLElement | null = null;

  const startDrag = (
    event: PointerEvent,
    options: DragOptions,
    elements: DragElements,
    onDrag: DragCallback,
  ) => {
    const { min, max } = options;
    const { dragBar, target } = elements;

    // 只响应主指针，避免右键或辅助鼠标键误触发侧栏调整。
    if (event.button !== 0 || isDragging.value || !dragBar || !target) return;

    event.preventDefault();
    event.stopPropagation();

    isDragging.value = true;

    const startX = event.clientX;
    const startWidth = target.getBoundingClientRect().width;
    const startLeft = dragBar.offsetLeft;

    dragBar.classList.add('bg-primary');
    dragBar.classList.remove('bg-primary/30');

    const dragBarTransition = dragBar.style.transition;
    const targetTransition = target.style.transition;

    dragBar.style.transition = 'none';
    target.style.transition = 'none';

    dragOverlay = document.createElement('div');
    dragOverlay.style.position = 'fixed';
    dragOverlay.style.inset = '0';
    dragOverlay.style.zIndex = '9999';
    dragOverlay.style.cursor = 'col-resize';
    dragOverlay.style.userSelect = 'none';
    dragOverlay.style.outline = 'none';
    dragOverlay.tabIndex = -1;
    dragOverlay.style.background = 'rgba(0,0,0,0)';
    document.body.append(dragOverlay);

    const onPointerMove = (moveEvent: PointerEvent) => {
      if (!isDragging.value || !dragBar || !target) {
        endDrag();
        return;
      }

      const deltaX = moveEvent.clientX - startX;
      let currentWidth = startWidth + deltaX;

      const isOutOfMin = currentWidth < min;
      const isOutOfMax = currentWidth > max;
      const isOutOfBounds = isOutOfMin || isOutOfMax;

      if (isOutOfMin) currentWidth = min;
      if (isOutOfMax) currentWidth = max;

      if (dragOverlay)
        dragOverlay.style.cursor = isOutOfBounds ? 'not-allowed' : 'col-resize';

      // 拖动过程中只移动拖拽条，避免侧栏实时改宽导致 Header 和内容反复重排。
      dragBar.style.left = `${startLeft + (currentWidth - startWidth)}px`;

      if (isOutOfBounds) {
        dragBar.classList.add('bg-primary/30');
        dragBar.classList.remove('bg-primary');
      } else {
        dragBar.classList.add('bg-primary');
        dragBar.classList.remove('bg-primary/30');
      }
    };

    const onPointerUp = (upEvent: PointerEvent) => {
      if (!isDragging.value || !dragBar || !target) {
        endDrag();
        return;
      }

      const deltaX = upEvent.clientX - startX;
      let newWidth = startWidth + deltaX;

      newWidth = Math.min(max, Math.max(min, newWidth));

      dragBar.classList.remove('bg-primary', 'bg-primary/30');

      try {
        onDrag?.(Math.round(newWidth));
      } finally {
        endDrag();
      }
    };

    const onKeyDown = (keyboardEvent: KeyboardEvent) => {
      if (keyboardEvent.key === 'Escape') endDrag();
    };

    const stopListeners = [
      useEventListener(document, 'pointermove', onPointerMove),
      useEventListener(document, 'pointerup', onPointerUp),
      useEventListener(document, 'pointercancel', endDrag),
      useEventListener(document, 'keydown', onKeyDown),
    ];

    cleanup = () => {
      if (!cleanup) return;

      stopListeners.forEach((stop) => stop());

      if (dragBar) {
        dragBar.style.transition = dragBarTransition;
        dragBar.classList.remove('bg-primary', 'bg-primary/30');
      }

      if (target) {
        target.style.transition = targetTransition;
      }

      if (dragOverlay) {
        dragOverlay.remove();
        dragOverlay = null;
      }

      isDragging.value = false;
      cleanup = null;
    };
  };

  const endDrag = () => {
    cleanup?.();
  };

  return {
    startDrag,
    endDrag,
    get isDragging() {
      return isDragging.value;
    },
  };
}
