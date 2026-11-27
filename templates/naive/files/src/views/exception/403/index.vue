<script setup lang="ts">
import { useRouter } from 'vue-router';
import { NButton, NResult } from 'naive-ui';

const router = useRouter();
</script>

<template>
  <main class="bg-background-deep grid min-h-screen place-items-center p-6">
    <NResult
      class="max-w-md"
      :description="$t('exception.forbiddenDescription')"
      status="403"
      :title="$t('exception.forbiddenTitle')"
    >
      <template #footer>
        <NButton type="primary" @click="router.replace('/auth/login')">
          {{ $t('exception.backLogin') }}
        </NButton>
      </template>
    </NResult>
  </main>
</template>
