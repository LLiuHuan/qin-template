import { nextTick } from 'vue';

type ViewTransition = {
  finished: Promise<void>;
  ready: Promise<void>;
  skipTransition: () => void;
  updateCallbackDone: Promise<void>;
};

type ViewTransitionDocument = Document & {
  startViewTransition?: (
    updateCallback: () => Promise<void> | void,
  ) => ViewTransition;
};

let activeTransition: ViewTransition | undefined;

/** 判断当前环境是否应播放整页主题切换动画。 */
function canAnimateThemeChange(): boolean {
  return (
    typeof document !== 'undefined' &&
    typeof globalThis.window !== 'undefined' &&
    typeof (document as ViewTransitionDocument).startViewTransition ===
      'function' &&
    !globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * View Transition 不可用时直接更新状态；键盘触发按钮时没有有效点击坐标，
 * 此时从按钮中心开始扩散，保证鼠标和键盘操作都能得到自然反馈。
 *
 * 返回值表示这段过渡是否正常播放完成：被下一次主题切换中止时返回 false。
 */
export async function runThemeTransition(
  event: MouseEvent,
  targetDark: boolean,
  updateTheme: () => void,
): Promise<boolean> {
  if (!canAnimateThemeChange()) {
    updateTheme();
    return true;
  }

  const target = event.currentTarget;
  const rect =
    target instanceof HTMLElement ? target.getBoundingClientRect() : null;
  const isKeyboardClick = event.detail === 0;
  const x =
    isKeyboardClick && rect ? rect.left + rect.width / 2 : event.clientX;
  const y =
    isKeyboardClick && rect ? rect.top + rect.height / 2 : event.clientY;
  const radius = Math.hypot(
    Math.max(x, globalThis.innerWidth - x),
    Math.max(y, globalThis.innerHeight - y),
  );
  const root = document.documentElement;

  root.style.setProperty('--theme-transition-x', `${x}px`);
  root.style.setProperty('--theme-transition-y', `${y}px`);
  root.style.setProperty('--theme-transition-radius', `${radius}px`);
  // 在创建快照前记录方向，避免旧快照依赖切换后的 .dark 类而匹配失败。
  root.dataset.themeTransition = targetDark ? 'to-dark' : 'to-light';

  // 连续点击时结束上一段视觉过渡，避免多个主题快照互相覆盖。
  activeTransition?.skipTransition();
  const startViewTransition = (document as ViewTransitionDocument)
    .startViewTransition;
  if (!startViewTransition) {
    updateTheme();
    return true;
  }

  const transition = startViewTransition.call(document, async () => {
    updateTheme();
    // 主题 class 已同步写入；这里只等待依赖 isDark 的少量 Vue 节点完成更新。
    await nextTick();
  });
  activeTransition = transition;

  try {
    await transition.finished;
    return true;
  } catch {
    // 快速连点主题时上一段过渡会被 skipTransition() 中止，finished 以 AbortError
    // 拒绝——这是预期路径。调用点统一用 void 忽略返回值，若不在这里吞掉，
    // 被中止的那次会在 window 上冒成 unhandledrejection；返回 false 表示被中止。
    return false;
  } finally {
    if (activeTransition === transition) {
      activeTransition = undefined;
      delete root.dataset.themeTransition;
    }
  }
}
