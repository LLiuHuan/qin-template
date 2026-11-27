import type { Router } from 'vue-router';

import { reportApplicationError } from '@/utils/error-reporter';
import { generateStorageKey } from '@/utils/storage';

/**
 * 构建产物更新后的旧页面自愈。
 *
 * 前端重新构建或开发服务器重新优化依赖后，旧页面里指向的分块文件已经不存在，
 * 懒加载路由组件会抛出 `Failed to fetch dynamically imported module` 一类的错误。
 * 这类错误刷新一次即可恢复，但如果产物持续缺失就会变成无限刷新，因此用一次性
 * 标记限制自动重载频率，超限后交给上层正常报错。
 */

/** 记录上次自动重载时间，用于避免刷新风暴。 */
const RELOAD_MARKER_KEY = generateStorageKey('chunk-reload-at');

/** 同一时间窗口内只自动重载一次。 */
const RELOAD_COOLDOWN_MS = 10_000;

const DYNAMIC_IMPORT_ERROR_PATTERNS = [
  'failed to fetch dynamically imported module',
  'error loading dynamically imported module',
  'importing a module script failed',
  'unable to preload css',
] as const;

/** 判断错误是否来自动态导入（即构建产物缺失，而不是业务逻辑异常）。 */
export function isDynamicImportError(error: unknown): boolean {
  if (!error) return false;
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : '';
  const normalized = message.toLowerCase();
  return DYNAMIC_IMPORT_ERROR_PATTERNS.some((pattern) =>
    normalized.includes(pattern),
  );
}

/**
 * 读取上次自动重载时间。
 *
 * 没有标记时返回 `undefined` 而不是 0，避免把「从未重载」与时间戳 0 混为一谈。
 */
function readLastReloadAt(): number | undefined {
  try {
    const raw = sessionStorage.getItem(RELOAD_MARKER_KEY);
    if (raw === null) return undefined;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

function writeLastReloadAt(timestamp: number): void {
  try {
    sessionStorage.setItem(RELOAD_MARKER_KEY, String(timestamp));
  } catch {
    // 隐私模式下 sessionStorage 可能不可写；此时退化为每次都可重载一次。
  }
}

/**
 * 刷新页面以重新获取产物；冷却窗口内已经重载过则放弃，交由调用方继续报错。
 *
 * @returns 是否触发了重载
 */
export function recoverFromStaleChunk(now = Date.now()): boolean {
  const lastReloadAt = readLastReloadAt();
  if (lastReloadAt !== undefined && now - lastReloadAt < RELOAD_COOLDOWN_MS) {
    return false;
  }
  writeLastReloadAt(now);
  globalThis.location?.reload();
  return true;
}

/**
 * 注册构建产物缺失的自愈入口。
 *
 * - `vite:preloadError`：Vite 预加载依赖分块失败时抛出；
 * - `router.onError`：懒加载路由组件失败时由 vue-router 抛出。
 */
export function installChunkLoadRecovery(router: Router): void {
  globalThis.addEventListener?.('vite:preloadError', (event) => {
    const payload = (event as Event & { payload?: unknown }).payload;
    reportApplicationError(payload ?? new Error('vite:preloadError'), {
      source: 'chunk',
    });
    if (recoverFromStaleChunk()) event.preventDefault();
  });

  router.onError((error) => {
    if (!isDynamicImportError(error)) return;
    reportApplicationError(error, { source: 'chunk' });
    recoverFromStaleChunk();
  });
}
