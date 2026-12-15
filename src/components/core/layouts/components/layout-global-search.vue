<script setup lang="ts">
import { computed } from 'vue';
import { useEventListener } from '@vueuse/core';

import type { FrameworkMenu } from '../menu';
import { QinIcon } from '@/components/core/base';
import { useLayoutScrollLock } from '@/composables/use-scroll-lock';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from '@/components/ui/command';

defineOptions({ name: 'LayoutGlobalSearch' });

interface SearchMenu extends FrameworkMenu {
  /** 父级菜单名称，用于展示完整上下文。 */
  parentNames: string[];
}

const props = withDefaults(
  defineProps<{
    menus?: FrameworkMenu[];
    open: boolean;
    shortcutEnabled?: boolean;
  }>(),
  { menus: () => [], shortcutEnabled: true },
);

const emit = defineEmits<{
  select: [path: string];
  'update:open': [open: boolean];
}>();

// 搜索弹层打开期间锁住布局滚动容器，与其它覆盖层的滚动行为保持一致
useLayoutScrollLock(() => props.open);

const flattenedMenus = computed(() => flattenMenus(props.menus));

function close() {
  emit('update:open', false);
}

function select(menu: SearchMenu) {
  emit('select', menu.path);
  close();
}

function handleKeyboard(event: KeyboardEvent) {
  if (
    props.shortcutEnabled &&
    (event.metaKey || event.ctrlKey) &&
    event.key.toLocaleLowerCase() === 'k'
  ) {
    event.preventDefault();
    emit('update:open', !props.open);
  }
}

useEventListener(globalThis, 'keydown', handleKeyboard);

function flattenMenus(
  menus: FrameworkMenu[],
  parentNames: string[] = [],
): SearchMenu[] {
  return menus.flatMap((menu) => {
    const current = { ...menu, parentNames };
    const children = menu.children?.length
      ? flattenMenus(menu.children, [...parentNames, menu.name])
      : [];
    return [current, ...children];
  });
}
</script>

<template>
  <CommandDialog
    content-class="!top-[8dvh] max-h-[calc(100dvh-4rem)] !translate-y-0 sm:!top-[50%] sm:max-h-none sm:!translate-y-[-50%]"
    :description="$t('search.description')"
    :open="props.open"
    :title="$t('search.title')"
    @update:open="emit('update:open', $event)"
  >
    <CommandInput :placeholder="$t('search.placeholder')" />
    <CommandList
      class="max-h-[min(360px,52dvh)] overscroll-contain sm:max-h-[min(420px,60vh)]"
    >
      <CommandEmpty>
        <div
          class="text-muted-foreground flex h-24 flex-col items-center justify-center gap-2 text-sm"
        >
          <QinIcon class="size-6 opacity-50" icon="lucide:search-x" />
          {{ $t('search.empty') }}
        </div>
      </CommandEmpty>
      <CommandGroup :heading="$t('search.group')">
        <CommandItem
          v-for="menu in flattenedMenus"
          :key="menu.key ?? menu.path"
          class="group gap-3 rounded-lg px-3 py-2.5"
          :value="`${menu.parentNames.join(' ')} ${menu.name}`"
          @select="select(menu)"
        >
          <span
            class="bg-muted text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-md"
          >
            <QinIcon
              class="size-4"
              :icon="
                typeof menu.icon === 'string'
                  ? menu.icon
                  : 'lucide:corner-down-right'
              "
            />
          </span>
          <span class="min-w-0 flex-1">
            <span class="block truncate text-sm font-medium">
              {{ menu.name }}
            </span>
            <span
              v-if="menu.parentNames.length"
              class="text-muted-foreground block truncate text-xs"
            >
              {{ menu.parentNames.join(' / ') }}
            </span>
          </span>
          <CommandShortcut>
            <QinIcon class="size-3.5" icon="lucide:corner-down-left" />
          </CommandShortcut>
        </CommandItem>
      </CommandGroup>
    </CommandList>
    <div
      class="border-border text-muted-foreground flex items-center gap-4 border-t px-4 py-2 text-[11px]"
    >
      <span>{{ $t('search.select') }}</span>
      <span>{{ $t('search.open') }}</span>
      <span>{{ $t('search.close') }}</span>
    </div>
  </CommandDialog>
</template>
