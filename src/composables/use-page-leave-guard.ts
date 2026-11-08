import type { MaybeRefOrGetter } from 'vue';

import {
  computed,
  onScopeDispose,
  reactive,
  readonly,
  shallowRef,
  toValue,
  watch,
} from 'vue';
import { useRoute } from 'vue-router';

interface DirtyPage {
  key: string;
  message?: string;
}

interface PendingConfirmation {
  message?: string;
  resolve: (confirmed: boolean) => void;
}

interface PageLeaveGuardOptions {
  /** 默认使用当前完整路由；同一页面存在多个表单时可以传入更细粒度的键。 */
  key?: MaybeRefOrGetter<string>;
  message?: MaybeRefOrGetter<string | undefined>;
}

const dirtyPages = reactive(new Map<string, DirtyPage>());
const pendingConfirmation = shallowRef<PendingConfirmation>();
let confirmationQueue: Promise<unknown> = Promise.resolve();
let beforeUnloadInstalled = false;

function installBeforeUnloadGuard(): void {
  if (
    beforeUnloadInstalled ||
    typeof globalThis.addEventListener !== 'function'
  )
    return;
  beforeUnloadInstalled = true;
  globalThis.addEventListener('beforeunload', (event) => {
    if (!dirtyPages.size) return;
    event.preventDefault();
    event.returnValue = '';
  });
}

function setPageDirty(key: string, dirty: boolean, message?: string): void {
  if (!key) return;
  if (dirty) {
    installBeforeUnloadGuard();
    dirtyPages.set(key, { key, message });
    return;
  }
  dirtyPages.delete(key);
}

function clearDirtyPages(keys?: readonly string[]): void {
  if (!keys) {
    dirtyPages.clear();
    return;
  }
  for (const key of keys) dirtyPages.delete(key);
}

function getDirtyPages(keys?: readonly string[]): DirtyPage[] {
  if (!keys) return [...dirtyPages.values()];
  const keySet = new Set(keys);
  return [...dirtyPages.values()].filter((page) => keySet.has(page.key));
}

/**
 * 在路由跳转、标签关闭、刷新和退出登录前执行同一套离开确认。
 *
 * 确认请求串行处理，避免一次操作同时触发路由守卫和标签关闭而叠加弹窗；用户
 * 确认后清除对应脏状态，使随后发生的路由跳转不会再次询问。
 */
function confirmPageLeave(keys?: readonly string[]): Promise<boolean> {
  const run = async (): Promise<boolean> => {
    const pages = getDirtyPages(keys);
    if (!pages.length) return true;

    const confirmed = await new Promise<boolean>((resolve) => {
      pendingConfirmation.value = {
        message: pages.find((page) => page.message)?.message,
        resolve,
      };
    });
    pendingConfirmation.value = undefined;
    if (confirmed) clearDirtyPages(pages.map((page) => page.key));
    return confirmed;
  };

  const result = confirmationQueue.then(run, run);
  confirmationQueue = result.catch(() => undefined);
  return result;
}

function resolvePageLeaveConfirmation(confirmed: boolean): void {
  pendingConfirmation.value?.resolve(confirmed);
}

/** 页面表单只需要提供 dirty 状态，具体拦截由布局、路由和标签栏统一完成。 */
function usePageLeaveGuard(
  dirty: MaybeRefOrGetter<boolean>,
  options: PageLeaveGuardOptions = {},
) {
  const route = useRoute();
  const key = computed(() =>
    options.key ? toValue(options.key) : route.fullPath,
  );

  watch(
    [key, () => toValue(dirty), () => toValue(options.message)],
    ([currentKey, isDirty, message], previous) => {
      const previousKey = previous?.[0];
      if (previousKey && previousKey !== currentKey)
        dirtyPages.delete(previousKey);
      setPageDirty(currentKey, Boolean(isDirty), message);
    },
    { immediate: true },
  );

  onScopeDispose(() => dirtyPages.delete(key.value));

  return {
    clear: () => setPageDirty(key.value, false),
    isDirty: computed(() => dirtyPages.has(key.value)),
  };
}

function usePageLeaveConfirmationState() {
  return {
    pendingConfirmation: readonly(pendingConfirmation),
    resolvePageLeaveConfirmation,
  };
}

export {
  clearDirtyPages,
  confirmPageLeave,
  resolvePageLeaveConfirmation,
  setPageDirty,
  usePageLeaveConfirmationState,
  usePageLeaveGuard,
};
export type { PageLeaveGuardOptions };
