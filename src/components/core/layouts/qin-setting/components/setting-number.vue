<script setup lang="ts">
import { ref, watch } from 'vue';

import { QinIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';
import { ButtonGroup, ButtonGroupText } from '@/components/ui/button-group';
import { Input } from '@/components/ui/input';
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
    unit?: string;
  }>(),
  { step: 1, unit: '' },
);

const emit = defineEmits<{
  'update:modelValue': [value: number];
}>();

const draftValue = ref<string | number>(String(props.modelValue));

watch(
  () => props.modelValue,
  (value) => {
    draftValue.value = String(value);
  },
);

function update(value: number) {
  const nextValue = Math.min(props.max, Math.max(props.min, value));
  draftValue.value = String(nextValue);
  emit('update:modelValue', nextValue);
}

/** 输入结束后统一校验边界，输入过程中允许暂时留空。 */
function commitInput() {
  const rawValue = String(draftValue.value ?? '');
  const value = Number(rawValue);
  if (!rawValue.trim() || !Number.isFinite(value)) {
    draftValue.value = String(props.modelValue);
    return;
  }
  update(value);
}
</script>

<template>
  <SettingItem :disabled="disabled" :label="label">
    <ButtonGroup>
      <Button
        :aria-label="$t('common.decrease', { label })"
        :disabled="disabled || modelValue <= min"
        class="size-8 disabled:opacity-40"
        size="icon-sm"
        :title="$t('common.decrease', { label })"
        type="button"
        variant="outline"
        @click="update(modelValue - step)"
      >
        <QinIcon class="size-3.5" icon="lucide:minus" />
      </Button>
      <Input
        v-model="draftValue"
        :aria-label="label"
        :disabled="disabled"
        class="h-8 w-16 min-w-16 [appearance:textfield] px-1.5 text-center text-xs tabular-nums focus-visible:z-10 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        inputmode="decimal"
        :max="max"
        :min="min"
        :step="step"
        type="number"
        @blur="commitInput"
        @keydown.enter="commitInput"
        @keydown.esc="draftValue = String(modelValue)"
      />
      <ButtonGroupText
        v-if="unit"
        class="bg-background h-8 min-w-7 justify-center px-1.5 text-xs font-normal"
      >
        {{ unit }}
      </ButtonGroupText>
      <Button
        :aria-label="$t('common.increase', { label })"
        :disabled="disabled || modelValue >= max"
        class="size-8 disabled:opacity-40"
        size="icon-sm"
        :title="$t('common.increase', { label })"
        type="button"
        variant="outline"
        @click="update(modelValue + step)"
      >
        <QinIcon class="size-3.5" icon="lucide:plus" />
      </Button>
    </ButtonGroup>
  </SettingItem>
</template>
