<script setup lang="ts">
import { useRouter } from 'vue-router';
import { NButton, NResult } from 'naive-ui';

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
    <NResult
      class="max-w-md"
      :description="$t('exception.notFoundDescription')"
      status="404"
      :title="$t('exception.notFoundTitle')"
    >
      <template #footer>
        <NButton type="primary" @click="backHome">
          {{ $t('exception.backWorkspace') }}
        </NButton>
      </template>
    </NResult>
  </main>
</template>
