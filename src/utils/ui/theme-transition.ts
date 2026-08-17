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
 * 使用 Art Design 风格的圆形扩散动画切换明暗主题。
 *
 * View Transition 不可用时直接更新状态；键盘触发按钮时没有有效点击坐标，
 * 此时从按钮中心开始扩散，保证鼠标和键盘操作都能得到自然反馈。
 */
export async function runThemeTransition(
  event: MouseEvent,
  targetDark: boolean,
  updateTheme: () => void,
): Promise<void> {
  if (!canAnimateThemeChange()) {
    updateTheme();
    return;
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
    return;
  }

  const transition = startViewTransition.call(document, async () => {
    updateTheme();
    // 等待 Vue 和 Pinia 将主题 class、CSS 变量同步到文档后再生成新快照。
    await nextTick();
  });
  activeTransition = transition;

  try {
    await transition.finished;
  } finally {
    if (activeTransition === transition) {
      activeTransition = undefined;
      delete root.dataset.themeTransition;
    }
  }
}
