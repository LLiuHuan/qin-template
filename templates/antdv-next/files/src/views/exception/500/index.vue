<!--
  500 服务端错误（antdv-next 版）

  naive 的 NResult 与 antd 的 Result 槽位不同：
  - `description` -> `sub-title`；
  - 失败原因提示放在默认插槽（antd 的 content 区），
    操作按钮放在 `#extra`（antd 没有 footer 槽，且 extra 位于 content 之上）。
-->
<script setup lang="ts">
import { Button, Result } from 'antdv-next';
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { $t } from '@/locales';
import { useAccessStore } from '@/store/modules/access';
import { useSessionStore } from '@/store/modules/session';
import { useSettingStore } from '@/store/modules/setting';
import { useTabbarStore } from '@/store/modules/tabbar';
import { resolveInternalRoute } from '@/utils/router/navigation';

const route = useRoute();
const router = useRouter();
const accessStore = useAccessStore();
const { preferences } = useSettingStore();

/**
 * 失败原因决定用户该做什么：网络层失败要确认后端是否在运行，
 * 服务端报错则只需要稍后重试。
 */
const failureReason = computed(() => String(route.query.reason ?? 'server'));
const isNetworkFailure = computed(() => failureReason.value === 'network');
const isInternalFailure = computed(() => failureReason.value === 'internal');
const description = computed(() => {
  if (isNetworkFailure.value)
    return $t('exception.serverErrorNetworkDescription');
  if (isInternalFailure.value)
    return $t('exception.serverErrorInternalDescription');
  return '';
});

function retry(): void {
  // 失败结果不会被缓存，这里会真正重新发起访问上下文请求。
  accessStore.resetAccessCheck();
  void router.replace(
    resolveInternalRoute(route.query.redirect, preferences.app.defaultHomePath),
  );
}

/** 会话上下文反复失败时，退回登录页比反复刷新更有效，也不需要清理浏览器缓存。 */
async function backToLogin(): Promise<void> {
  useSessionStore().clearSession({ broadcast: false });
  useTabbarStore().clearTabs();
  await router.replace({ path: '/auth/login', replace: true });
}
</script>

<template>
  <main class="bg-background-deep grid min-h-screen place-items-center p-6">
    <Result
      class="max-w-md"
      :sub-title="description || $t('exception.serverErrorDescription')"
      status="500"
      :title="$t('exception.serverErrorTitle')"
    >
      <div v-if="isNetworkFailure || isInternalFailure" class="text-center">
        <p
          v-if="isNetworkFailure"
          class="text-muted-foreground text-xs leading-5"
        >
          {{ $t('exception.serverErrorNetworkHint') }}
        </p>
        <p
          v-else-if="isInternalFailure"
          class="text-muted-foreground text-xs leading-5"
        >
          {{ $t('exception.serverErrorInternalHint') }}
        </p>
      </div>

      <template #extra>
        <div class="flex items-center justify-center gap-2">
          <Button :auto-insert-space="false" type="primary" @click="retry">
            {{ $t('exception.retry') }}
          </Button>
          <Button :auto-insert-space="false" @click="backToLogin">
            {{ $t('exception.backToLogin') }}
          </Button>
        </div>
      </template>
    </Result>
  </main>
</template>
