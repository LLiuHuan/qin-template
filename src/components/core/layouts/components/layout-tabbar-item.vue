<script setup lang="ts">
import { computed } from 'vue';

import type { FrameworkTab } from '@/store/modules/tabbar';
import { QinIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';

defineOptions({ name: 'LayoutTabbarItem' });

const props = defineProps<{
  active: boolean;
  middleClickToClose: boolean;
  showIcon: boolean;
  styleType: 'brisk' | 'card' | 'chrome' | 'plain';
  tab: FrameworkTab;
}>();

const emit = defineEmits<{
  close: [];
  navigate: [direction: 'first' | 'last' | 'next' | 'previous'];
  select: [];
}>();

const itemClass = computed(() => {
  const common =
    'group/tab relative flex h-8 max-w-52 min-w-24 shrink-0 cursor-pointer items-center gap-1.5 px-3 text-xs outline-none transition-[color,background-color,border-color,box-shadow,transform] duration-200 ease-out select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:scale-[0.99]';

  const styles = {
    brisk: props.active
      ? 'bg-primary/10 text-primary after:scale-x-100'
      : 'text-muted-foreground hover:bg-accent-hover/70 hover:text-foreground hover:after:scale-x-100',
    card: props.active
      ? 'border-border bg-background text-primary'
      : 'border-border bg-transparent text-muted-foreground hover:bg-accent-hover hover:text-foreground',
    chrome: props.active
      ? 'border-primary/10 bg-primary/10 text-primary shadow-[0_1px_0_0_hsl(var(--background))]'
      : 'border-transparent text-muted-foreground hover:bg-accent-hover/80 hover:text-foreground',
    plain: props.active
      ? 'bg-background text-primary'
      : 'text-muted-foreground hover:bg-accent-hover/70 hover:text-foreground',
  };

  const shape = {
    brisk:
      'border-border after:bg-primary after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:origin-left after:scale-x-0 after:transition-transform after:duration-300 after:ease-out [&:not(:first-child)]:border-l',
    card: 'ml-2 rounded-md border',
    chrome: 'mx-px rounded-t-lg border border-b-0',
    plain: 'border-r border-border/60',
  };

  return [common, styles[props.styleType], shape[props.styleType]];
});

function handleAuxClick(event: MouseEvent) {
  if (event.button === 1 && props.middleClickToClose) emit('close');
}

function handleKeydown(event: KeyboardEvent) {
  const direction = {
    ArrowLeft: 'previous',
    ArrowRight: 'next',
    End: 'last',
    Home: 'first',
  }[event.key] as 'first' | 'last' | 'next' | 'previous' | undefined;

  if (direction) {
    event.preventDefault();
    emit('navigate', direction);
    return;
  }

  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    emit('select');
  }
}
</script>

<template>
  <div
    :aria-label="tab.title"
    :aria-selected="active"
    :class="itemClass"
    role="tab"
    :tabindex="active ? 0 : -1"
    :title="tab.title"
    @auxclick="handleAuxClick"
    @click="emit('select')"
    @keydown="handleKeydown"
  >
    <QinIcon
      v-if="showIcon && tab.icon"
      class="size-3.5 shrink-0 transition-transform duration-150 group-hover/tab:scale-105"
      :icon="tab.icon"
    />
    <span class="min-w-0 flex-1 truncate">{{ tab.title }}</span>

    <QinIcon
      v-if="tab.fixed"
      class="text-muted-foreground/70 size-3 shrink-0"
      icon="lucide:pin"
    />
    <Button
      v-else
      :aria-label="$t('common.closeTab', { title: tab.title })"
      class="hover:bg-foreground/10 -mr-1 size-4 shrink-0 rounded-sm opacity-0 transition-[opacity,background-color,transform] duration-150 group-hover/tab:opacity-100 hover:scale-110 focus-visible:opacity-100"
      data-tab-close
      size="icon-xs"
      type="button"
      variant="ghost"
      @click.stop="emit('close')"
    >
      <QinIcon class="size-3" icon="lucide:x" />
    </Button>
  </div>
</template>
