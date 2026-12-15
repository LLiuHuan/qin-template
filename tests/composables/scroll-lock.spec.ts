import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EffectScope, Ref } from 'vue';
import { effectScope, nextTick, ref } from 'vue';

import type {
  ScrollLockStyle,
  ScrollLockTarget,
} from '@/composables/use-scroll-lock';
import {
  isScrollLocked,
  LAYOUT_SCROLL_LOCK_RELEASE_DELAY,
  lockLayoutScroll,
  lockScroll,
  resolveScrollbarCompensation,
  useLayoutScrollLock,
} from '@/composables/use-scroll-lock';

interface TargetOptions {
  clientWidth?: number;
  offsetWidth?: number;
  style?: Partial<ScrollLockStyle>;
}

/**
 * 构造满足锁定所需结构的最小目标。
 * 测试环境是 node（没有 DOM），因此用普通对象代替真实元素验证计数与补偿逻辑。
 */
function createTarget(options: TargetOptions = {}): ScrollLockTarget {
  const { clientWidth = 1000, offsetWidth = 1000, style } = options;

  return {
    clientWidth,
    offsetWidth,
    style: {
      overflow: '',
      paddingRight: '',
      scrollbarGutter: '',
      ...style,
    },
  };
}

describe('resolveScrollbarCompensation', () => {
  it('returns the scrollbar width when the scrollbar takes up space', () => {
    expect(
      resolveScrollbarCompensation({ clientWidth: 985, offsetWidth: 1000 }),
    ).toBe(15);
  });

  it('returns 0 when no scrollbar takes up space', () => {
    expect(
      resolveScrollbarCompensation({ clientWidth: 1000, offsetWidth: 1000 }),
    ).toBe(0);
  });

  it('returns 0 when the measurements are inconsistent', () => {
    expect(
      resolveScrollbarCompensation({ clientWidth: 1000, offsetWidth: 985 }),
    ).toBe(0);
  });

  it('returns 0 when a stable gutter is already reserved', () => {
    const target = { clientWidth: 985, offsetWidth: 1000 };

    expect(resolveScrollbarCompensation(target, 'stable')).toBe(0);
    expect(resolveScrollbarCompensation(target, 'both-edges stable')).toBe(0);
    expect(resolveScrollbarCompensation(target, 'STABLE')).toBe(0);
  });
});

describe('lockScroll', () => {
  it('hides overflow and compensates the scrollbar width', () => {
    const target = createTarget({ clientWidth: 985, offsetWidth: 1000 });

    const release = lockScroll(target);

    expect(target.style.overflow).toBe('hidden');
    expect(target.style.paddingRight).toBe('15px');
    expect(isScrollLocked(target)).toBe(true);

    release();

    expect(target.style.overflow).toBe('');
    expect(target.style.paddingRight).toBe('');
    expect(isScrollLocked(target)).toBe(false);
  });

  it('adds the compensation to the existing padding', () => {
    const target = createTarget({
      clientWidth: 985,
      offsetWidth: 1000,
      style: { paddingRight: '4px' },
    });

    const release = lockScroll(target);

    expect(target.style.paddingRight).toBe('19px');

    release();

    expect(target.style.paddingRight).toBe('4px');
  });

  it('treats an unparsable padding as 0', () => {
    const target = createTarget({
      clientWidth: 985,
      offsetWidth: 1000,
      style: { paddingRight: 'auto' },
    });

    const release = lockScroll(target);

    expect(target.style.paddingRight).toBe('15px');

    release();

    expect(target.style.paddingRight).toBe('auto');
  });

  it('only restores styles after every lock is released', () => {
    const target = createTarget({ clientWidth: 985, offsetWidth: 1000 });

    const firstRelease = lockScroll(target);
    const secondRelease = lockScroll(target);

    firstRelease();

    expect(isScrollLocked(target)).toBe(true);
    expect(target.style.overflow).toBe('hidden');
    expect(target.style.paddingRight).toBe('15px');

    secondRelease();

    expect(isScrollLocked(target)).toBe(false);
    expect(target.style.overflow).toBe('');
    expect(target.style.paddingRight).toBe('');
  });

  it('counts one lock only once when the release is called twice', () => {
    const target = createTarget();

    const firstRelease = lockScroll(target);
    lockScroll(target);

    firstRelease();
    firstRelease();

    expect(isScrollLocked(target)).toBe(true);
  });

  it('keeps the inline scrollbar gutter untouched', () => {
    const target = createTarget({ style: { scrollbarGutter: 'stable' } });

    const release = lockScroll(target);

    expect(target.style.scrollbarGutter).toBe('stable');

    release();

    expect(target.style.scrollbarGutter).toBe('stable');
  });
});

describe('isScrollLocked', () => {
  it('reflects the lock state of the element', () => {
    const target = createTarget();

    expect(isScrollLocked(target)).toBe(false);

    const release = lockScroll(target);

    expect(isScrollLocked(target)).toBe(true);

    release();

    expect(isScrollLocked(target)).toBe(false);
  });
});

describe('lockLayoutScroll', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns a no-op release when there is no document', () => {
    vi.stubGlobal('document', undefined);

    const release = lockLayoutScroll();

    expect(() => {
      release();
    }).not.toThrow();
  });

  it('returns a no-op release when the layout scroller is missing', () => {
    vi.stubGlobal('document', { querySelector: () => null });

    const release = lockLayoutScroll();

    expect(typeof release).toBe('function');
    expect(() => {
      release();
    }).not.toThrow();
  });

  it('locks the element marked as layout scroller', () => {
    const target = createTarget({ clientWidth: 985, offsetWidth: 1000 });
    const querySelector = vi.fn(() => target);
    vi.stubGlobal('document', { querySelector });

    const release = lockLayoutScroll();

    expect(querySelector).toHaveBeenCalledWith('[data-layout-scroller]');
    expect(isScrollLocked(target)).toBe(true);
    expect(target.style.overflow).toBe('hidden');
    expect(target.style.paddingRight).toBe('15px');

    release();

    expect(isScrollLocked(target)).toBe(false);
    expect(target.style.overflow).toBe('');
  });
});

describe('useLayoutScrollLock', () => {
  afterEach(() => {
    // 延迟释放用 fake timers 验证，用例结束必须还原，避免影响其它用例
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** 在独立 scope 里运行组合式函数，便于用例结束时统一释放锁与 watch。 */
  function setupScrollLock(open: Ref<boolean>): EffectScope {
    const scope = effectScope();
    scope.run(() => {
      useLayoutScrollLock(open);
    });
    return scope;
  }

  it('keeps the lock during the close animation and releases after the delay', async () => {
    vi.useFakeTimers();

    const target = createTarget();
    vi.stubGlobal('document', { querySelector: () => target });

    const open = ref(false);
    const scope = setupScrollLock(open);

    open.value = true;
    await nextTick();

    expect(isScrollLocked(target)).toBe(true);

    open.value = false;
    await nextTick();

    // 关闭动画仍在播放：立即释放会让背景滚动条闪现、动画中可拖背景
    expect(isScrollLocked(target)).toBe(true);
    expect(target.style.overflow).toBe('hidden');

    vi.advanceTimersByTime(LAYOUT_SCROLL_LOCK_RELEASE_DELAY - 1);
    expect(isScrollLocked(target)).toBe(true);

    vi.advanceTimersByTime(1);

    expect(isScrollLocked(target)).toBe(false);
    expect(target.style.overflow).toBe('');

    scope.stop();
  });

  it('cancels the delayed release when reopened during the close animation', async () => {
    vi.useFakeTimers();

    const target = createTarget();
    vi.stubGlobal('document', { querySelector: () => target });

    const open = ref(false);
    const scope = setupScrollLock(open);

    open.value = true;
    await nextTick();
    open.value = false;
    await nextTick();
    open.value = true;
    await nextTick();

    vi.advanceTimersByTime(LAYOUT_SCROLL_LOCK_RELEASE_DELAY * 2);

    // 定时器已被取消：锁没有在中途释放，也没有因为重新打开而重复计数
    expect(isScrollLocked(target)).toBe(true);
    expect(target.style.overflow).toBe('hidden');

    open.value = false;
    await nextTick();
    vi.advanceTimersByTime(LAYOUT_SCROLL_LOCK_RELEASE_DELAY);

    expect(isScrollLocked(target)).toBe(false);
    expect(target.style.overflow).toBe('');

    scope.stop();
  });

  it('releases the lock when the scope is disposed', async () => {
    const target = createTarget();
    vi.stubGlobal('document', { querySelector: () => target });

    const open = ref(false);
    const scope = setupScrollLock(open);

    open.value = true;
    await nextTick();

    expect(isScrollLocked(target)).toBe(true);

    scope.stop();

    expect(isScrollLocked(target)).toBe(false);
  });

  it('releases immediately on dispose and cancels the pending delay', async () => {
    vi.useFakeTimers();

    const target = createTarget();
    vi.stubGlobal('document', { querySelector: () => target });

    const open = ref(false);
    const scope = setupScrollLock(open);

    open.value = true;
    await nextTick();
    open.value = false;
    await nextTick();

    expect(isScrollLocked(target)).toBe(true);

    scope.stop();

    // 组件卸载不等待动画：立即释放，且定时器已取消
    expect(isScrollLocked(target)).toBe(false);
    expect(target.style.overflow).toBe('');

    vi.advanceTimersByTime(LAYOUT_SCROLL_LOCK_RELEASE_DELAY);

    expect(isScrollLocked(target)).toBe(false);
    expect(target.style.overflow).toBe('');
  });

  it('does not cache the no-op release when the container mounts later', async () => {
    const target = createTarget();
    let scroller: ScrollLockTarget | null = null;
    vi.stubGlobal('document', { querySelector: () => scroller });

    const open = ref(false);
    const scope = setupScrollLock(open);

    open.value = true;
    await nextTick();

    // 容器尚未挂载：只记空锁，不修改任何元素
    expect(isScrollLocked(target)).toBe(false);

    // 关闭再打开时容器已经挂载：必须重新解析，而不是复用缓存的空操作
    scroller = target;

    open.value = false;
    await nextTick();
    open.value = true;
    await nextTick();

    expect(isScrollLocked(target)).toBe(true);
    expect(target.style.overflow).toBe('hidden');

    scope.stop();

    expect(isScrollLocked(target)).toBe(false);
  });

  it('rolls back the old element and locks the new one when the container is replaced', async () => {
    vi.useFakeTimers();

    const first = createTarget({ clientWidth: 985, offsetWidth: 1000 });
    const second = createTarget({ clientWidth: 985, offsetWidth: 1000 });
    let scroller: ScrollLockTarget = first;
    vi.stubGlobal('document', { querySelector: () => scroller });

    const open = ref(false);
    const scope = setupScrollLock(open);

    open.value = true;
    await nextTick();

    expect(isScrollLocked(first)).toBe(true);
    expect(first.style.overflow).toBe('hidden');
    expect(first.style.paddingRight).toBe('15px');

    // headerFixed / isFullContent 切换：data-layout-scroller 换到新元素上
    scroller = second;

    open.value = false;
    await nextTick();

    // 关闭动画期间旧元素仍锁定，避免滚动条闪现
    expect(isScrollLocked(first)).toBe(true);

    open.value = true;
    await nextTick();

    // 旧元素的内联样式已回滚，锁转移到新元素，同一时刻只有一个元素被锁
    expect(isScrollLocked(first)).toBe(false);
    expect(first.style.overflow).toBe('');
    expect(first.style.paddingRight).toBe('');
    expect(isScrollLocked(second)).toBe(true);
    expect(second.style.overflow).toBe('hidden');

    open.value = false;
    await nextTick();
    vi.advanceTimersByTime(LAYOUT_SCROLL_LOCK_RELEASE_DELAY);

    expect(isScrollLocked(second)).toBe(false);
    expect(second.style.overflow).toBe('');

    scope.stop();
  });

  it('keeps the existing lock while the scroller is briefly missing', async () => {
    vi.useFakeTimers();

    const target = createTarget();
    let scroller: ScrollLockTarget | null = target;
    vi.stubGlobal('document', { querySelector: () => scroller });

    const open = ref(false);
    const scope = setupScrollLock(open);

    open.value = true;
    await nextTick();

    expect(isScrollLocked(target)).toBe(true);

    // 重排瞬间查不到容器，但已锁元素仍在文档中：继续持有旧锁，避免空窗期滚动
    scroller = null;

    open.value = false;
    await nextTick();
    open.value = true;
    await nextTick();

    expect(isScrollLocked(target)).toBe(true);
    expect(target.style.overflow).toBe('hidden');

    open.value = false;
    await nextTick();
    vi.advanceTimersByTime(LAYOUT_SCROLL_LOCK_RELEASE_DELAY);

    expect(isScrollLocked(target)).toBe(false);

    scope.stop();
  });

  it('does not leak the count when toggled repeatedly', async () => {
    vi.useFakeTimers();

    const target = createTarget();
    vi.stubGlobal('document', { querySelector: () => target });

    const open = ref(false);
    const scope = setupScrollLock(open);

    for (let index = 0; index < 3; index += 1) {
      open.value = true;
      await nextTick();

      expect(isScrollLocked(target)).toBe(true);

      open.value = false;
      await nextTick();

      // 延迟释放期间仍持有锁，动画结束后才真正释放
      expect(isScrollLocked(target)).toBe(true);

      vi.advanceTimersByTime(LAYOUT_SCROLL_LOCK_RELEASE_DELAY);

      expect(isScrollLocked(target)).toBe(false);
    }

    scope.stop();
  });

  it('does not touch the layout scroller while closed', async () => {
    const querySelector = vi.fn(() => null);
    vi.stubGlobal('document', { querySelector });

    const open = ref(false);
    const scope = setupScrollLock(open);

    await nextTick();

    expect(querySelector).not.toHaveBeenCalled();

    scope.stop();
  });
});
