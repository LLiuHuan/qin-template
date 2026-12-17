<script setup lang="ts">
import { ElButton, ElResult } from 'element-plus';
import { useRouter } from 'vue-router';

const router = useRouter();
</script>

<template>
  <main class="bg-background-deep grid min-h-screen place-items-center p-6">
    <ElResult class="max-w-md" icon="warning">
      <template #title>
        <p class="text-primary-text text-sm font-medium">403</p>
        <h1 class="mt-2 text-3xl font-semibold">
          {{ $t('exception.forbiddenTitle') }}
        </h1>
      </template>
      <template #sub-title>
        <p class="text-muted-foreground mt-3 text-sm">
          {{ $t('exception.forbiddenDescription') }}
        </p>
      </template>
      <template #extra>
        <ElButton type="primary" @click="router.replace('/auth/login')">
          {{ $t('exception.backHome') }}
        </ElButton>
      </template>
    </ElResult>
  </main>
</template>
