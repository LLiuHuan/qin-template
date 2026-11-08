<script setup lang="ts">
import type { DialogRootEmits, DialogRootProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import { useForwardPropsEmits } from 'reka-ui';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import Command from './Command.vue';

const props = withDefaults(
  defineProps<
    DialogRootProps & {
      title?: string;
      description?: string;
      contentClass?: HTMLAttributes['class'];
      showCloseButton?: boolean;
    }
  >(),
  {
    title: 'Command Palette',
    description: 'Search for a command to run...',
    showCloseButton: false,
  },
);
const emits = defineEmits<DialogRootEmits>();

const delegatedProps = reactiveOmit(
  props,
  'contentClass',
  'description',
  'showCloseButton',
  'title',
);
const forwarded = useForwardPropsEmits(delegatedProps, emits);
</script>

<template>
  <Dialog v-slot="slotProps" v-bind="forwarded">
    <DialogContent
      :class="props.contentClass"
      class="overflow-hidden p-0"
      :show-close-button="props.showCloseButton"
    >
      <DialogHeader class="sr-only">
        <DialogTitle>{{ props.title }}</DialogTitle>
        <DialogDescription>{{ props.description }}</DialogDescription>
      </DialogHeader>
      <Command>
        <slot v-bind="slotProps" />
      </Command>
    </DialogContent>
  </Dialog>
</template>
