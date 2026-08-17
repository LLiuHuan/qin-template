<script setup lang="ts">
import { Switch } from '@/components/ui/switch';
import SettingItem from './setting-item.vue';

defineOptions({ name: 'SettingSwitch' });

defineProps<{
  disabled?: boolean;
  label: string;
  modelValue: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
}>();
</script>

<template>
  <SettingItem :disabled="disabled" :label="label">
    <Switch
      :aria-label="label"
      :disabled="disabled"
      :model-value="modelValue"
      @update:model-value="emit('update:modelValue', $event)"
    />
  </SettingItem>
</template>
