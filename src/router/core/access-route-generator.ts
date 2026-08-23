import type { Component } from 'vue';
import type { RouteRecordRaw } from 'vue-router';

import type { BackendMenuRoute } from '@/api/core/menu';
import MenuAPI from '@/api/core/menu';
import type { AppPreferenceType } from '@/utils/preference';
import { asyncRoutes } from '../routes/async';

type AccessMode = AppPreferenceType['accessMode'];
type ViewLoader = () => Promise<{ default: Component }>;

const viewModules = import.meta.glob<{ default: Component }>(
  '../../views/**/*.vue',
);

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
      !route.meta?.href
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

function resolveView(component: string | undefined): ViewLoader | undefined {
  if (!component || component === 'BasicLayout') return undefined;
  const normalized = component
    .replace(/^(?:\.\.\/|\.\/)+/u, '')
    .replace(/^\/?views\//u, '')
    .replace(/^\//u, '');
  const key = `../../views/${normalized.endsWith('.vue') ? normalized : `${normalized}.vue`}`;
  const view = viewModules[key];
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

  const meta = { ...value } as RouteRecordRaw['meta'];
  if (meta?.href !== undefined) {
    if (typeof meta.href !== 'string' || !/^https?:\/\//iu.test(meta.href)) {
      throw new Error(`Invalid backend external link: ${String(meta.href)}`);
    }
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
): RouteRecordRaw[] {
  if (!Array.isArray(routes)) throw new Error('Invalid backend menu response');
  return routes.map((value) => {
    if (
      !isRecord(value) ||
      typeof value.path !== 'string' ||
      typeof value.name !== 'string'
    ) {
      throw new Error('Invalid backend menu route');
    }
    const source = value as unknown as BackendMenuRoute;
    const children = source.children
      ? convertBackendRoutes(source.children, allowMissingTarget)
      : undefined;
    const component = resolveView(source.component);
    const meta = normalizeBackendMeta(source.meta);
    const redirect = normalizeBackendRedirect(source.redirect);
    if (
      !allowMissingTarget &&
      !children?.length &&
      !component &&
      !redirect &&
      !meta?.href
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

/** 同名路由递归合并；后端权限和元数据优先，前端补充本地组件与子路由。 */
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
    result[backendIndex] = {
      ...frontendRoute,
      ...backendRoute,
      children: children.length ? children : undefined,
      meta: { ...frontendRoute.meta, ...backendRoute.meta },
    } as RouteRecordRaw;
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
    normalizeRouteRedirects(
      filterAccessibleRoutes(asyncRoutes, new Set(roles)),
      true,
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
      return normalizeRouteRedirects(mergeRoutesByName(backend, frontend));
    }
    default:
      return frontendRoutes();
  }
}

export { generateAccessibleRoutes };
