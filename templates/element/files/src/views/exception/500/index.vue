<script setup lang="ts">
import { ElButton, ElResult } from 'element-plus';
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
    <ElResult class="max-w-md" icon="error">
      <template #title>
        <p class="text-primary-text text-sm font-medium">500</p>
        <h1 class="mt-2 text-3xl font-semibold">
          {{ $t('exception.serverErrorTitle') }}
        </h1>
      </template>
      <template #sub-title>
        <p class="text-muted-foreground mt-3 text-sm">
          {{ description || $t('exception.serverErrorDescription') }}
        </p>
        <p
          v-if="isNetworkFailure"
          class="text-muted-foreground mt-2 text-xs leading-5"
        >
          {{ $t('exception.serverErrorNetworkHint') }}
        </p>
        <p
          v-else-if="isInternalFailure"
          class="text-muted-foreground mt-2 text-xs leading-5"
        >
          {{ $t('exception.serverErrorInternalHint') }}
        </p>
      </template>
      <template #extra>
        <div class="flex items-center justify-center gap-2">
          <ElButton type="primary" @click="retry">
            {{ $t('exception.retry') }}
          </ElButton>
          <ElButton @click="backToLogin">
            {{ $t('exception.backToLogin') }}
          </ElButton>
        </div>
      </template>
    </ElResult>
  </main>
</template>
