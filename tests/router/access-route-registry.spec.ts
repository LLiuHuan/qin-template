import type { RouteRecordRaw, Router } from 'vue-router';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  clearAccessRoutes,
  replaceAccessRoutes,
} from '@/router/core/access-route-registry';

function route(
  value: Partial<RouteRecordRaw> & Pick<RouteRecordRaw, 'name' | 'path'>,
): RouteRecordRaw {
  return { component: {}, ...value } as RouteRecordRaw;
}

function createRouterStub(options: { failOn?: string } = {}) {
  const registered = new Set<string>();
  const addRoute = vi.fn((_parent: string, value: RouteRecordRaw) => {
    const name = String(value.name);
    if (name === options.failOn) throw new Error(`cannot register ${name}`);
    registered.add(name);
    return () => registered.delete(name);
  });
  const router = {
    addRoute,
    getRoutes: () => [{ name: 'Login', path: '/auth/login' }],
    hasRoute: (name: string) => registered.has(name) || name === 'Login',
  } as unknown as Router;
  return { addRoute, registered, router };
}

beforeEach(() => {
  clearAccessRoutes();
});

describe('replaceAccessRoutes', () => {
  it('拒绝重复、保留路径和路径穿越', () => {
    const { router } = createRouterStub();

    expect(() =>
      replaceAccessRoutes(router, [
        route({ name: 'Duplicate', path: '/first' }),
        route({ name: 'Duplicate', path: '/second' }),
      ]),
    ).toThrowError('Duplicate or reserved access route name');
    expect(() =>
      replaceAccessRoutes(router, [
        route({ name: 'Reserved', path: '/auth/login' }),
      ]),
    ).toThrowError('Duplicate or reserved access route path');
    expect(() =>
      replaceAccessRoutes(router, [
        route({ name: 'Traversal', path: '/a/../b' }),
      ]),
    ).toThrowError('Invalid access route path');
  });

  it('允许父目录挂一个 index 子路由，拒绝第二个', () => {
    const { router } = createRouterStub();

    expect(() =>
      replaceAccessRoutes(router, [
        route({
          children: [route({ name: 'DashboardHome', path: '' })],
          name: 'Dashboard',
          path: '/dashboard',
        }),
      ]),
    ).not.toThrow();

    expect(() =>
      replaceAccessRoutes(router, [
        route({
          children: [
            route({ name: 'DashboardHome', path: '' }),
            route({ name: 'DashboardHomeAlias', path: '' }),
          ],
          name: 'Dashboard',
          path: '/dashboard',
        }),
      ]),
    ).toThrowError('Duplicate index access route');
  });

  it('替换注册失败时移除半成品并恢复上一套路由', () => {
    const options: { failOn?: string } = {};
    const { addRoute, registered, router } = createRouterStub(options);
    replaceAccessRoutes(router, [
      route({ name: 'Previous', path: '/previous' }),
    ]);
    options.failOn = 'Broken';

    expect(() =>
      replaceAccessRoutes(router, [
        route({ name: 'Partial', path: '/partial' }),
        route({ name: 'Broken', path: '/broken' }),
      ]),
    ).toThrowError('cannot register Broken');

    expect([...registered]).toEqual(['Previous']);
    expect(addRoute.mock.calls.map(([, value]) => value.name)).toEqual([
      'Previous',
      'Partial',
      'Broken',
      'Previous',
    ]);
  });
});
