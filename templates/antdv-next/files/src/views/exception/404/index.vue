<!--
  404 页面不存在（antdv-next 版）

  naive 的 NResult 与 antd 的 Result 槽位不同：
  - `description` -> `sub-title`；
  - 操作按钮从 naive 的 `#footer` 移到 antd 的 `#extra`（antd 没有 footer 槽）。
-->
<script setup lang="ts">
import { Button, Result } from 'antdv-next';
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
    <Result
      class="max-w-md"
      :sub-title="$t('exception.notFoundDescription')"
      status="404"
      :title="$t('exception.notFoundTitle')"
    >
      <template #extra>
        <Button :auto-insert-space="false" type="primary" @click="backHome">
          {{ $t('exception.backWorkspace') }}
        </Button>
      </template>
    </Result>
  </main>
</template>
