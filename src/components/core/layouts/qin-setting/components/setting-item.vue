<script setup lang="ts">
defineOptions({ name: 'SettingItem' });

defineProps<{
  disabled?: boolean;
  description?: string;
  label: string;
}>();
</script>

<template>
  <div
    :class="{ 'pointer-events-none opacity-50': disabled }"
    class="hover:bg-accent-hover/55 my-1 flex min-h-10 items-center justify-between gap-4 rounded-md px-2 py-2.5 transition-colors duration-200"
  >
    <div class="min-w-0">
      <div class="text-sm leading-5">{{ label }}</div>
      <div
        v-if="description"
        class="text-muted-foreground mt-0.5 text-xs leading-5"
      >
        {{ description }}
      </div>
    </div>
    <div class="shrink-0">
      <slot />
    </div>
  </div>
</template>
