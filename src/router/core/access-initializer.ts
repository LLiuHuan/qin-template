import type { Router } from 'vue-router';

import { useAccessStore } from '@/store/modules/access';
import { StaleSessionError, useSessionStore } from '@/store/modules/session';
import { useSettingStore } from '@/store/modules/setting';
import { retryTransientRequest } from '@/utils/request';
import { reportApplicationError } from '@/utils/error-reporter';
import { generateAccessibleRoutes } from './access-route-generator';

interface AccessInitializationTask {
  promise: Promise<boolean>;
  sessionVersion: number;
}

let initializationTask: AccessInitializationTask | undefined;

/**
 * 会话版本只在登录、退出或身份失效时变化；正常刷新 token 不会误废弃初始化结果。
 */
function isCurrentSession(sessionVersion: number): boolean {
  return useAccessStore().sessionVersion === sessionVersion;
}

/**
 * 初始化当前用户的资料、权限码和动态路由。
 *
 * 同一会话复用一个 Promise，避免快速连续导航重复请求接口；每次异步写入前
 * 都核对会话版本，防止退出或切换账号后写入上一账号的权限结果。token 在同一
 * 会话内允许正常刷新，因此不作为账号身份标识。
 */
function initializeAccess(router: Router): Promise<boolean> {
  const accessStore = useAccessStore();
  if (accessStore.isAccessChecked) return Promise.resolve(true);

  const sessionVersion = accessStore.sessionVersion;
  if (initializationTask?.sessionVersion === sessionVersion) {
    return initializationTask.promise;
  }

  if (!accessStore.accessToken) return Promise.resolve(false);

  const promise = (async () => {
    try {
      // 后端重启、开发代理刚起来时首批请求会直接失败；先短暂重试，避免把
      // 一次瞬时故障直接变成 500 页面。
      const user = await retryTransientRequest(
        () => useSessionStore().initializeSession(),
        {
          onRetry: (error, attempt) => {
            reportApplicationError(error, {
              context: { attempt },
              source: 'access',
            });
          },
        },
      );
      if (!isCurrentSession(sessionVersion)) return false;

      const { preferences } = useSettingStore();
      const routes = await retryTransientRequest(
        () =>
          generateAccessibleRoutes(
            preferences.app.accessMode,
            user.roles ?? [],
          ),
        {
          onRetry: (error, attempt) => {
            reportApplicationError(error, {
              context: { attempt },
              source: 'access',
            });
          },
        },
      );
      if (!isCurrentSession(sessionVersion)) return false;

      accessStore.applyAccess(router, routes);
      return true;
    } catch (error) {
      // 会话主动失效属于预期竞态，不应被守卫当作服务器异常。
      if (error instanceof StaleSessionError) return false;
      throw error;
    }
  })();

  const trackedPromise = promise.finally(() => {
    if (initializationTask?.promise === trackedPromise) {
      initializationTask = undefined;
    }
  });
  initializationTask = { promise: trackedPromise, sessionVersion };
  return trackedPromise;
}

export { initializeAccess };
