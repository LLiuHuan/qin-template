<script lang="ts" setup>
import type { ToasterProps } from 'vue-sonner';
import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
  XIcon,
} from '@lucide/vue';
import { Toaster as Sonner } from 'vue-sonner';
import { computed } from 'vue';
import 'vue-sonner/style.css';

import { cn } from '@/utils/common';

const props = defineProps<ToasterProps>();
const HIGHEST_LAYER_Z_INDEX = 2_147_483_647;
const toasterStyle = computed(() => ({
  ...props.style,
  '--normal-bg': 'var(--popover)',
  '--normal-text': 'var(--popover-foreground)',
  '--normal-border': 'var(--border)',
  '--border-radius': 'var(--radius)',
  zIndex: HIGHEST_LAYER_Z_INDEX,
}));
</script>

<template>
  <Sonner
    v-bind="props"
    :class="cn('toaster group', props.class)"
    :style="toasterStyle"
  >
    <template #success-icon>
      <CircleCheckIcon class="size-4" />
    </template>
    <template #info-icon>
      <InfoIcon class="size-4" />
    </template>
    <template #warning-icon>
      <TriangleAlertIcon class="size-4" />
    </template>
    <template #error-icon>
      <OctagonXIcon class="size-4" />
    </template>
    <template #loading-icon>
      <Loader2Icon class="size-4 animate-spin" />
    </template>
    <template #close-icon>
      <XIcon class="size-4" />
    </template>
  </Sonner>
</template>
