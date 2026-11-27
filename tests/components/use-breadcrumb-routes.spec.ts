import type {
  RouteLocationMatched,
  RouteLocationNormalizedLoaded,
} from 'vue-router';

import { describe, expect, it, vi } from 'vitest';

import { resolveBreadcrumbMatches } from '@/components/core/layouts/hooks/use-breadcrumb-routes';

interface FakeMatch {
  name?: string;
  path: string;
}

const createMatch = (name: string | undefined, path: string): FakeMatch => ({
  name,
  path,
});

const createRoute = (
  matched: FakeMatch[],
  meta: Record<string, unknown>,
): {
  matched: RouteLocationNormalizedLoaded['matched'];
  meta: RouteLocationNormalizedLoaded['meta'];
} => ({
  matched: matched as unknown as RouteLocationNormalizedLoaded['matched'],
  meta: meta as RouteLocationNormalizedLoaded['meta'],
});

describe('resolveBreadcrumbMatches', () => {
  it('未开启开关时原样返回当前匹配', () => {
    const matched = [createMatch('Detail', '/detail')];
    const route = createRoute(matched, {
      activePath: '/list',
      breadcrumbUseActivePath: false,
    });
    const resolveRoute = vi.fn();

    const result = resolveBreadcrumbMatches(route, resolveRoute);

    expect(result).toBe(route.matched);
    expect(resolveRoute).not.toHaveBeenCalled();
  });

  it('没有 activePath 时原样返回', () => {
    const matched = [createMatch('Detail', '/detail')];
    const route = createRoute(matched, { breadcrumbUseActivePath: true });
    const resolveRoute = vi.fn();

    expect(resolveBreadcrumbMatches(route, resolveRoute)).toBe(route.matched);
    expect(resolveRoute).not.toHaveBeenCalled();
  });

  it('activePath 解析不出匹配时退回当前匹配', () => {
    const matched = [createMatch('Detail', '/detail')];
    const route = createRoute(matched, {
      activePath: '/missing',
      breadcrumbUseActivePath: true,
    });

    const result = resolveBreadcrumbMatches(route, () => ({ matched: [] }));

    expect(result).toBe(route.matched);
  });

  it('把 activePath 的层级前置到当前匹配之前', () => {
    const root = createMatch('Root', '/');
    const list = createMatch('List', '/list');
    const detail = createMatch('Detail', '/detail');
    const route = createRoute([root, detail], {
      activePath: '/list',
      breadcrumbUseActivePath: true,
    });

    const result = resolveBreadcrumbMatches(route, () => ({
      matched: [root, list] as unknown as RouteLocationMatched[],
    }));

    expect(result).toStrictEqual([
      root,
      list,
      detail,
    ] as unknown as RouteLocationMatched[]);
  });

  it('同名层级只保留先出现的一次', () => {
    const root = createMatch('Root', '/');
    const list = createMatch('List', '/list');
    const detail = createMatch('Detail', '/detail');
    const route = createRoute([root, list, detail], {
      activePath: '/list',
      breadcrumbUseActivePath: true,
    });

    const result = resolveBreadcrumbMatches(route, () => ({
      matched: [root, list] as unknown as RouteLocationMatched[],
    }));

    expect(result).toHaveLength(3);
  });

  it('没有名字的父子同 path 匹配必须都保留', () => {
    const parent = createMatch(undefined, '/list');
    const defaultChild = createMatch(undefined, '/list');
    const route = createRoute([parent, defaultChild], {
      activePath: '/list',
      breadcrumbUseActivePath: true,
    });

    const result = resolveBreadcrumbMatches(route, () => ({
      matched: [parent] as unknown as RouteLocationMatched[],
    }));

    // 两个无名匹配是不同对象，不能用"无名就当作同一个"来判断。
    expect(result).toHaveLength(2);
    expect(result[0]).toBe(parent as unknown as RouteLocationMatched);
    expect(result[1]).toBe(defaultChild as unknown as RouteLocationMatched);
  });
});
