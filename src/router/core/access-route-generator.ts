import type { Component } from 'vue';
import type { RouteRecordRaw } from 'vue-router';

import type { BackendMenuRoute } from '@/api/core/menu';
import MenuAPI from '@/api/core/menu';
import { describeValue } from '@/utils/common/describe';
import type { AppPreferenceType } from '@/utils/preference';
import { normalizeIframeUrl } from '@/utils/router/iframe';
import { hasUnsafeRoutePathSegments } from '@/utils/router/path-validation';
import { asyncRoutes } from '../routes/async';

type AccessMode = AppPreferenceType['accessMode'];
type ViewLoader = () => Promise<{ default: Component }>;

const viewModules = import.meta.glob<{ default: Component }>(
  '../../views/**/*.vue',
);
const iframeView: ViewLoader = () => import('@/views/shared/iframe/index.vue');

function hasRouteAccess(route: RouteRecordRaw, roles: ReadonlySet<string>) {
  const requiredRoles = route.meta?.roles;
  return (
    !requiredRoles?.length || requiredRoles.some((role) => roles.has(role))
  );
}

/** 前端权限模式：根据路由 meta.roles 递归过滤并修正目录 redirect。 */
function filterAccessibleRoutes(
  routes: readonly RouteRecordRaw[],
  roles: ReadonlySet<string>,
): RouteRecordRaw[] {
  return routes.flatMap((route) => {
    if (!hasRouteAccess(route, roles)) return [];
    const hadChildren = Boolean(route.children?.length);
    const children = route.children
      ? filterAccessibleRoutes(route.children, roles)
      : undefined;
    if (
      hadChildren &&
      !children?.length &&
      !route.component &&
      !route.meta?.href &&
      !route.meta?.iframeSrc
    ) {
      return [];
    }

    return [{ ...route, children } as RouteRecordRaw];
  });
}

/**
 * 把子路由路径解析成以 `/` 开头的完整地址。
 *
 * 空字符串表示「当前父路由自身的页面」（Vue Router 的 index 子路由），解析结果
 * 就是父路由自己；后端把目录与其首页写成同一个 `path` 时依赖这条规则收敛。
 */
function resolveChildPath(parentPath: string, childPath: string): string {
  if (!childPath) return parentPath || '/';
  if (childPath.startsWith('/')) return childPath;
  if (!parentPath) return childPath;
  return `${parentPath.replace(/\/$/u, '')}/${childPath}`.replaceAll(
    /\/+/gu,
    '/',
  );
}

/**
 * 校验 redirect 链条不会成环。
 *
 * Vue Router 解析 redirect 时是同步递归的：`A -> B -> A` 这类环会直接抛
 * `RangeError: Maximum call stack size exceeded`，且**发生在真实导航阶段**而不是
 * 路由解析阶段（`router.resolve` 不报错），表现为整页白屏。后端菜单是数据驱动
 * 的，不能假设它一定不构成环，所以在写进路由表之前就地拦掉。
 *
 * 自引用（`/dashboard -> /dashboard`）是合法的：Vue Router 会把它当作
 * "继续解析同一地址"，配合 index 子路由可以正常渲染，因此不算环。
 */
function assertRedirectChainsAreAcyclic(
  routes: readonly RouteRecordRaw[],
  parentPath = '',
  trailByPath = new Map<string, readonly string[]>(),
): void {
  for (const route of routes) {
    const routePath = resolveChildPath(parentPath, route.path);
    const redirect =
      typeof route.redirect === 'string' ? route.redirect : undefined;
    const trail = trailByPath.get(routePath) ?? [];

    if (redirect && redirect === routePath) {
      // 自引用：由 index 子路由决定渲染内容，不是环。
    } else if (redirect) {
      if (trail.includes(redirect)) {
        throw new Error(
          `Redirect cycle detected: ${[...trail, redirect].join(' -> ')}`,
        );
      }
      trailByPath.set(redirect, [...trail, routePath, redirect]);
    }

    if (route.children?.length) {
      assertRedirectChainsAreAcyclic(route.children, routePath, trailByPath);
    }
  }
}

/** 递归补全目录 redirect，并使用累计父路径正确处理任意深度的嵌套路由。 */
function normalizeRouteRedirects(
  routes: readonly RouteRecordRaw[],
  replaceExisting = false,
  parentPath = '',
): RouteRecordRaw[] {
  return routes.map((route) => {
    const routePath = resolveChildPath(parentPath, route.path);
    const children = route.children
      ? normalizeRouteRedirects(route.children, replaceExisting, routePath)
      : undefined;
    const normalizedRoute = { ...route, children } as RouteRecordRaw;
    const firstChildPath = children?.[0]?.path ?? '';
    if (
      children?.length &&
      (replaceExisting || !normalizedRoute.redirect) &&
      !firstChildPath.startsWith(':')
    ) {
      normalizedRoute.redirect = resolveChildPath(routePath, firstChildPath);
    }
    return normalizedRoute;
  });
}

function resolveView(component: unknown): ViewLoader | undefined {
  if (
    component === undefined ||
    component === 'BasicLayout' ||
    component === 'IFrameView'
  )
    return undefined;
  if (
    typeof component !== 'string' ||
    !component.trim() ||
    component.trim() !== component ||
    component.includes('\\') ||
    /^[a-z][a-z\d+.-]*:/iu.test(component)
  ) {
    throw new Error(
      `Invalid backend route component: ${describeValue(component)}`,
    );
  }

  const normalized = component
    .replace(/^@?\/?views\//u, '')
    .replace(/^\//u, '')
    .replace(/\.vue$/u, '');
  if (
    !normalized ||
    normalized.split('/').some((segment) => segment === '.' || segment === '..')
  ) {
    throw new Error(`Invalid backend route component: ${component}`);
  }

  // 同时兼容 `system/user` 与 `system/user/index` 两种常见后端写法。
  const candidates = [
    `../../views/${normalized}.vue`,
    `../../views/${normalized}/index.vue`,
  ];
  const view = candidates.map((key) => viewModules[key]).find(Boolean);
  if (!view) throw new Error(`Unknown backend route component: ${component}`);
  return view;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeBackendMeta(
  value: unknown,
): RouteRecordRaw['meta'] | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value)) throw new Error('Invalid backend route meta');

  const meta = { ...value } as NonNullable<RouteRecordRaw['meta']>;
  const stringFields = ['activePath', 'icon', 'title'] as const;
  const optionalStringFields = ['iframeAllow', 'iframeSandbox'] as const;
  const booleanFields = [
    'breadcrumbUseActivePath',
    'fixedTab',
    'hideChildrenInMenu',
    'hideInBreadcrumb',
    'isHide',
    'isHideTab',
    'keepAlive',
    'openInNewWindow',
  ] as const;

  for (const field of stringFields) {
    const fieldValue = meta[field];
    if (
      fieldValue !== undefined &&
      (typeof fieldValue !== 'string' || !fieldValue.trim())
    ) {
      throw new Error(`Invalid backend route meta.${field}`);
    }
  }
  for (const field of optionalStringFields) {
    if (meta[field] !== undefined && typeof meta[field] !== 'string') {
      throw new Error(`Invalid backend route meta.${field}`);
    }
  }
  for (const field of booleanFields) {
    if (meta[field] !== undefined && typeof meta[field] !== 'boolean') {
      throw new Error(`Invalid backend route meta.${field}`);
    }
  }
  if (
    meta.order !== undefined &&
    (typeof meta.order !== 'number' || !Number.isFinite(meta.order))
  ) {
    throw new Error('Invalid backend route meta.order');
  }
  if (
    meta.badge !== undefined &&
    typeof meta.badge !== 'string' &&
    (typeof meta.badge !== 'number' || !Number.isFinite(meta.badge))
  ) {
    throw new Error('Invalid backend route meta.badge');
  }
  if (meta.roles !== undefined) {
    if (
      !Array.isArray(meta.roles) ||
      meta.roles.some((role) => typeof role !== 'string' || !role.trim())
    ) {
      throw new Error('Invalid backend route meta.roles');
    }
    meta.roles = [...new Set(meta.roles.map((role) => role.trim()))];
  }
  if (meta?.href !== undefined) {
    if (
      typeof meta.href !== 'string' ||
      meta.href.trim() !== meta.href ||
      !/^https?:\/\//iu.test(meta.href)
    ) {
      throw new Error(`Invalid backend external link: ${meta.href}`);
    }
  }
  meta.iframeSrc = normalizeIframeUrl(meta.iframeSrc);
  if (meta.href && meta.iframeSrc) {
    throw new Error('Backend route cannot define both href and iframeSrc');
  }
  return meta;
}

function normalizeBackendRedirect(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  if (
    typeof value !== 'string' ||
    !value.trim() ||
    value.trim() !== value ||
    value.startsWith('//') ||
    value.includes('\\') ||
    hasUnsafeRoutePathSegments(value) ||
    /^[a-z][a-z\d+.-]*:/iu.test(value)
  ) {
    throw new Error(`Invalid backend route redirect: ${describeValue(value)}`);
  }
  return value;
}

/**
 * 将后端字符串组件安全映射到构建期已知页面，拒绝任意动态 import。
 * mixed 模式允许后端只返回路由标识，叶子组件会在后续同名合并时由本地补齐。
 */
function convertBackendRoutes(
  routes: unknown,
  allowMissingTarget = false,
  depth = 0,
  parentPath = '',
): RouteRecordRaw[] {
  if (!Array.isArray(routes)) throw new Error('Invalid backend menu response');
  return routes.map((value) => {
    if (!isRecord(value)) {
      throw new Error('Invalid backend menu route');
    }
    const source = value as unknown as BackendMenuRoute;
    if (
      typeof source.path !== 'string' ||
      !source.path.trim() ||
      source.path.trim() !== source.path ||
      typeof source.name !== 'string' ||
      !source.name.trim() ||
      source.name.trim() !== source.name
    ) {
      throw new Error('Invalid backend menu route name or path');
    }
    if (
      (depth === 0 && !source.path.startsWith('/')) ||
      source.path.startsWith('//') ||
      source.path.includes('\\') ||
      /\/{2,}/u.test(source.path) ||
      hasUnsafeRoutePathSegments(source.path) ||
      /^[a-z][a-z\d+.-]*:/iu.test(source.path)
    ) {
      throw new Error(`Invalid backend route path: ${source.path}`);
    }
    if (source.children !== undefined && !Array.isArray(source.children)) {
      throw new Error(`Invalid backend route children: ${source.name}`);
    }
    // 后端允许把「目录」与它的首页写成同一个 path（例如 /dashboard 下挂一个
    // /dashboard 页面）；这种子路由等价于父路由自身的 index 页面，必须改写成空
    // 路径，否则注册时会因为与父路由同名路径被判定为重复路由。
    const resolvedPath = resolveChildPath(parentPath, source.path);
    const isIndexRoute = depth > 0 && resolvedPath === (parentPath || '/');
    const children = source.children?.length
      ? convertBackendRoutes(
          source.children,
          allowMissingTarget,
          depth + 1,
          resolvedPath,
        )
      : undefined;
    const meta = normalizeBackendMeta(source.meta);
    if (
      meta?.iframeSrc &&
      source.component !== undefined &&
      source.component !== 'IFrameView'
    ) {
      throw new Error(
        `Iframe route cannot define a page component: ${source.name}`,
      );
    }
    const component = meta?.iframeSrc
      ? iframeView
      : resolveView(source.component);
    const redirect = normalizeBackendRedirect(source.redirect);
    if (
      !allowMissingTarget &&
      !children?.length &&
      !component &&
      !redirect &&
      !meta?.href &&
      !meta?.iframeSrc
    ) {
      throw new Error(`Backend route has no target: ${source.name}`);
    }
    return {
      children,
      component,
      meta,
      name: source.name,
      path: isIndexRoute ? '' : source.path,
      redirect,
    } as RouteRecordRaw;
  });
}

/** 为本地及混合路由统一挂载 iframe 页面，并在注册前检查互斥配置。 */
function normalizeIframeRoutes(
  routes: readonly RouteRecordRaw[],
): RouteRecordRaw[] {
  return routes.map((route) => {
    const children = route.children
      ? normalizeIframeRoutes(route.children)
      : undefined;
    const iframeSrc = normalizeIframeUrl(route.meta?.iframeSrc);
    if (!iframeSrc) return { ...route, children } as RouteRecordRaw;
    if (children?.length) {
      throw new Error(
        `Iframe route cannot have children: ${String(route.name)}`,
      );
    }
    if (route.meta?.href) {
      throw new Error(
        `Iframe route cannot also be an external link: ${String(route.name)}`,
      );
    }
    return {
      ...route,
      children: undefined,
      component: iframeView,
      meta: { ...route.meta, iframeSrc },
    } as RouteRecordRaw;
  });
}

/** 只保留显式赋值的字段，避免后端未声明的 `undefined` 覆盖前端的本地实现。 */
function definedEntries<T extends object>(value: T | undefined): Partial<T> {
  if (!value) return {};
  const result: Partial<T> = {};
  for (const [key, item] of Object.entries(value)) {
    if (item === undefined) continue;
    (result as Record<string, unknown>)[key] = item;
  }
  return result;
}

/**
 * 同名路由递归合并。
 *
 * 后端明确提供的字段（路径、名称、组件、权限、重定向等）一律以后端为准；后端
 * 没有提供的字段继续使用前端实现，这样后端可以只声明菜单与权限，而由前端补齐
 * 组件与默认跳转。meta 逐字段覆盖，前端仍可补充后端未声明的图标与排序。
 *
 * `children` 与 `meta` 单独处理：前者需要递归合并结果，后者需要逐字段合并，
 * 直接展开后端路由会把它们整体覆盖掉。
 */
/**
 * 合并后端菜单与本地路由：同名优先，其次按解析后的完整路径兜底。
 *
 * 后端菜单可能改了 name 却保留同一个 path（或反之），只按 name 匹配会让两条
 * 路由落到同一个地址上，注册时直接抛重复路径。这里两级匹配 + 只追加未占用
 * 的路径，保证合并结果对注册器永远安全。
 */
function mergeRoutesByName(
  backendRoutes: readonly RouteRecordRaw[],
  frontendRoutes: readonly RouteRecordRaw[],
  parentPath = '',
): RouteRecordRaw[] {
  const result = backendRoutes.map((route) => ({ ...route }) as RouteRecordRaw);
  const nameIndexes = new Map<string, number>();
  const pathIndexes = new Map<string, number>();
  const track = (route: RouteRecordRaw, index: number) => {
    if (typeof route.name === 'string') nameIndexes.set(route.name, index);
    pathIndexes.set(resolveChildPath(parentPath, route.path), index);
  };
  result.forEach(track);

  for (const frontendRoute of frontendRoutes) {
    const name =
      typeof frontendRoute.name === 'string' ? frontendRoute.name : undefined;
    const frontendPath = resolveChildPath(parentPath, frontendRoute.path);
    const backendIndex =
      (name ? nameIndexes.get(name) : undefined) ??
      pathIndexes.get(frontendPath);
    if (backendIndex === undefined) {
      const clone = { ...frontendRoute } as RouteRecordRaw;
      result.push(clone);
      track(clone, result.length - 1);
      continue;
    }

    const backendRoute = result[backendIndex] as RouteRecordRaw;
    const merged = {
      ...frontendRoute,
      ...definedEntries(backendRoute),
    } as Record<string, unknown>;
    const mergedPath = String(merged.path);
    const children = mergeRoutesByName(
      backendRoute.children ?? [],
      frontendRoute.children ?? [],
      resolveChildPath(parentPath, mergedPath),
    );
    merged.children = children.length
      ? children
      : (frontendRoute.children ?? backendRoute.children);
    merged.meta = backendRoute.meta
      ? { ...frontendRoute.meta, ...definedEntries(backendRoute.meta) }
      : frontendRoute.meta;
    const mergedRoute = merged as unknown as RouteRecordRaw;
    result[backendIndex] = mergedRoute;
    track(mergedRoute, backendIndex);
  }
  return result;
}

/**
 * 生成当前用户可访问的动态路由。
 *
 * - frontend：读取本地模块并按照 `meta.roles` 过滤；
 * - backend：校验并转换接口返回的组件字符串；
 * - mixed：以后端权限与元数据为准，用本地路由补充组件实现。
 */
async function generateAccessibleRoutes(
  mode: AccessMode,
  roles: readonly string[],
): Promise<RouteRecordRaw[]> {
  const frontendRoutes = async () =>
    normalizeIframeRoutes(
      normalizeRouteRedirects(
        filterAccessibleRoutes(asyncRoutes, new Set(roles)),
        true,
      ),
    );
  const backendRoutes = async (allowMissingTarget = false) =>
    convertBackendRoutes(await MenuAPI.getMenusApi(), allowMissingTarget);

  const finish = (routes: RouteRecordRaw[]): RouteRecordRaw[] => {
    assertRedirectChainsAreAcyclic(routes);
    return routes;
  };

  switch (mode) {
    case 'backend':
      return finish(normalizeRouteRedirects(await backendRoutes()));
    case 'mixed': {
      const [frontend, backend] = await Promise.all([
        frontendRoutes(),
        backendRoutes(true),
      ]);
      return normalizeIframeRoutes(
        finish(normalizeRouteRedirects(mergeRoutesByName(backend, frontend))),
      );
    }
    default:
      return finish(await frontendRoutes());
  }
}

// 导出纯函数供单元测试复用；生产入口仍只调用 generateAccessibleRoutes。
export {
  convertBackendRoutes,
  filterAccessibleRoutes,
  generateAccessibleRoutes,
  mergeRoutesByName,
  normalizeRouteRedirects,
};
