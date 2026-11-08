<script setup lang="ts">
import type {
  DialogContentEmits,
  DialogContentProps,
  FocusOutsideEvent,
  PointerDownOutsideEvent,
} from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { Icon as IconifyIcon } from '@iconify/vue';
import { reactiveOmit } from '@vueuse/core';
import { DialogContent, DialogPortal, useForwardPropsEmits } from 'reka-ui';
import { Button } from '@/components/ui/button';
import { cn } from '@/utils/common';
import SheetClose from './SheetClose.vue';
import SheetOverlay from './SheetOverlay.vue';

interface SheetContentProps extends DialogContentProps {
  class?: HTMLAttributes['class'];
  closeLabel?: string;
  side?: 'top' | 'right' | 'bottom' | 'left';
}

defineOptions({
  inheritAttrs: false,
});

const props = withDefaults(defineProps<SheetContentProps>(), {
  closeLabel: 'Close',
  side: 'right',
});
const emits = defineEmits<DialogContentEmits>();

const delegatedProps = reactiveOmit(props, 'class', 'closeLabel', 'side');

const forwarded = useForwardPropsEmits(delegatedProps, emits);

/** 全局通知位于 Sheet Portal 外，但仍属于应用级可交互内容。 */
function handleInteractOutside(
  event: FocusOutsideEvent | PointerDownOutsideEvent,
): void {
  const target = event.detail.originalEvent.target;
  if (target instanceof Element && target.closest('[data-sonner-toast]')) {
    event.preventDefault();
  }
}
</script>

<template>
  <DialogPortal>
    <SheetOverlay />
    <DialogContent
      data-slot="sheet-content"
      :class="
        cn(
          'bg-background data-[state=open]:animate-in data-[state=closed]:animate-out fixed z-50 flex flex-col gap-4 shadow-lg transition ease-in-out data-[state=closed]:duration-300 data-[state=open]:duration-500',
          side === 'right' &&
            'data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right inset-y-0 right-0 h-full w-3/4 border-l sm:max-w-sm',
          side === 'left' &&
            'data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left inset-y-0 left-0 h-full w-3/4 border-r sm:max-w-sm',
          side === 'top' &&
            'data-[state=closed]:slide-out-to-top data-[state=open]:slide-in-from-top inset-x-0 top-0 h-auto border-b',
          side === 'bottom' &&
            'data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom inset-x-0 bottom-0 h-auto border-t',
          props.class,
        )
      "
      v-bind="{ ...$attrs, ...forwarded }"
      @interact-outside="handleInteractOutside"
      @pointer-down-outside="handleInteractOutside"
    >
      <slot />

      <SheetClose as-child>
        <Button
          :aria-label="closeLabel"
          class="absolute top-3 right-3 z-10"
          size="icon-sm"
          variant="ghost"
        >
          <IconifyIcon class="size-4" icon="lucide:x" />
          <span class="sr-only">{{ closeLabel }}</span>
        </Button>
      </SheetClose>
    </DialogContent>
  </DialogPortal>
</template>
