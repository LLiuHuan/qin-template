<script setup lang="ts" generic="T extends string | number">
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

defineOptions({ name: 'SettingToggle' });

const props = defineProps<{
  disabled?: boolean;
  label?: string;
  modelValue: T;
  options: readonly { label: string; value: T }[];
}>();

const emit = defineEmits<{
  'update:modelValue': [value: T];
}>();

/** Reka ToggleGroup 使用字符串值，这里负责恢复调用方原始值类型。 */
function handleUpdate(value: unknown) {
  if (typeof value !== 'string' || !value) return;
  const option = props.options.find((item) => String(item.value) === value);
  if (option) emit('update:modelValue', option.value);
}
</script>

<template>
  <div
    :class="[
      label ? 'justify-between' : 'justify-center',
      disabled
        ? 'pointer-events-none cursor-not-allowed opacity-50'
        : 'hover:bg-accent-hover/55',
    ]"
    class="my-1 flex min-h-10 items-center gap-3 rounded-md px-2 py-2 transition-colors duration-200"
  >
    <span v-if="label" class="text-sm">{{ label }}</span>
    <ToggleGroup
      :disabled="disabled"
      :model-value="String(modelValue)"
      :spacing="2"
      size="sm"
      type="single"
      variant="outline"
      class="gap-2"
      @update:model-value="handleUpdate"
    >
      <ToggleGroupItem
        v-for="option in options"
        :key="option.value"
        :disabled="disabled"
        :value="String(option.value)"
        class="text-muted-foreground hover:bg-accent-hover hover:text-foreground data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:border-primary h-7 min-w-11 rounded-sm px-2.5 text-xs shadow-none transition-[color,background-color,border-color,transform] duration-200 ease-out enabled:hover:-translate-y-px enabled:active:translate-y-0"
      >
        {{ option.label }}
      </ToggleGroupItem>
    </ToggleGroup>
  </div>
</template>
