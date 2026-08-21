<script setup lang="ts">
import {
  NumberField,
  NumberFieldContent,
  NumberFieldDecrement,
  NumberFieldIncrement,
  NumberFieldInput,
} from '@/components/ui/number-field';
import SettingItem from './setting-item.vue';

defineOptions({ name: 'SettingNumber' });

const props = withDefaults(
  defineProps<{
    disabled?: boolean;
    label: string;
    max: number;
    min: number;
    modelValue: number;
    step?: number;
  }>(),
  { step: 1 },
);

const emit = defineEmits<{
  'update:modelValue': [value: number];
}>();

function update(value: number | undefined): void {
  if (value === undefined || !Number.isFinite(value)) return;
  const nextValue = Math.min(props.max, Math.max(props.min, value));
  emit('update:modelValue', nextValue);
}
</script>

<template>
  <SettingItem :disabled="disabled" :label="label">
    <NumberField
      :disabled="disabled"
      :max="max"
      :min="min"
      :model-value="modelValue"
      :step="step"
      @update:model-value="update"
    >
      <NumberFieldContent class="w-24">
        <NumberFieldDecrement
          :aria-label="$t('common.decrease', { label })"
          class="text-muted-foreground hover:text-primary left-px flex size-[30px] cursor-pointer items-center justify-center rounded-l-sm p-0 transition-colors"
          :title="$t('common.decrease', { label })"
        />
        <NumberFieldInput
          :aria-label="label"
          class="h-8 px-7 text-xs tabular-nums shadow-none"
        />
        <NumberFieldIncrement
          :aria-label="$t('common.increase', { label })"
          class="text-muted-foreground hover:text-primary right-px flex size-[30px] cursor-pointer items-center justify-center rounded-r-sm p-0 transition-colors"
          :title="$t('common.increase', { label })"
        />
      </NumberFieldContent>
    </NumberField>
  </SettingItem>
</template>
