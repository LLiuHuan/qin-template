import type { MaybeRefOrGetter } from 'vue';

import {
  getCurrentInstance,
  getCurrentScope,
  onMounted,
  onScopeDispose,
  toValue,
  watch,
} from 'vue';

/** 布局滚动容器上的标记属性，qin-layout 会把当前真正可滚动的容器标上它。 */
const LAYOUT_SCROLLER_SELECTOR = '[data-layout-scroller]';

/**
 * 关闭弹层后延迟释放锁的时长，与弹层 transition 时长（200ms）保持一致。
 * 立即释放会让关闭动画期间背景滚动条闪现、且动画中仍能拖动背景。
 */
const LAYOUT_SCROLL_LOCK_RELEASE_DELAY = 200;

/** 需要保存与恢复的内联样式字段。 */
interface ScrollLockStyle {
  overflow: string;
  paddingRight: string;
  scrollbarGutter: string;
}

/**
 * 加锁元素需要的最小结构。
 * 这里只声明用到的几个成员而不写 HTMLElement，是为了在没有 DOM 的 node 测试环境里
 * 可以直接用普通对象验证计数与补偿逻辑，运行时传入真实元素同样满足该结构。
 */
interface ScrollLockTarget {
  readonly clientWidth: number;
  readonly offsetWidth: number;
  style: ScrollLockStyle;
}

interface ScrollLockSnapshot {
  /** 加锁前的内联样式，全部释放后原样写回。 */
  savedStyle: ScrollLockStyle;
  /** 同一元素的重入计数，计数归零才真正恢复样式。 */
  count: number;
}

/** 元素 → 快照。使用 WeakMap，元素被销毁后不会残留引用。 */
const scrollLockSnapshots = new WeakMap<ScrollLockTarget, ScrollLockSnapshot>();

/** 空释放函数：找不到布局容器或没有 DOM 时返回它，调用方无需判空。 */
const NOOP_RELEASE = (): void => undefined;

/**
 * 读取元素计算后的 scrollbar-gutter。
 * 非 DOM 环境（node 单测、SSR）或传入的不是真实元素时返回空串，
 * 由调用方退化为用宽度差计算补偿。
 */
function readScrollbarGutter(target: ScrollLockTarget): string {
  if (
    typeof globalThis.getComputedStyle !== 'function' ||
    typeof Element === 'undefined' ||
    !(target instanceof Element)
  ) {
    return '';
  }

  try {
    return globalThis
      .getComputedStyle(target)
      .getPropertyValue('scrollbar-gutter');
  } catch {
    // 计算样式获取失败时按「没有预留槽位」处理，保证加锁流程不中断
    return '';
  }
}

/**
 * 计算锁定滚动时需要补到右侧的内边距。
 * - 元素已经通过 scrollbar-gutter: stable 预留了槽位：隐藏滚动条不会让内容变窄，补偿为 0；
 * - 否则用 offsetWidth - clientWidth 得到滚动条实际占宽，只有大于 0 才补偿。
 */
function resolveScrollbarCompensation(
  target: Pick<ScrollLockTarget, 'clientWidth' | 'offsetWidth'>,
  scrollbarGutter = '',
): number {
  // 多值写法（如 both-edges stable）也要识别出来
  if (scrollbarGutter.toLowerCase().includes('stable')) return 0;

  const scrollbarWidth = target.offsetWidth - target.clientWidth;

  return scrollbarWidth > 0 ? scrollbarWidth : 0;
}

/** 读取当前内联样式快照，释放时按它原样恢复。 */
function readInlineStyle(target: ScrollLockTarget): ScrollLockStyle {
  return {
    overflow: target.style.overflow,
    paddingRight: target.style.paddingRight,
    scrollbarGutter: target.style.scrollbarGutter,
  };
}

/** 真正加锁：只在计数从 0 变为 1 时执行一次。 */
function applyScrollLock(target: ScrollLockTarget): void {
  // 快照与补偿宽度都必须在改样式之前取，否则量到的是隐藏滚动条之后的宽度
  const savedStyle = readInlineStyle(target);
  const compensation = resolveScrollbarCompensation(
    target,
    readScrollbarGutter(target),
  );

  scrollLockSnapshots.set(target, { savedStyle, count: 1 });

  target.style.overflow = 'hidden';

  if (compensation > 0) {
    // 叠加在原有 padding-right 上，避免覆盖布局自身设置的内边距
    const currentPadding = Number.parseFloat(savedStyle.paddingRight);
    const basePadding = Number.isFinite(currentPadding) ? currentPadding : 0;

    target.style.paddingRight = `${basePadding + compensation}px`;
  }
}

/** 真正释放：只在计数归零时执行一次。 */
function releaseScrollLock(target: ScrollLockTarget): void {
  const snapshot = scrollLockSnapshots.get(target);

  if (!snapshot) return;

  snapshot.count -= 1;

  if (snapshot.count > 0) return;

  scrollLockSnapshots.delete(target);
  // scrollbar-gutter 本方案不会主动改动，仍然按快照写回，
  // 保证将来若在这里扩展也不会污染元素原有的内联样式
  target.style.overflow = snapshot.savedStyle.overflow;
  target.style.paddingRight = snapshot.savedStyle.paddingRight;
  target.style.scrollbarGutter = snapshot.savedStyle.scrollbarGutter;
}

/**
 * 生成释放函数。
 * 同一个释放函数被重复调用时只生效一次，避免调用方重复清理把计数减成负数。
 */
function createRelease(target: ScrollLockTarget): () => void {
  let released = false;

  return () => {
    if (released) return;

    released = true;
    releaseScrollLock(target);
  };
}

/**
 * 锁定指定元素的滚动（计数式）。
 * 同一元素被多处锁定时只有第一次真正修改样式，全部释放后恢复原样。
 */
function lockScroll(target: ScrollLockTarget): () => void {
  const snapshot = scrollLockSnapshots.get(target);

  if (snapshot) {
    snapshot.count += 1;
  } else {
    applyScrollLock(target);
  }

  return createRelease(target);
}

/** 判断元素当前是否处于滚动锁定状态。 */
function isScrollLocked(target: ScrollLockTarget): boolean {
  return scrollLockSnapshots.has(target);
}

/**
 * 读取布局滚动容器。
 * 没有 DOM（SSR、node 单测）或容器尚未挂载时返回 null。
 */
function queryLayoutScroller(): ScrollLockTarget | null {
  if (typeof document === 'undefined') return null;

  return document.querySelector<HTMLElement>(LAYOUT_SCROLLER_SELECTOR);
}

/**
 * 判断已锁元素是否仍可用。
 * 非真实元素（node 单测里的普通对象替身）无法做文档检查，直接视为可用；
 * 真实元素则要求仍在文档中，避免锁残留在被替换掉的旧容器上。
 */
function isTargetConnected(target: ScrollLockTarget): boolean {
  if (typeof Element === 'undefined' || !(target instanceof Element)) {
    return true;
  }

  return target.isConnected;
}

/**
 * 锁定布局滚动容器（qin-layout 中带 data-layout-scroller 的元素）。
 * 找不到容器（SSR、非布局页面、容器尚未挂载）时返回空释放函数，不抛错。
 */
function lockLayoutScroll(): () => void {
  const scroller = queryLayoutScroller();

  if (!scroller) return NOOP_RELEASE;

  return lockScroll(scroller);
}

/** 当前持有的布局滚动锁；`element` 为 null 表示解析到的是空操作。 */
interface HeldLayoutLock {
  /** 释放函数（可能是 `NOOP_RELEASE`）。 */
  release: () => void;
  /** 实际被锁的元素；容器未挂载时为 null。 */
  element: ScrollLockTarget | null;
}

/**
 * 覆盖层使用的组合式封装：open 为 true 时锁定布局滚动容器，为 false 时延迟释放。
 * - onMounted 兜底「初始就是打开状态」的场景（例如锁屏恢复登录状态），此时 setup 阶段容器可能还没进文档；
 * - watch 使用 post 刷新时机，保证覆盖层渲染完、容器已在文档中再查询；
 * - 关闭时延迟 `LAYOUT_SCROLL_LOCK_RELEASE_DELAY` 释放，等弹层 transition 播放完，
 *   期间若重新打开则取消定时器，避免滚动条闪现与动画中拖动背景；
 * - 空操作不缓存：容器尚未挂载时只记一把空锁，下次 acquire 时重新解析；
 * - 容器被替换（headerFixed / isFullContent 切换）时先回滚旧元素的内联样式，再锁新元素；
 * - onScopeDispose 兜底组件卸载，立即释放并取消定时器，避免计数泄漏导致布局永久无法滚动。
 */
function useLayoutScrollLock(open: MaybeRefOrGetter<boolean>): void {
  /** 当前持有的锁，null 表示未锁定。 */
  let held: HeldLayoutLock | null = null;
  /** 关闭动画期间的延迟释放定时器。 */
  let releaseTimer: ReturnType<typeof setTimeout> | null = null;

  function cancelScheduledRelease(): void {
    if (releaseTimer === null) return;

    clearTimeout(releaseTimer);
    releaseTimer = null;
  }

  /** 立即释放并取消待执行的延迟释放（重新打开、组件卸载时使用）。 */
  function releaseNow(): void {
    cancelScheduledRelease();

    if (!held) return;

    held.release();
    held = null;
  }

  /**
   * 获取（或刷新）布局滚动锁。
   * 已锁元素仍是当前 querySelector 命中的元素时直接复用，避免重复计数；
   * 元素被替换或已脱离文档时先回滚旧元素，保证同一时刻只有一个元素被锁。
   */
  function acquire(): void {
    const scroller = queryLayoutScroller();
    const previous = held;

    if (
      previous &&
      previous.element === scroller &&
      (scroller === null || isTargetConnected(scroller))
    ) {
      return;
    }

    // 布局正在重渲染、暂时查不到容器，但旧元素仍挂在文档上：继续持有旧锁，
    // 避免在重排空窗期释放导致滚动条闪现；等真正换成新元素时再回滚
    if (
      previous &&
      previous.element !== null &&
      scroller === null &&
      isTargetConnected(previous.element)
    ) {
      return;
    }

    if (previous) {
      previous.release();
      held = null;
    }

    if (!scroller) {
      // 容器还没挂载：记一把空锁，下次 acquire 时重新解析，不把空操作永久缓存
      held = { element: null, release: NOOP_RELEASE };
      return;
    }

    held = { element: scroller, release: lockScroll(scroller) };
  }

  function sync(value: boolean): void {
    if (value) {
      cancelScheduledRelease();
      acquire();
      return;
    }

    if (!held) return;

    // 空锁没有需要保护的可视状态，直接丢弃，也不必等 200ms
    if (held.release === NOOP_RELEASE) {
      held = null;
      return;
    }

    // 关闭动画期间继续持有锁；重复的 false 不重复排期
    if (releaseTimer !== null) return;

    releaseTimer = setTimeout(() => {
      releaseTimer = null;
      releaseNow();
    }, LAYOUT_SCROLL_LOCK_RELEASE_DELAY);
  }

  // 允许在非组件作用域（例如单测里的 effectScope）复用：没有实例时跳过只有组件才有的钩子
  if (getCurrentInstance()) {
    onMounted(() => {
      sync(toValue(open));
    });
  }

  watch(
    () => toValue(open),
    (value) => {
      sync(value);
    },
    // post：等 DOM 更新后再查询容器，避免覆盖层刚挂载时容器还没进文档
    { flush: 'post' },
  );

  if (getCurrentScope()) {
    onScopeDispose(() => {
      releaseNow();
    });
  }
}

export {
  isScrollLocked,
  LAYOUT_SCROLL_LOCK_RELEASE_DELAY,
  lockLayoutScroll,
  lockScroll,
  resolveScrollbarCompensation,
  useLayoutScrollLock,
};
export type { ScrollLockStyle, ScrollLockTarget };
