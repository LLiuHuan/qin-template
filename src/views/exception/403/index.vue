<script setup lang="ts">
import { useRouter } from 'vue-router';

import { QinIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';

const router = useRouter();
</script>

<template>
  <main class="bg-background-deep grid min-h-screen place-items-center p-6">
    <div class="max-w-md text-center">
      <QinIcon
        class="text-primary mx-auto mb-5 size-16"
        icon="lucide:shield-alert"
      />
      <p class="text-primary text-sm font-medium">403</p>
      <h1 class="mt-2 text-3xl font-semibold">
        {{ $t('exception.forbiddenTitle') }}
      </h1>
      <p class="text-muted-foreground mt-3 text-sm">
        {{ $t('exception.forbiddenDescription') }}
      </p>
      <Button class="mt-6" type="button" @click="router.replace('/auth/login')">
        {{ $t('exception.backLogin') }}
      </Button>
    </div>
  </main>
</template>
