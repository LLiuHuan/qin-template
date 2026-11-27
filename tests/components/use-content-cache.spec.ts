import { describe, expect, it } from 'vitest';
import { ref } from 'vue';

import {
  buildContentCacheKey,
  collectRetiredPaths,
  useContentCache,
} from '@/components/core/layouts/hooks/use-content-cache';

describe('buildContentCacheKey', () => {
  it('把地址、代次与刷新版本拼成缓存键', () => {
    expect(buildContentCacheKey('/system/user', {}, {})).toBe(
      '/system/user:0:0',
    );
    expect(
      buildContentCacheKey('/system/user', { '/system/user': 3 }, {}),
    ).toBe('/system/user:3:0');
    expect(
      buildContentCacheKey('/system/user', {}, { '/system/user': 2 }),
    ).toBe('/system/user:0:2');
  });

  it('地址之间互不影响', () => {
    const retired = { '/a': 5 };
    expect(buildContentCacheKey('/b', retired, {})).toBe('/b:0:0');
  });
});

describe('collectRetiredPaths', () => {
  it('只返回这一轮消失的地址', () => {
    expect(collectRetiredPaths(['/a', '/b', '/c'], ['/a', '/c'])).toStrictEqual(
      ['/b'],
    );
  });

  it('新增地址不算关闭', () => {
    expect(collectRetiredPaths(['/a'], ['/a', '/b'])).toStrictEqual([]);
  });

  it('批量关闭按原顺序返回且不重复', () => {
    expect(collectRetiredPaths(['/a', '/b', '/c'], ['/c'])).toStrictEqual([
      '/a',
      '/b',
    ]);
    expect(collectRetiredPaths(['/a', '/a', '/b'], [])).toStrictEqual([
      '/a',
      '/b',
    ]);
  });

  it('首次渲染（上一轮为空）不产生代次', () => {
    expect(collectRetiredPaths([], ['/a', '/b'])).toStrictEqual([]);
  });
});

describe('useContentCache', () => {
  it('关闭页签后同一地址拿到新的缓存键', () => {
    const openPaths = ref<readonly string[]>(['/a', '/b']);
    const { cacheKeyFor } = useContentCache({ openPaths });
    const before = cacheKeyFor('/a');

    openPaths.value = ['/b'];

    expect(cacheKeyFor('/a')).not.toBe(before);
    // 仍在打开的页签不动，避免当前页被重新挂载。
    expect(cacheKeyFor('/b')).toBe('/b:0:0');
  });

  it('重新打开已关闭的地址时不会回到旧缓存键', () => {
    const openPaths = ref<readonly string[]>(['/a']);
    const { cacheKeyFor } = useContentCache({ openPaths });

    openPaths.value = [];
    const closed = cacheKeyFor('/a');
    openPaths.value = ['/a'];

    expect(cacheKeyFor('/a')).toBe(closed);
    expect(cacheKeyFor('/a')).not.toBe('/a:0:0');
  });

  it('刷新只影响指定地址', () => {
    const openPaths = ref<readonly string[]>(['/a', '/b']);
    const { cacheKeyFor, refresh } = useContentCache({ openPaths });
    const other = cacheKeyFor('/b');

    refresh('/a');

    expect(cacheKeyFor('/a')).toBe('/a:0:1');
    expect(cacheKeyFor('/b')).toBe(other);
  });

  it('重复关闭同一地址时代次继续前进', () => {
    const openPaths = ref<readonly string[]>(['/a']);
    const { cacheKeyFor } = useContentCache({ openPaths });

    openPaths.value = [];
    const first = cacheKeyFor('/a');
    openPaths.value = ['/a'];
    openPaths.value = [];
    const second = cacheKeyFor('/a');

    expect(first).not.toBe(second);
  });
});
