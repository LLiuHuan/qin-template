import { createApp, effectScope, nextTick, reactive, ref } from 'vue';
import type { RouteLocationNormalizedLoaded } from 'vue-router';
import { routeLocationKey } from 'vue-router';
import { beforeEach, describe, expect, it } from 'vitest';

import {
  clearDirtyPages,
  confirmPageLeave,
  resetPageLeaveState,
  resolvePageLeaveConfirmation,
  setPageDirty,
  usePageLeaveConfirmationState,
  usePageLeaveGuard,
} from '@/composables/use-page-leave-guard';

const { pendingConfirmation } = usePageLeaveConfirmationState();

/** 每例从干净状态开始：模块级 Map/队列/挂起项会跨用例保留。 */
beforeEach(resetPageLeaveState);

describe('page leave guard', () => {
  it('clears confirmed dirty pages and does not ask twice', async () => {
    setPageDirty('/form', true);
    const confirmation = confirmPageLeave(['/form']);
    await Promise.resolve();
    resolvePageLeaveConfirmation(true);

    await expect(confirmation).resolves.toBe(true);
    await expect(confirmPageLeave(['/form'])).resolves.toBe(true);
  });

  it('keeps dirty state when the user cancels', async () => {
    setPageDirty('/form', true);
    const firstConfirmation = confirmPageLeave(['/form']);
    await Promise.resolve();
    resolvePageLeaveConfirmation(false);
    await expect(firstConfirmation).resolves.toBe(false);

    const secondConfirmation = confirmPageLeave(['/form']);
    await Promise.resolve();
    resolvePageLeaveConfirmation(true);
    await expect(secondConfirmation).resolves.toBe(true);
  });

  it('skips confirmation when closing unrelated pages', async () => {
    setPageDirty('/form', true);
    await expect(confirmPageLeave(['/dashboard'])).resolves.toBe(true);
    clearDirtyPages();
  });
});

describe('resetPageLeaveState（布局卸载兜底）', () => {
  it('结算挂起的确认并让排队的导航继续，不再永久挂起', async () => {
    setPageDirty('/form', true);
    const pending = confirmPageLeave(['/form']);
    await Promise.resolve();
    expect(pendingConfirmation.value).toBeTruthy();

    // 弹窗未点选时布局卸载：后一条确认正排在挂起项之后。
    const queued = confirmPageLeave(['/form']);
    resetPageLeaveState();

    await expect(pending).resolves.toBe(false);
    // 队列已重置且 dirty 被清空，排队的导航可以继续走完而不是卡死。
    await expect(queued).resolves.toBe(true);
    expect(pendingConfirmation.value).toBeUndefined();
    await expect(confirmPageLeave(['/form'])).resolves.toBe(true);
  });
});

describe('usePageLeaveGuard 默认 key 固化', () => {
  it('切路由不会把 dirty 从挂载地址迁移到新地址', async () => {
    const route = reactive({ fullPath: '/form/alpha' });
    const app = createApp({ render: () => null });
    // 直接用 vue-router 的注入 key 提供路由对象，避免 mount 整个应用。
    app.provide(
      routeLocationKey,
      route as unknown as RouteLocationNormalizedLoaded,
    );

    const dirty = ref(true);
    const scope = effectScope();
    const guard = app.runWithContext(() =>
      scope.run(() => usePageLeaveGuard(dirty)),
    );
    expect(guard).toBeDefined();
    expect(guard?.isDirty.value).toBe(true);

    // keep-alive 页签切换只改变路由，组件不会重建。
    route.fullPath = '/form/beta';
    await nextTick();

    // 旧地址仍被拦截，说明 dirty 没有被迁移走。
    const confirmation = confirmPageLeave(['/form/alpha']);
    await Promise.resolve();
    expect(pendingConfirmation.value).toBeTruthy();
    resolvePageLeaveConfirmation(false);
    await expect(confirmation).resolves.toBe(false);

    // 新地址不应凭空变脏。
    await expect(confirmPageLeave(['/form/beta'])).resolves.toBe(true);

    // 卸载时清除的也是同一个固化键。
    scope.stop();
    await expect(confirmPageLeave(['/form/alpha'])).resolves.toBe(true);
  });
});
