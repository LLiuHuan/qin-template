<script setup lang="ts">
import type { Color } from 'reka-ui';
import { computed, ref, watch } from 'vue';
import {
  ColorAreaArea,
  ColorAreaRoot,
  ColorAreaThumb,
  ColorFieldInput,
  ColorFieldRoot,
  ColorSliderRoot,
  ColorSliderThumb,
  ColorSliderTrack,
  ColorSwatch,
  colorToString,
  normalizeColor,
} from 'reka-ui';

import { QinIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';

defineOptions({ name: 'ColorPicker' });

const props = withDefaults(
  defineProps<{
    alphaLabel?: string;
    disabled?: boolean;
    hueLabel?: string;
    label: string;
    modelValue: string;
    valuesLabel?: string;
  }>(),
  {
    alphaLabel: 'Alpha',
    disabled: false,
    hueLabel: 'Hue',
    valuesLabel: 'Values',
  },
);

const emit = defineEmits<{
  'update:modelValue': [value: string];
  valueCommit: [value: string];
}>();

const open = ref(false);

function toHex(value: string | Color): string {
  try {
    return colorToString(normalizeColor(value), 'hex');
  } catch {
    return '#000000';
  }
}

/** 统一输出十六进制，透明色会保留为八位 HEX。 */
const normalizedColor = computed(() => toHex(props.modelValue));

function updateColor(value: string | Color): void {
  emit('update:modelValue', toHex(value));
}

function commitColor(value: string | Color = normalizedColor.value): void {
  emit('valueCommit', toHex(value));
}

/*
 * ColorField 在失焦时提交输入值；Popover 关闭时再发出一次最终值，
 * 让鼠标、键盘和点击外部关闭三种操作都具有一致的提交语义。
 */
watch(open, (value, previousValue) => {
  if (!value && previousValue) commitColor();
});
</script>

<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child>
      <Button
        :aria-label="label"
        :disabled="disabled"
        class="h-8 min-w-28 justify-between gap-2 px-2 font-mono text-xs font-normal uppercase tabular-nums"
        type="button"
        variant="outline"
      >
        <span class="flex min-w-0 items-center gap-2">
          <ColorSwatch
            :color="normalizedColor"
            class="border-border size-4 shrink-0 rounded-sm border shadow-xs"
            style="background-color: var(--reka-color-swatch-color)"
          />
          <span class="truncate">{{ normalizedColor }}</span>
        </span>
        <QinIcon
          class="text-muted-foreground size-3.5"
          icon="lucide:chevrons-up-down"
        />
      </Button>
    </PopoverTrigger>

    <PopoverContent align="end" class="w-72 space-y-4 p-3">
      <ColorAreaRoot
        v-slot="{ style }"
        color-space="hsb"
        :disabled="disabled"
        :model-value="normalizedColor"
        x-channel="saturation"
        y-channel="brightness"
        @change-end="commitColor"
        @update:model-value="updateColor"
      >
        <ColorAreaArea
          :style="style"
          class="relative h-36 w-full cursor-crosshair touch-none overflow-hidden rounded-md shadow-inner outline-none"
        >
          <ColorAreaThumb
            class="block size-4 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.28)] outline-none"
            :style="{ backgroundColor: normalizedColor }"
          />
        </ColorAreaArea>
      </ColorAreaRoot>

      <div class="space-y-2">
        <p class="text-muted-foreground text-xs font-medium">
          {{ hueLabel }}
        </p>
        <ColorSliderRoot
          channel="hue"
          color-space="hsb"
          :disabled="disabled"
          :model-value="normalizedColor"
          class="relative flex h-5 w-full touch-none items-center select-none"
          @change-end="commitColor"
          @update:model-value="updateColor"
        >
          <ColorSliderTrack
            class="relative h-3 w-full grow overflow-hidden rounded-full"
          />
          <ColorSliderThumb
            class="block size-4 cursor-grab rounded-full border-2 border-white bg-transparent shadow-[0_0_0_1px_rgb(0_0_0/0.28)] outline-none active:cursor-grabbing"
          />
        </ColorSliderRoot>
      </div>

      <div class="space-y-2">
        <p class="text-muted-foreground text-xs font-medium">
          {{ alphaLabel }}
        </p>
        <ColorSliderRoot
          channel="alpha"
          :disabled="disabled"
          :model-value="normalizedColor"
          class="relative flex h-5 w-full touch-none items-center select-none"
          @change-end="commitColor"
          @update:model-value="updateColor"
        >
          <ColorSliderTrack
            class="relative h-3 w-full grow overflow-hidden rounded-full bg-[length:8px_8px]"
          />
          <ColorSliderThumb
            class="block size-4 cursor-grab rounded-full border-2 border-white bg-transparent shadow-[0_0_0_1px_rgb(0_0_0/0.28)] outline-none active:cursor-grabbing"
          />
        </ColorSliderRoot>
      </div>

      <div class="space-y-2">
        <p class="text-muted-foreground text-xs font-medium">
          {{ valuesLabel }}
        </p>
        <div class="flex items-center gap-2">
          <ColorSwatch
            :color="normalizedColor"
            class="border-border size-8 shrink-0 rounded-md border shadow-xs"
            style="background-color: var(--reka-color-swatch-color)"
          />
          <ColorFieldRoot
            :disabled="disabled"
            disable-wheel-change
            :model-value="normalizedColor"
            class="min-w-0 flex-1"
            @update:model-value="updateColor"
          >
            <ColorFieldInput
              :aria-label="`${label} HEX`"
              class="border-input bg-background h-8 w-full rounded-md border px-2 font-mono text-xs uppercase tabular-nums transition-colors outline-none disabled:cursor-not-allowed disabled:opacity-50"
            />
          </ColorFieldRoot>
        </div>

        <div class="grid grid-cols-4 gap-1.5">
          <ColorFieldRoot
            v-for="field in [
              { channel: 'hue', shortLabel: 'H' },
              { channel: 'saturation', shortLabel: 'S' },
              { channel: 'lightness', shortLabel: 'L' },
              { channel: 'alpha', shortLabel: 'A' },
            ] as const"
            :key="field.channel"
            :channel="field.channel"
            color-space="hsl"
            :disabled="disabled"
            disable-wheel-change
            :model-value="normalizedColor"
            class="relative min-w-0"
            @update:model-value="updateColor"
          >
            <ColorFieldInput
              :aria-label="`${label} ${field.shortLabel}`"
              class="border-input bg-background h-8 w-full rounded-md border pr-5 pl-2 text-center font-mono text-xs tabular-nums transition-colors outline-none disabled:cursor-not-allowed disabled:opacity-50"
            />
            <span
              aria-hidden="true"
              class="text-muted-foreground pointer-events-none absolute top-1/2 right-1.5 -translate-y-1/2 text-[10px]"
            >
              {{ field.shortLabel }}
            </span>
          </ColorFieldRoot>
        </div>
      </div>
    </PopoverContent>
  </Popover>
</template>
