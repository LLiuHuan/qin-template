import { watch } from 'vue';

import type { Router } from 'vue-router';
import { store } from '@/store';
import { useSessionStore } from '@/store/modules/session';
import { useSettingStore } from '@/store/modules/setting';
import { useTabbarStore } from '@/store/modules/tabbar';
import {
  initializeCrossTabTransport,
  publishPreferenceSyncEvent,
  shouldClearPersistedToken,
} from '@/utils/cross-tab-sync';
import { normalizePreferenceSnapshot } from '@/utils/preference';
import {
  localStg,
  sessionStg,
  storageLocalKeys,
  storageSessionKeys,
} from '@/utils/storage';

let disposeSync: (() => void) | undefined;

function compareEventOrder(
  left: { id: string; timestamp: number },
  right: { id: string; timestamp: number },
): number {
  return left.timestamp - right.timestamp || left.id.localeCompare(right.id);
}

/**
 * 同步身份状态和完整偏好配置，不同步各窗口独立维护的业务页签列表。
 * 身份切换时清理页签仅用于隔离前后两个账号的页面上下文。
 */
export function initializeCrossTabSync(router: Router): void {
  disposeSync?.();

  const sessionStore = useSessionStore(store);
  const settingStore = useSettingStore(store);
  const tabbarStore = useTabbarStore(store);
  let appliedPreferenceSnapshot: string | undefined;
  let latestPreferenceEvent: { id: string; timestamp: number } | undefined;

  const stopPreferenceWatch = watch(
    () => JSON.stringify(settingStore.preferences),
    (snapshot) => {
      if (snapshot === appliedPreferenceSnapshot) {
        appliedPreferenceSnapshot = undefined;
        return;
      }
      latestPreferenceEvent = publishPreferenceSyncEvent(
        settingStore.preferences,
      );
    },
    { flush: 'post' },
  );

  const stopTransport = initializeCrossTabTransport((event) => {
    if (event.type === 'preferences') {
      if (
        latestPreferenceEvent &&
        compareEventOrder(event, latestPreferenceEvent) <= 0
      ) {
        return;
      }
      latestPreferenceEvent = event;
      const normalized = normalizePreferenceSnapshot(
        settingStore.preferences,
        event.payload.preferences,
      );
      appliedPreferenceSnapshot = JSON.stringify(normalized);
      settingStore.patchPreferences(normalized);
      return;
    }

    // 登录事件携带发送方写入的持久化 token：接收方先清掉本窗口私有 token，
    // 再决定是否清理共享存储里的持久化 token，然后重启应用。
    if (event.type === 'login') {
      sessionStg.remove(storageSessionKeys.token);
      // A 标签页「记住登录」留下的旧账号 token 会在 localStorage 里跨标签共享，
      // B 标签页登录新账号后如果不清，旧账号仍会被后续请求/刷新复用，造成同浏览器
      // 两账号并存。但发送方广播前已经写好新 token，此时共享存储里读到的就是事件
      // 里的新 token；两者相等必须保留，否则会删掉新账号刚写入的「记住登录」凭据。
      if (
        shouldClearPersistedToken(
          localStg.get(storageLocalKeys.token),
          event.payload,
        )
      ) {
        localStg.remove(storageLocalKeys.token);
      }
      tabbarStore.clearTabs();
      globalThis.location.reload();
      return;
    }

    sessionStore.clearSession({ broadcast: false });
    tabbarStore.clearTabs();
    const redirect =
      event.type === 'expired' ? router.currentRoute.value.fullPath : undefined;
    void router.replace({
      path: '/auth/login',
      query: redirect ? { redirect } : undefined,
    });
  });

  disposeSync = () => {
    stopPreferenceWatch();
    stopTransport();
    disposeSync = undefined;
  };
}

if (import.meta.hot) {
  import.meta.hot.dispose(() => disposeSync?.());
}
