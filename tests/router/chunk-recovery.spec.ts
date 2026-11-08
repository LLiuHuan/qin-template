import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  isDynamicImportError,
  recoverFromStaleChunk,
} from '@/router/core/chunk-recovery';

describe('isDynamicImportError', () => {
  it('识别各类分块加载失败', () => {
    expect(
      isDynamicImportError(
        new TypeError(
          'Failed to fetch dynamically imported module: http://x/assets/a.js',
        ),
      ),
    ).toBe(true);
    expect(
      isDynamicImportError(
        new Error('error loading dynamically imported module'),
      ),
    ).toBe(true);
    expect(
      isDynamicImportError(new Error('Importing a module script failed.')),
    ).toBe(true);
    expect(
      isDynamicImportError(new Error('Unable to preload CSS for /a.css')),
    ).toBe(true);
  });

  it('业务异常不会被当作分块失败', () => {
    expect(
      isDynamicImportError(new Error('Unknown backend route component')),
    ).toBe(false);
    expect(isDynamicImportError(undefined)).toBe(false);
  });
});

describe('recoverFromStaleChunk', () => {
  // 单测运行在 node 环境，这里提供最小的 location / sessionStorage 替身。
  const storage = new Map<string, string>();
  const reload = vi.fn();

  beforeEach(() => {
    storage.clear();
    vi.stubGlobal('location', { reload });
    vi.stubGlobal('sessionStorage', {
      clear: () => storage.clear(),
      getItem: (key: string) => storage.get(key) ?? null,
      removeItem: (key: string) => storage.delete(key),
      setItem: (key: string, value: string) => {
        storage.set(key, value);
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    reload.mockReset();
  });

  it('首次失败会重载页面', () => {
    expect(recoverFromStaleChunk(1_000)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('冷却窗口内不重复重载，避免刷新风暴', () => {
    expect(recoverFromStaleChunk(1_000)).toBe(true);
    expect(recoverFromStaleChunk(1_500)).toBe(false);
    expect(recoverFromStaleChunk(1_000 + 9_999)).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('超过冷却窗口后允许再次重载', () => {
    expect(recoverFromStaleChunk(1_000)).toBe(true);
    expect(recoverFromStaleChunk(1_000 + 10_001)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('存储不可用时退化为每次都可重载', () => {
    vi.stubGlobal('sessionStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    });
    expect(recoverFromStaleChunk(2_000)).toBe(true);
    expect(recoverFromStaleChunk(2_100)).toBe(true);
  });
});
