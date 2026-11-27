import type { Ref } from 'vue';
import { useEventListener } from '@vueuse/core';

/** 这些容器自己处理 Esc，内容最大化时不能再被它抢走。 */
const ESC_OWNED_SELECTOR = [
  '[role="dialog"][data-state="open"]',
  '[role="alertdialog"][data-state="open"]',
  '[data-slot="dialog-content"][data-state="open"]',
  '[data-slot="sheet-content"][data-state="open"]',
  '.n-modal',
  '.n-drawer',
  '.ant-modal-root',
  '.el-overlay.is-message-box',
  '.t-dialog__ctx',
].join(',');

/**
 * 按键是否发生在"自己处理 Esc"的浮层里。
 *
 * 弹窗、抽屉、命令面板都靠 Esc 关闭，它们抢在最大化之前是符合直觉的；否则一次
 * 按键会同时关掉弹窗和还原最大化。
 */
export function isEscapeOwnedByOverlay(origin: unknown): boolean {
  if (typeof Element === 'undefined') return false;
  if (!(origin instanceof Element)) return false;
  return Boolean(origin.closest(ESC_OWNED_SELECTOR));
}

/**
 * 这次 Esc 是否该由"还原最大化"消费。
 *
 * 抽成纯函数是为了能在没有 DOM 的 node 环境里直接断言判定规则；真正的监听
 * 装配在 `useMaximizeEscape` 里。
 */
export function shouldConsumeMaximizeEscape(
  event: Pick<KeyboardEvent, 'defaultPrevented' | 'key'>,
  options: { enabled: boolean; origin?: unknown },
): boolean {
  if (!options.enabled) return false;
  if (event.key !== 'Escape' || event.defaultPrevented) return false;
  if (isEscapeOwnedByOverlay(options.origin)) return false;
  return true;
}

export interface UseMaximizeEscapeOptions {
  /** 是否处于最大化；为 `false` 时不响应。 */
  enabled: Readonly<Ref<boolean>>;
  /** 命中 Esc 时调用，通常是把 `enabled` 置回 `false`。 */
  onEscape: () => void;
}

/**
 * 内容最大化时支持按 Esc 还原。
 *
 * 键盘用户在最大化后不必再把鼠标点回标签栏的小按钮。最大化区域铺满视口，
 * 所以这里不按"焦点在不在区域内"过滤——导航后焦点常常落在 `body` 上，按区域
 * 判断反而会让 Esc 失效；只排除自己处理 Esc 的浮层。
 */
export function useMaximizeEscape({
  enabled,
  onEscape,
}: UseMaximizeEscapeOptions) {
  return useEventListener(
    globalThis as unknown as EventTarget,
    'keydown',
    (event: KeyboardEvent) => {
      if (
        !shouldConsumeMaximizeEscape(event, {
          enabled: enabled.value,
          origin: event.composedPath()[0],
        })
      ) {
        return;
      }

      event.preventDefault();
      onEscape();
    },
    { capture: true },
  );
}
