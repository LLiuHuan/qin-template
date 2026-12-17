<script setup lang="ts">
import { computed } from 'vue';

import type { FrameworkNotification } from './layout-notification';
import { QinIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import LayoutHeaderActionButton from './layout-header-action-button.vue';

defineOptions({ name: 'LayoutNotification' });

const props = withDefaults(
  defineProps<{
    notifications?: FrameworkNotification[];
  }>(),
  { notifications: () => [] },
);

const emit = defineEmits<{
  markAllRead: [];
  select: [notification: FrameworkNotification];
}>();

const unreadCount = computed(
  () => props.notifications.filter((item) => !item.read).length,
);
</script>

<template>
  <Popover>
    <PopoverTrigger as-child>
      <span class="relative inline-flex">
        <LayoutHeaderActionButton
          icon="lucide:bell"
          :label="$t('notification.title')"
        />
        <span
          v-if="unreadCount"
          class="border-background bg-destructive pointer-events-none absolute top-1.5 right-1.5 size-2 rounded-full border"
        />
      </span>
    </PopoverTrigger>
    <PopoverContent align="end" class="w-80 overflow-hidden p-0">
      <div
        class="border-border flex h-11 items-center justify-between border-b px-4"
      >
        <div class="flex items-center gap-2 text-sm font-medium">
          {{ $t('notification.title') }}
          <span
            v-if="unreadCount"
            class="bg-primary/10 text-primary-text rounded-full px-1.5 py-0.5 text-[10px]"
          >
            {{ unreadCount }}
          </span>
        </div>
        <Button
          v-if="unreadCount"
          class="text-muted-foreground hover:text-primary-text h-7 px-2 text-xs"
          size="sm"
          type="button"
          variant="ghost"
          @click="emit('markAllRead')"
        >
          {{ $t('notification.markAllRead') }}
        </Button>
      </div>

      <div
        v-if="!props.notifications.length"
        class="text-muted-foreground flex h-40 flex-col items-center justify-center gap-2 text-xs"
      >
        <span
          class="bg-muted flex size-10 items-center justify-center rounded-full"
        >
          <QinIcon class="size-5 opacity-60" icon="lucide:bell-off" />
        </span>
        {{ $t('notification.empty') }}
      </div>

      <div v-else class="max-h-80 overflow-y-auto p-1.5">
        <Button
          v-for="notification in notifications"
          :key="notification.id"
          class="hover:bg-accent-hover group h-auto w-full items-start justify-start gap-3 rounded-lg px-2.5 py-2.5 text-left font-normal whitespace-normal transition-[color,background-color,transform] duration-200 ease-out active:scale-[0.99]"
          type="button"
          variant="ghost"
          @click="emit('select', notification)"
        >
          <span
            class="bg-primary/10 text-primary-text mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg"
          >
            <QinIcon
              class="size-4"
              :icon="notification.icon ?? 'lucide:bell'"
            />
          </span>
          <span class="min-w-0 flex-1">
            <span class="flex items-center gap-2">
              <span class="min-w-0 flex-1 truncate text-sm font-medium">
                {{ notification.title }}
              </span>
              <span
                v-if="!notification.read"
                class="bg-primary size-1.5 shrink-0 rounded-full"
              />
            </span>
            <span
              v-if="notification.description"
              class="text-muted-foreground mt-0.5 line-clamp-2 block text-xs leading-5"
            >
              {{ notification.description }}
            </span>
            <span
              v-if="notification.time"
              class="text-muted-foreground/70 mt-1 block text-[10px]"
            >
              {{ notification.time }}
            </span>
          </span>
        </Button>
      </div>
    </PopoverContent>
  </Popover>
</template>
