import { watch } from 'vue';

import type { Router } from 'vue-router';
import { store } from '@/store';
import { useSessionStore } from '@/store/modules/session';
import { useSettingStore } from '@/store/modules/setting';
import { useTabbarStore } from '@/store/modules/tabbar';
import {
  initializeCrossTabTransport,
  publishPreferenceSyncEvent,
} from '@/utils/cross-tab-sync';
import { normalizePreferenceSnapshot } from '@/utils/preference';
import { sessionStg, storageSessionKeys } from '@/utils/storage';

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

    // 登录消息不携带 token：移除本窗口的私有旧 token 后，通过重新启动只读取
    // 发送窗口已经写入的共享持久化会话。非“记住登录”会安全停留在登录页。
    if (event.type === 'login') {
      sessionStg.remove(storageSessionKeys.token);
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
