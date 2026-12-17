<script setup lang="ts">
import { ElButton, ElResult } from 'element-plus';
import { useRouter } from 'vue-router';

import { useSettingStore } from '@/store/modules/setting';
import { resolveInternalRoute } from '@/utils/router/navigation';

const router = useRouter();
const { preferences } = useSettingStore();

function backHome(): void {
  void router.replace(resolveInternalRoute(preferences.app.defaultHomePath));
}
</script>

<template>
  <main class="bg-background-deep grid min-h-screen place-items-center p-6">
    <ElResult class="max-w-md" icon="info">
      <template #title>
        <p class="text-primary-text text-sm font-medium">404</p>
        <h1 class="mt-2 text-3xl font-semibold">
          {{ $t('exception.notFoundTitle') }}
        </h1>
      </template>
      <template #sub-title>
        <p class="text-muted-foreground mt-3 text-sm">
          {{ $t('exception.notFoundDescription') }}
        </p>
      </template>
      <template #extra>
        <ElButton type="primary" @click="backHome">
          {{ $t('exception.backWorkspace') }}
        </ElButton>
      </template>
    </ElResult>
  </main>
</template>
