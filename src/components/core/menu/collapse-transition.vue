<script setup lang="ts">
import type { RendererElement } from 'vue';

defineOptions({ name: 'QinMenuCollapseTransition' });

const animationFrames = new WeakMap<RendererElement, number>();

function cancelFrame(element: RendererElement) {
  const frame = animationFrames.get(element);
  if (frame !== undefined) cancelAnimationFrame(frame);
  animationFrames.delete(element);
}

function scheduleFrame(element: RendererElement, callback: () => void) {
  cancelFrame(element);
  animationFrames.set(
    element,
    requestAnimationFrame(() => {
      animationFrames.delete(element);
      callback();
    }),
  );
}

/**
 * 恢复动画前的行内样式。
 * 菜单可能被快速连续切换，因此取消动画时也必须完整复位，避免残留高度。
 */
function reset(element: RendererElement) {
  cancelFrame(element);
  element.style.maxHeight = '';
  element.style.overflow = element.dataset.oldOverflow ?? '';
  element.style.paddingTop = element.dataset.oldPaddingTop ?? '';
  element.style.paddingBottom = element.dataset.oldPaddingBottom ?? '';
  element.style.marginTop = element.dataset.oldMarginTop ?? '';
  element.style.marginBottom = element.dataset.oldMarginBottom ?? '';
}

function rememberBoxStyle(element: RendererElement) {
  element.dataset.oldPaddingTop = element.style.paddingTop;
  element.dataset.oldPaddingBottom = element.style.paddingBottom;
  element.dataset.oldMarginTop = element.style.marginTop;
  element.dataset.oldMarginBottom = element.style.marginBottom;
}

const transitionHooks = {
  beforeEnter(element: RendererElement) {
    rememberBoxStyle(element);
    element.dataset.oldOverflow = element.style.overflow;
    element.style.maxHeight = '0';
    element.style.overflow = 'hidden';
    element.style.paddingTop = '0';
    element.style.paddingBottom = '0';
    element.style.marginTop = '0';
    element.style.marginBottom = '0';
  },
  enter(element: RendererElement) {
    scheduleFrame(element, () => {
      element.style.maxHeight = `${element.scrollHeight}px`;
      element.style.paddingTop = element.dataset.oldPaddingTop ?? '';
      element.style.paddingBottom = element.dataset.oldPaddingBottom ?? '';
      element.style.marginTop = element.dataset.oldMarginTop ?? '';
      element.style.marginBottom = element.dataset.oldMarginBottom ?? '';
    });
  },
  afterEnter: reset,
  enterCancelled: reset,
  beforeLeave(element: RendererElement) {
    rememberBoxStyle(element);
    element.dataset.oldOverflow = element.style.overflow;
    element.style.maxHeight = `${element.scrollHeight}px`;
    element.style.overflow = 'hidden';
  },
  leave(element: RendererElement) {
    // 先读取完整高度，再在下一帧收起，确保浏览器能够生成过渡帧。
    scheduleFrame(element, () => {
      element.style.maxHeight = '0';
      element.style.paddingTop = '0';
      element.style.paddingBottom = '0';
      element.style.marginTop = '0';
      element.style.marginBottom = '0';
    });
  },
  afterLeave: reset,
  leaveCancelled: reset,
};
</script>

<template>
  <Transition
    enter-active-class="transition-collapse overflow-hidden"
    leave-active-class="transition-collapse overflow-hidden"
    v-on="transitionHooks"
  >
    <slot />
  </Transition>
</template>
