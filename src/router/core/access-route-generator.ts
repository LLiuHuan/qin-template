import type { Component } from 'vue';
import type { RouteRecordRaw } from 'vue-router';

import type { BackendMenuRoute } from '@/api/core/menu';
import MenuAPI from '@/api/core/menu';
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

function resolveChildPath(parentPath: string, childPath: string): string {
  if (childPath.startsWith('/')) return childPath;
  if (!parentPath) return childPath;
  return `${parentPath.replace(/\/$/u, '')}/${childPath}`.replaceAll(
    /\/+/gu,
    '/',
  );
}

/** 递归补全目录 redirect，并使用累计父路径正确处理任意深度的嵌套路由。 */
function normalizeRouteRedirects(
  routes: readonly RouteRecordRaw[],
  replaceExisting = false,
  parentPath = '',
): RouteRecordRaw[] {
  return routes.map((route) => {
    const routePath = resolveChildPath(parentPath, String(route.path));
    const children = route.children
      ? normalizeRouteRedirects(route.children, replaceExisting, routePath)
      : undefined;
    const normalizedRoute = { ...route, children } as RouteRecordRaw;
    const firstChildPath = String(children?.[0]?.path ?? '');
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
    throw new Error(`Invalid backend route component: ${String(component)}`);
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
      throw new Error(`Invalid backend external link: ${String(meta.href)}`);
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
    throw new Error(`Invalid backend route redirect: ${String(value)}`);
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
    const children = source.children?.length
      ? convertBackendRoutes(source.children, allowMissingTarget, depth + 1)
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
      path: source.path,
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
function mergeRoutesByName(
  backendRoutes: readonly RouteRecordRaw[],
  frontendRoutes: readonly RouteRecordRaw[],
): RouteRecordRaw[] {
  const result = backendRoutes.map((route) => ({ ...route }) as RouteRecordRaw);
  const routeIndexes = new Map<string, number>();
  result.forEach((route, index) => {
    if (typeof route.name === 'string') routeIndexes.set(route.name, index);
  });

  for (const frontendRoute of frontendRoutes) {
    const name =
      typeof frontendRoute.name === 'string' ? frontendRoute.name : undefined;
    const backendIndex = name ? routeIndexes.get(name) : undefined;
    if (backendIndex === undefined) {
      const clone = { ...frontendRoute } as RouteRecordRaw;
      result.push(clone);
      if (name) routeIndexes.set(name, result.length - 1);
      continue;
    }

    const backendRoute = result[backendIndex] as RouteRecordRaw;
    const children = mergeRoutesByName(
      backendRoute.children ?? [],
      frontendRoute.children ?? [],
    );
    const merged = {
      ...frontendRoute,
      ...definedEntries(backendRoute),
    } as Record<string, unknown>;
    merged.children = children.length
      ? children
      : (frontendRoute.children ?? backendRoute.children);
    merged.meta = backendRoute.meta
      ? { ...frontendRoute.meta, ...definedEntries(backendRoute.meta) }
      : frontendRoute.meta;
    result[backendIndex] = merged as unknown as RouteRecordRaw;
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
  const frontendRoutes = () =>
    normalizeIframeRoutes(
      normalizeRouteRedirects(
        filterAccessibleRoutes(asyncRoutes, new Set(roles)),
        true,
      ),
    );
  const backendRoutes = async (allowMissingTarget = false) =>
    convertBackendRoutes(await MenuAPI.getMenusApi(), allowMissingTarget);

  switch (mode) {
    case 'backend':
      return normalizeRouteRedirects(await backendRoutes());
    case 'mixed': {
      const [frontend, backend] = await Promise.all([
        frontendRoutes(),
        backendRoutes(true),
      ]);
      return normalizeIframeRoutes(
        normalizeRouteRedirects(mergeRoutesByName(backend, frontend)),
      );
    }
    default:
      return frontendRoutes();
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
