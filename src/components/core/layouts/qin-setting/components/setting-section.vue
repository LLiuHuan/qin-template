<script setup lang="ts">
defineOptions({ name: 'SettingSection' });

defineProps<{
  description?: string;
  title: string;
}>();
</script>

<template>
  <section class="py-4">
    <div class="mb-3 px-2">
      <h3 class="text-sm leading-none font-semibold">{{ title }}</h3>
      <p v-if="description" class="text-muted-foreground mt-1 text-xs">
        {{ description }}
      </p>
    </div>
    <div>
      <slot />
    </div>
  </section>
</template>
