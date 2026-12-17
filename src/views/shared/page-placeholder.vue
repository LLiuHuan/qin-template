<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';

import { QinIcon } from '@/components/core/base';
import { useI18n } from '@/locales';

defineOptions({ name: 'PagePlaceholder' });

const props = defineProps<{
  icon: string;
  sectionKey: string;
  titleKey: string;
}>();

const route = useRoute();
const { t } = useI18n();
const section = computed(() => t(props.sectionKey));
const title = computed(() => t(props.titleKey));
</script>

<template>
  <section class="mx-auto max-w-7xl">
    <div
      class="border-border bg-card overflow-hidden rounded-2xl border shadow-sm"
    >
      <div
        class="from-primary/10 via-primary/5 grid gap-8 bg-linear-to-br to-transparent p-7 md:grid-cols-[1fr_auto] md:p-10"
      >
        <div class="flex min-w-0 flex-col justify-center">
          <p
            class="text-primary-text mb-3 text-xs font-semibold tracking-[0.2em] uppercase"
          >
            {{ section }}
          </p>
          <h1 class="text-3xl font-semibold tracking-tight">{{ title }}</h1>
          <p class="text-muted-foreground mt-3 max-w-2xl text-sm leading-6">
            {{ $t('page.placeholderDescription', { title }) }}
          </p>
        </div>
        <div
          class="bg-primary text-primary-foreground shadow-primary/15 grid size-28 place-items-center rounded-3xl shadow-lg md:size-32"
        >
          <QinIcon :icon="icon" class="size-12 md:size-14" />
        </div>
      </div>

      <dl
        class="border-border sm:divide-border grid border-t sm:grid-cols-2 sm:divide-x"
      >
        <div class="p-5 md:px-8">
          <dt class="text-muted-foreground text-xs font-medium">
            {{ $t('page.currentRoute') }}
          </dt>
          <dd class="mt-2 truncate font-mono text-sm">{{ route.path }}</dd>
        </div>
        <div class="border-border border-t p-5 sm:border-t-0 md:px-8">
          <dt class="text-muted-foreground text-xs font-medium">
            {{ $t('page.pageStatus') }}
          </dt>
          <dd class="mt-2 flex items-center gap-2 text-sm font-medium">
            <span class="size-2 rounded-full bg-emerald-500" />
            {{ $t('page.ready') }}
          </dd>
        </div>
      </dl>
    </div>
  </section>
</template>
