<script setup lang="ts">
defineOptions({ name: 'QinDataPanel' });

withDefaults(
  defineProps<{
    title?: string;
    description?: string;
    /** 无标题面板（例如筛选栏）直接使用内边距。 */
    padded?: boolean;
  }>(),
  { description: '', padded: true, title: '' },
);
</script>

<template>
  <section class="border-border/70 bg-card rounded-xl border shadow-xs">
    <header
      v-if="title || description || $slots.actions"
      class="border-border/60 flex flex-wrap items-start justify-between gap-3 border-b px-4 py-3"
    >
      <div class="min-w-0 space-y-0.5">
        <h2 v-if="title" class="text-sm font-medium">
          {{ title }}
        </h2>
        <p
          v-if="description"
          class="text-muted-foreground text-xs leading-5 wrap-break-word"
        >
          {{ description }}
        </p>
      </div>
      <div v-if="$slots.actions" class="flex shrink-0 items-center gap-2">
        <slot name="actions" />
      </div>
    </header>

    <div :class="padded ? 'p-4' : ''">
      <slot />
    </div>
  </section>
</template>
