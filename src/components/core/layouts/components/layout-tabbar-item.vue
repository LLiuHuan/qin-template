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
    'group/tab relative flex h-8 max-w-52 min-w-24 shrink-0 cursor-pointer items-center gap-1.5 px-3 text-xs outline-none transition-[color,background-color,border-color,transform] duration-200 ease-out select-none active:scale-[0.99]';

  const styles = {
    brisk: props.active
      ? 'bg-primary/10 text-primary after:scale-x-100'
      : 'text-tabbar-muted-foreground hover:bg-tabbar-accent/70 hover:text-primary hover:after:scale-x-100',
    card: props.active
      ? 'border-tabbar-border bg-background text-primary'
      : 'border-tabbar-border bg-background text-tabbar-muted-foreground hover:bg-tabbar-accent hover:text-primary',
    chrome: props.active
      ? 'border-primary/15 bg-primary/10 text-primary shadow-[0_1px_0_0_var(--tabbar)]'
      : 'text-tabbar-muted-foreground hover:bg-tabbar-accent/80 border-transparent hover:text-primary',
    plain: props.active
      ? 'bg-primary/8 text-primary'
      : 'text-tabbar-muted-foreground hover:bg-tabbar-accent/70 hover:text-primary',
  };

  const shape = {
    brisk:
      'border-tabbar-border after:bg-primary after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:origin-left after:scale-x-0 after:transition-transform after:duration-300 after:ease-out [&:not(:first-child)]:border-l',
    card: 'ml-2 rounded-md border',
    chrome: 'mx-px rounded-t-lg border border-b-0',
    plain: 'border-tabbar-border/60 border-r',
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
      class="text-tabbar-muted-foreground/70 size-3 shrink-0"
      icon="lucide:pin"
    />
    <Button
      v-else
      :aria-label="$t('common.closeTab', { title: tab.title })"
      class="hover:bg-tabbar-foreground/10 -mr-1 size-4 shrink-0 rounded-sm opacity-70 transition-[opacity,background-color,transform] duration-150 group-hover/tab:opacity-100 hover:scale-110"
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
