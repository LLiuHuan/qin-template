<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router';

import { QinIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';
import { useSettingStore } from '@/store/modules/setting';
import { resolveInternalRoute } from '@/utils/router/navigation';

const route = useRoute();
const router = useRouter();
const { preferences } = useSettingStore();

function retry(): void {
  void router.replace(
    resolveInternalRoute(route.query.redirect, preferences.app.defaultHomePath),
  );
}
</script>

<template>
  <main class="bg-background-deep grid min-h-screen place-items-center p-6">
    <div class="max-w-md text-center">
      <QinIcon
        class="text-primary mx-auto mb-5 size-16"
        icon="lucide:server-crash"
      />
      <p class="text-primary text-sm font-medium">500</p>
      <h1 class="mt-2 text-3xl font-semibold">
        {{ $t('exception.serverErrorTitle') }}
      </h1>
      <p class="text-muted-foreground mt-3 text-sm">
        {{ $t('exception.serverErrorDescription') }}
      </p>
      <Button class="mt-6" type="button" @click="retry">
        {{ $t('exception.retry') }}
      </Button>
    </div>
  </main>
</template>
