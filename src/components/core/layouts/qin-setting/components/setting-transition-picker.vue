<script setup lang="ts">
import type { TransitionPresetType } from '@/utils/preference';

import { TransitionPresets } from '@/utils/preference';

defineOptions({ name: 'SettingTransitionPicker' });

const modelValue = defineModel<TransitionPresetType>({ required: true });

const presets = [
  { labelKey: 'setting.fade', value: TransitionPresets.Fade },
  { labelKey: 'setting.fadeSlide', value: TransitionPresets.FadeSlide },
  { labelKey: 'setting.fadeUp', value: TransitionPresets.FadeUp },
  { labelKey: 'setting.fadeDown', value: TransitionPresets.FadeDown },
] as const;
</script>

<template>
  <div class="mt-3 mb-2 grid grid-cols-4 gap-3 px-2">
    <button
      v-for="preset in presets"
      :key="preset.value"
      :aria-label="$t(preset.labelKey)"
      :aria-pressed="modelValue === preset.value"
      :class="
        modelValue === preset.value
          ? 'border-primary ring-primary/25 bg-primary/5 ring-2'
          : 'border-border hover:border-primary/55 hover:bg-accent-hover/55'
      "
      :title="$t(preset.labelKey)"
      class="focus-visible:ring-ring flex min-w-0 cursor-pointer justify-center overflow-hidden rounded-md border p-2 transition-[border-color,background-color,box-shadow,transform] duration-200 outline-none hover:-translate-y-px focus-visible:ring-2"
      type="button"
      @click="modelValue = preset.value"
    >
      <span
        :class="`${preset.value}-slow`"
        class="bg-primary block h-10 w-12 rounded-md"
      />
    </button>
  </div>
</template>
