<script setup lang="ts">
import { QinIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

defineOptions({ name: 'LayoutHeaderActionButton' });

defineProps<{
  /** 按钮无障碍名称，同时作为悬浮提示。 */
  label: string;
  /** Iconify 图标名称；使用 icon 插槽时可省略。 */
  icon?: string;
  /** 是否显示右上角状态圆点。 */
  dot?: boolean;
  /** 当前是否处于激活状态。 */
  active?: boolean;
}>();

const emit = defineEmits<{ click: [event: MouseEvent] }>();
</script>

<template>
  <TooltipProvider :delay-duration="300">
    <Tooltip>
      <TooltipTrigger as-child>
        <Button
          :aria-label="label"
          :aria-pressed="active || undefined"
          class="text-header-muted-foreground hover:bg-header-accent hover:text-header-foreground dark:hover:bg-header-accent relative rounded-lg max-sm:size-8"
          size="icon"
          variant="ghost"
          @click="emit('click', $event)"
        >
          <slot name="icon">
            <QinIcon v-if="icon" class="size-4.5" :icon="icon" />
          </slot>
          <span
            v-if="dot"
            class="bg-destructive ring-header absolute top-1.5 right-1.5 size-1.5 rounded-full ring-2"
          />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{{ label }}</TooltipContent>
    </Tooltip>
  </TooltipProvider>
</template>
