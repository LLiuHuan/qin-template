<script setup lang="ts">
import { computed } from 'vue';

import { Toaster } from '@/components/ui/sonner';
import { $t } from '@/locales';
import { useSettingStore } from '@/store/modules/setting';
import { dismissNotification } from './notification';

defineOptions({ name: 'QinToaster' });

const settingStore = useSettingStore();
const theme = computed(() => (settingStore.isDark ? 'dark' : 'light'));
const toastOptions = {
  classes: {
    content: '!select-text',
    description: 'cursor-text !select-text',
    title: 'cursor-text !select-text',
    toast: 'cursor-pointer !touch-auto !select-text',
  },
  dismissible: false,
};

const LONG_PRESS_DURATION = 500;
const POINTER_MOVE_TOLERANCE = 8;
const SYNTHETIC_CLICK_TIMEOUT = 1000;

interface ToastPressState {
  moved: boolean;
  pointerId: number;
  startedAt: number;
  startX: number;
  startY: number;
  toastElement: HTMLElement;
}

let pressState: ToastPressState | undefined;
let ignoredToastClick: HTMLElement | undefined;
let ignoredToastClickTimer:
  | ReturnType<typeof globalThis.setTimeout>
  | undefined;

function getToastElement(target: EventTarget | null): HTMLElement | undefined {
  return target instanceof Element
    ? (target.closest<HTMLElement>('[data-sonner-toast]') ?? undefined)
    : undefined;
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  return Boolean(
    target instanceof Element &&
    target.closest(
      'a, button, input, select, textarea, [contenteditable="true"]',
    ),
  );
}

function handlePointerdown(event: PointerEvent): void {
  if (
    !event.isPrimary ||
    event.button !== 0 ||
    isInteractiveTarget(event.target)
  )
    return;
  const toastElement = getToastElement(event.target);
  if (!toastElement) return;
  // Sonner 默认让 Toast 可聚焦；模态弹窗会把该焦点拉回并清空原生文字选择。
  toastElement.removeAttribute('tabindex');

  pressState = {
    moved: false,
    pointerId: event.pointerId,
    startedAt: event.timeStamp,
    startX: event.clientX,
    startY: event.clientY,
    toastElement,
  };
}

function handlePointermove(event: PointerEvent): void {
  const state = pressState;
  if (!state || state.pointerId !== event.pointerId || state.moved) return;
  state.moved =
    Math.hypot(event.clientX - state.startX, event.clientY - state.startY) >
    POINTER_MOVE_TOLERANCE;
}

function handlePointerup(event: PointerEvent): void {
  const state = pressState;
  if (!state || state.pointerId !== event.pointerId) return;

  const hasSelection = Boolean(globalThis.getSelection()?.toString().trim());
  const pressDuration = event.timeStamp - state.startedAt;
  const releasedOnSameToast =
    getToastElement(event.target) === state.toastElement;
  const shouldDismiss =
    !state.moved &&
    pressDuration < LONG_PRESS_DURATION &&
    !hasSelection &&
    releasedOnSameToast;
  pressState = undefined;
  if (shouldDismiss) {
    dismissToastElement(state.toastElement);
    return;
  }
  if (
    !hasSelection &&
    releasedOnSameToast &&
    (state.moved || pressDuration >= LONG_PRESS_DURATION)
  ) {
    selectToastText(state.toastElement);
  }
  ignoreNextToastClick(state.toastElement);
}

function handlePointercancel(event: PointerEvent): void {
  if (pressState?.pointerId === event.pointerId) pressState = undefined;
}

function dismissToastElement(toastElement: HTMLElement): void {
  dismissNotification(toastElement.dataset.testid);
}

function selectToastText(toastElement: HTMLElement): void {
  globalThis.setTimeout(() => {
    const content = toastElement.querySelector('[data-content]');
    if (!content?.isConnected) return;
    const selection = globalThis.getSelection();
    if (!selection) return;
    const range = document.createRange();
    range.selectNodeContents(content);
    selection.removeAllRanges();
    selection.addRange(range);
  }, 0);
}

function ignoreNextToastClick(toastElement: HTMLElement): void {
  ignoredToastClick = toastElement;
  globalThis.clearTimeout(ignoredToastClickTimer);
  ignoredToastClickTimer = globalThis.setTimeout(() => {
    if (ignoredToastClick === toastElement) ignoredToastClick = undefined;
    ignoredToastClickTimer = undefined;
  }, SYNTHETIC_CLICK_TIMEOUT);
}

function handleClick(event: MouseEvent): void {
  if (isInteractiveTarget(event.target)) return;
  const toastElement = getToastElement(event.target);
  if (!toastElement) return;

  if (ignoredToastClick === toastElement) {
    globalThis.clearTimeout(ignoredToastClickTimer);
    ignoredToastClick = undefined;
    ignoredToastClickTimer = undefined;
    return;
  }
  if (globalThis.getSelection()?.toString().trim()) return;
  dismissToastElement(toastElement);
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  const toastElement = getToastElement(event.target);
  if (!toastElement) return;
  event.preventDefault();
  dismissToastElement(toastElement);
}
</script>

<template>
  <div
    class="contents"
    @click.capture="handleClick"
    @keydown.capture="handleKeydown"
    @pointercancel.capture="handlePointercancel"
    @pointerdown="handlePointerdown"
    @pointermove.capture="handlePointermove"
    @pointerup="handlePointerup"
  >
    <Toaster
      class="pointer-events-auto"
      :container-aria-label="$t('header.notification')"
      :duration="4000"
      position="top-center"
      rich-colors
      :theme="theme"
      :toast-options="toastOptions"
    />
  </div>
</template>
