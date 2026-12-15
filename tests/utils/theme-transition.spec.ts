import { afterEach, describe, expect, it, vi } from 'vitest';

import { runThemeTransition } from '@/utils/ui/theme-transition';

type FakeViewTransition = {
  finished: Promise<void>;
  ready: Promise<void>;
  updateCallbackDone: Promise<void>;
  skipTransition: () => void;
};

type DocumentStub = {
  documentElement: {
    style: { setProperty: (name: string, value: string) => void };
    dataset: Record<string, string>;
  };
  startViewTransition: (
    updateCallback: () => Promise<void> | void,
  ) => FakeViewTransition;
};

const globalBag = globalThis as unknown as Record<string, unknown>;

/** 只造出 canAnimateThemeChange() 与扩散半径计算需要的最小环境。 */
function installAnimatedEnvironment(
  createTransition: () => FakeViewTransition,
): DocumentStub {
  const documentStub: DocumentStub = {
    documentElement: {
      style: { setProperty: vi.fn() },
      dataset: {},
    },
    // 真实浏览器会执行 update 回调，这里同样调用一次让 updateTheme 生效。
    startViewTransition: (updateCallback) => {
      const transition = createTransition();
      void updateCallback();
      return transition;
    },
  };
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: documentStub,
  });
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {},
  });
  Object.defineProperty(globalThis, 'matchMedia', {
    configurable: true,
    value: () => ({ matches: false }),
  });
  // 源码用 HTMLElement 判断点击目标；node 环境没有该构造器（普通函数即可用于 instanceof）。
  Object.defineProperty(globalThis, 'HTMLElement', {
    configurable: true,
    value: function HTMLElementStub() {},
  });
  Object.defineProperty(globalThis, 'innerWidth', {
    configurable: true,
    value: 1280,
  });
  Object.defineProperty(globalThis, 'innerHeight', {
    configurable: true,
    value: 800,
  });
  return documentStub;
}

function createTransition(): {
  transition: FakeViewTransition;
  rejectFinished: (error: Error) => void;
  resolveFinished: () => void;
} {
  let rejectFinished!: (error: Error) => void;
  let resolveFinished!: () => void;
  const finished = new Promise<void>((resolve, reject) => {
    resolveFinished = resolve;
    rejectFinished = reject;
  });
  return {
    transition: {
      finished,
      ready: Promise.resolve(),
      updateCallbackDone: Promise.resolve(),
      // 模拟浏览器：skipTransition() 让 finished 以 AbortError 拒绝。
      skipTransition: () => {
        const error = new Error('Transition was skipped');
        error.name = 'AbortError';
        rejectFinished(error);
      },
    },
    rejectFinished,
    resolveFinished,
  };
}

function createClickEvent(): MouseEvent {
  return {
    currentTarget: null,
    clientX: 320,
    clientY: 240,
    detail: 1,
  } as unknown as MouseEvent;
}

afterEach(() => {
  for (const key of [
    'document',
    'window',
    'matchMedia',
    'HTMLElement',
    'innerWidth',
    'innerHeight',
  ])
    delete globalBag[key];
  vi.restoreAllMocks();
});

describe('runThemeTransition', () => {
  it('不支持 View Transition 时直接换主题并返回 true', async () => {
    const updateTheme = vi.fn();
    await expect(
      runThemeTransition(createClickEvent(), true, updateTheme),
    ).resolves.toBe(true);
    expect(updateTheme).toHaveBeenCalledOnce();
  });

  it('正常播放完成时返回 true 并清理过渡标记', async () => {
    const { transition, resolveFinished } = createTransition();
    const documentStub = installAnimatedEnvironment(() => transition);
    const updateTheme = vi.fn();

    const result = runThemeTransition(createClickEvent(), true, updateTheme);
    resolveFinished();

    await expect(result).resolves.toBe(true);
    expect(updateTheme).toHaveBeenCalled();
    expect(
      documentStub.documentElement.dataset.themeTransition,
    ).toBeUndefined();
  });

  it('被下一段过渡中止时返回 false，不产生未处理拒绝', async () => {
    const transitions = [createTransition(), createTransition()] as const;
    let index = 0;
    const documentStub = installAnimatedEnvironment(() => {
      const entry = index === 0 ? transitions[0] : transitions[1];
      index += 1;
      return entry.transition;
    });
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    const updateTheme = vi.fn();

    try {
      const first = runThemeTransition(createClickEvent(), true, updateTheme);
      // 第二次点击会调用 activeTransition.skipTransition() 中止上一段。
      const second = runThemeTransition(createClickEvent(), false, updateTheme);

      // 第二段过渡仍在播放，标记不能由被中止的第一段清掉。
      expect(documentStub.documentElement.dataset.themeTransition).toBe(
        'to-light',
      );

      transitions[1].resolveFinished();
      await expect(first).resolves.toBe(false);
      await expect(second).resolves.toBe(true);
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(unhandled).not.toHaveBeenCalled();
      expect(updateTheme).toHaveBeenCalledTimes(2);
      // 第二段正常完成后才清理标记。
      expect(
        documentStub.documentElement.dataset.themeTransition,
      ).toBeUndefined();
    } finally {
      process.off('unhandledRejection', unhandled);
    }
  });
});
