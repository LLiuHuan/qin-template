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

/**
 * 布局卸载时强制结算挂起的确认并重置串行队列。
 *
 * 弹窗宿主（BasicLayout）只覆盖登录后的布局，会话过期、跨标签退出登录等场景会在
 * 弹窗未点选时直接卸载布局：此时 pending 永远不会被 resolve，`confirmationQueue`
 * 也永久停在这次等待上，之后任何导航都会静默卡死，只能整页刷新。
 * 因此这里用「视为取消」结算挂起项，并把队列恢复为已完成状态。
 */
function resetPageLeaveState(): void {
  // 只在确实挂起时结算，正常卸载不会误触任何并发中的确认。
  pendingConfirmation.value?.resolve(false);
  pendingConfirmation.value = undefined;
  dirtyPages.clear();
  confirmationQueue = Promise.resolve();
}

/** 页面表单只需要提供 dirty 状态，具体拦截由布局、路由和标签栏统一完成。 */
function usePageLeaveGuard(
  dirty: MaybeRefOrGetter<boolean>,
  options: PageLeaveGuardOptions = {},
) {
  const route = useRoute();
  // 未显式传 key 时，在首次执行（挂载）时固化当时的 route.fullPath 快照。
  // 若继续跟随路由变化：keep-alive 下切页签只改变路由而不销毁组件，watch 会把
  // dirty 从旧地址迁移到新地址，旧页面的未保存拦截反而丢失。显式传入 key 时
  // 保持响应式，供同一页面内多个表单用更细粒度的键区分。
  let frozenKey: string | undefined;
  const key = computed(() => {
    if (options.key) return toValue(options.key);
    frozenKey ??= route.fullPath;
    return frozenKey;
  });
  // 记录最近一次真正注册的键，卸载时清理的必须是它（默认分支即上面的固化键）。
  let registeredKey: string | undefined;

  watch(
    [key, () => toValue(dirty), () => toValue(options.message)],
    ([currentKey, isDirty, message], previous) => {
      const previousKey = previous?.[0];
      if (previousKey && previousKey !== currentKey)
        dirtyPages.delete(previousKey);
      registeredKey = currentKey;
      setPageDirty(currentKey, isDirty, message);
    },
    { immediate: true },
  );

  onScopeDispose(() => {
    const disposedKey = registeredKey ?? key.value;
    if (disposedKey) dirtyPages.delete(disposedKey);
  });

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
  resetPageLeaveState,
  resolvePageLeaveConfirmation,
  setPageDirty,
  usePageLeaveConfirmationState,
  usePageLeaveGuard,
};
export type { PageLeaveGuardOptions };
