import type { RouteRecordRaw, Router } from 'vue-router';

import { hasUnsafeRoutePathSegments } from '@/utils/router/path-validation';

/** 当前会话已注册路由的卸载函数，不放入 Store，避免持久化不可序列化数据。 */
const routeRemovers = new Set<() => void>();
let registeredRoutes: RouteRecordRaw[] = [];

interface RouteIdentities {
  names: Set<string>;
  paths: Set<string>;
}

/**
 * 解析路由完整地址；空路径表示「父路由自身的首页」，解析结果等于父路由地址。
 * Empty path marks the parent's own index page, so it resolves to the parent path.
 */
function resolveRoutePath(parentPath: string, path: string): string {
  if (!path) return parentPath || '/';
  const fullPath = path.startsWith('/')
    ? path
    : `${parentPath.replace(/\/$/u, '')}/${path}`;
  return fullPath.replaceAll(/\/+/gu, '/');
}

/** 收集当前动态路由身份，替换时允许新旧路由复用相同名称和地址。 */
function collectRouteIdentities(
  routes: readonly RouteRecordRaw[],
): RouteIdentities {
  const identities: RouteIdentities = {
    names: new Set(),
    paths: new Set(),
  };

  function visit(route: RouteRecordRaw, parentPath = ''): void {
    if (typeof route.name === 'string') identities.names.add(route.name);
    const fullPath = resolveRoutePath(parentPath, route.path);
    identities.paths.add(fullPath);
    for (const child of route.children ?? []) visit(child, fullPath);
  }

  for (const route of routes) visit(route);
  return identities;
}

function removeRegisteredRoutes(): void {
  for (const removeRoute of routeRemovers) removeRoute();
  routeRemovers.clear();
}

function clearAccessRoutes(): void {
  removeRegisteredRoutes();
  registeredRoutes = [];
}

function validateAccessRoutes(
  router: Router,
  routes: RouteRecordRaw[],
  currentRoutes: RouteIdentities,
): void {
  const names = new Set<string>();
  const paths = new Set<string>();
  /** 已经存在 index 子路由的父路径；同一父路由只允许一个 index 子路由。 */
  const indexParents = new Set<string>();
  const reservedPaths = new Set(
    router
      .getRoutes()
      .map((route) => route.path)
      .filter((path) => !currentRoutes.paths.has(path)),
  );

  function visit(route: RouteRecordRaw, parentPath = ''): void {
    if (typeof route.name !== 'string' || !route.name.trim()) {
      throw new Error(`Access route must have a string name: ${route.path}`);
    }
    if (
      names.has(route.name) ||
      (router.hasRoute(route.name) && !currentRoutes.names.has(route.name))
    ) {
      throw new Error(`Duplicate or reserved access route name: ${route.name}`);
    }
    names.add(route.name);

    // 空路径只允许作为父路由的 index 子路由；顶层空路径仍然非法。
    const isIndexPath = route.path === '' && Boolean(parentPath);
    if (
      (!route.path && !isIndexPath) ||
      route.path.trim() !== route.path ||
      route.path.startsWith('//') ||
      route.path.includes('\\') ||
      /\/{2,}/u.test(route.path) ||
      hasUnsafeRoutePathSegments(route.path) ||
      route.path.includes(':pathMatch') ||
      /^[a-z][a-z\d+.-]*:/iu.test(route.path)
    ) {
      throw new Error(`Invalid access route path: ${route.path}`);
    }
    const normalizedPath = resolveRoutePath(parentPath, route.path);
    // index 子路由（空路径）与父路由共享地址，这是 Vue Router 的合法写法，
    // 不参与重复路径判定，但同一父路由只允许出现一次。
    const isIndexRoute = Boolean(parentPath) && normalizedPath === parentPath;
    if (isIndexRoute) {
      if (indexParents.has(normalizedPath)) {
        throw new Error(
          `Duplicate index access route: ${normalizedPath} (route ${route.name})`,
        );
      }
      indexParents.add(normalizedPath);
    } else if (paths.has(normalizedPath) || reservedPaths.has(normalizedPath)) {
      throw new Error(
        `Duplicate or reserved access route path: ${normalizedPath} (route ${route.name})`,
      );
    }
    paths.add(normalizedPath);

    if (
      typeof route.redirect === 'string' &&
      (route.redirect.trim() !== route.redirect ||
        route.redirect.startsWith('//') ||
        route.redirect.includes('\\') ||
        hasUnsafeRoutePathSegments(route.redirect) ||
        /^[a-z][a-z\d+.-]*:/iu.test(route.redirect))
    ) {
      throw new Error(`Invalid access route redirect: ${route.redirect}`);
    }

    const hasChildren = Boolean(route.children?.length);
    const hasRenderTarget = Boolean(
      route.component ||
      route.components ||
      route.redirect ||
      route.meta?.href ||
      route.meta?.iframeSrc,
    );
    if (!hasChildren && !hasRenderTarget) {
      throw new Error(`Access route has no render target: ${normalizedPath}`);
    }

    for (const child of route.children ?? []) visit(child, normalizedPath);
  }

  for (const route of routes) {
    if (!route.path.startsWith('/')) {
      throw new Error(
        `Top-level access route must use an absolute path: ${route.path}`,
      );
    }
    visit(route);
  }
}

/** 注册一棵路由树；失败时立即移除本轮已经注册的部分。 */
function registerRoutes(
  router: Router,
  routes: RouteRecordRaw[],
): Array<() => void> {
  const removers: Array<() => void> = [];
  try {
    for (const route of routes) {
      removers.push(router.addRoute('BasicLayout', route));
    }
    return removers;
  } catch (error) {
    for (const removeRoute of removers) removeRoute();
    throw error;
  }
}

/**
 * 替换当前会话的动态路由。
 *
 * 注册前先完成完整校验；注册过程中发生异常时，会恢复替换前的有效路由树，
 * 避免热更新或账号切换过程中留下空路由或只注册一部分的权限树。
 */
function replaceAccessRoutes(router: Router, routes: RouteRecordRaw[]): void {
  const previousRoutes = registeredRoutes;
  validateAccessRoutes(router, routes, collectRouteIdentities(previousRoutes));
  removeRegisteredRoutes();

  try {
    const removers = registerRoutes(router, routes);
    for (const removeRoute of removers) routeRemovers.add(removeRoute);
    registeredRoutes = routes;
  } catch (error) {
    try {
      const removers = registerRoutes(router, previousRoutes);
      for (const removeRoute of removers) routeRemovers.add(removeRoute);
      registeredRoutes = previousRoutes;
    } catch (rollbackError) {
      registeredRoutes = [];
      throw Object.assign(
        new Error('Failed to replace and restore access routes', {
          cause: rollbackError,
        }),
        { replacementError: error },
      );
    }
    throw error;
  }
}

export { clearAccessRoutes, replaceAccessRoutes };
