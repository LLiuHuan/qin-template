<!--
  403 无权限（antdv-next 版）

  naive 的 NResult 与 antd 的 Result 槽位不同：
  - `description` -> `sub-title`；
  - 操作按钮从 naive 的 `#footer` 移到 antd 的 `#extra`（antd 没有 footer 槽）。
  其余结构（外层 main 居中、Tailwind 间距）与 naive 版逐字一致。
-->
<script setup lang="ts">
import { Button, Result } from 'antdv-next';
import { useRouter } from 'vue-router';

const router = useRouter();
</script>

<template>
  <main class="bg-background-deep grid min-h-screen place-items-center p-6">
    <Result
      class="max-w-md"
      :sub-title="$t('exception.forbiddenDescription')"
      status="403"
      :title="$t('exception.forbiddenTitle')"
    >
      <template #extra>
        <Button
          :auto-insert-space="false"
          type="primary"
          @click="router.replace('/auth/login')"
        >
          {{ $t('exception.backLogin') }}
        </Button>
      </template>
    </Result>
  </main>
</template>
