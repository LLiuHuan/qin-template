<script setup lang="ts">
import { useRouter } from 'vue-router';
import { QinIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';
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
    <div class="max-w-md text-center">
      <QinIcon
        class="text-primary-text mx-auto mb-5 size-16"
        icon="lucide:file-question-mark"
      />
      <p class="text-primary-text text-sm font-medium">404</p>
      <h1 class="mt-2 text-3xl font-semibold">
        {{ $t('exception.notFoundTitle') }}
      </h1>
      <p class="text-muted-foreground mt-3 text-sm">
        {{ $t('exception.notFoundDescription') }}
      </p>
      <Button class="mt-6" type="button" @click="backHome">
        {{ $t('exception.backWorkspace') }}
      </Button>
    </div>
  </main>
</template>
