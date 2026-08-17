<script setup lang="ts">
import { computed } from 'vue';

import type { FrameworkMenu } from '@/components/core/layouts/menu';
import { QinIcon } from '@/components/core/base';
import {
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuTrigger,
} from '@/components/ui/navigation-menu';
import QinMenuItem from './menu-item.vue';

defineOptions({ name: 'QinHorizontalMenuItem' });

const props = defineProps<{
  active?: string;
  item: FrameworkMenu;
  styleType?: 'plain' | 'rounded';
}>();

const emit = defineEmits<{
  select: [path: string];
}>();

const hasChildren = computed(() => Boolean(props.item.children?.length));
const containsActive = computed(() => {
  const findActive = (items: FrameworkMenu[]): boolean =>
    items.some(
      (item) =>
        item.path === props.active ||
        (item.children ? findActive(item.children) : false),
    );

  return props.item.children ? findActive(props.item.children) : false;
});
const isActive = computed(
  () => props.active === props.item.path || containsActive.value,
);
</script>

<template>
  <NavigationMenuItem
    class="shrink-0"
    :data-horizontal-menu-item="$attrs['data-horizontal-menu-item']"
    :value="item.key ?? item.path"
  >
    <template v-if="hasChildren">
      <NavigationMenuTrigger
        :class="
          isActive
            ? 'qin-horizontal-menu-active bg-accent text-accent-foreground'
            : 'text-muted-foreground bg-transparent'
        "
        class="qin-horizontal-menu-item gap-2 px-3"
      >
        <QinIcon
          v-if="item.icon"
          :class="{ 'text-accent-foreground': isActive }"
          :icon="item.icon"
          class="size-4"
        />
        <span v-else aria-hidden="true" class="size-4 shrink-0" />
        <span>{{ item.name }}</span>
        <span
          v-if="item.badge !== undefined && item.badge !== ''"
          class="bg-primary/10 text-primary max-w-14 truncate rounded-full px-1.5 py-0.5 text-[10px] leading-none font-semibold"
        >
          {{ item.badge }}
        </span>
      </NavigationMenuTrigger>

      <NavigationMenuContent class="w-60 md:w-60">
        <ul class="space-y-1">
          <QinMenuItem
            v-for="child in item.children"
            :key="child.key ?? child.path"
            :active="active"
            :collapsed="false"
            :collapsed-show-title="false"
            :item="child"
            :level="0"
            :style-type="styleType"
            @select="(path) => emit('select', path)"
          />
        </ul>
      </NavigationMenuContent>
    </template>

    <NavigationMenuLink v-else as-child class="p-0">
      <button
        :aria-current="isActive ? 'page' : undefined"
        :class="
          isActive
            ? 'qin-horizontal-menu-active bg-accent text-accent-foreground'
            : 'text-muted-foreground hover:bg-accent-hover hover:text-foreground'
        "
        class="qin-horizontal-menu-item h-9 gap-2 rounded-md px-3 py-0 text-sm font-medium whitespace-nowrap transition-[color,background-color,transform] duration-200 ease-out active:scale-[0.98]"
        style="display: flex; flex-direction: row; align-items: center"
        type="button"
        @click="emit('select', item.path)"
      >
        <QinIcon
          v-if="item.icon"
          :class="{ 'text-accent-foreground': isActive }"
          :icon="item.icon"
          class="size-4"
        />
        <span v-else aria-hidden="true" class="size-4 shrink-0" />
        <span>{{ item.name }}</span>
        <span
          v-if="item.badge !== undefined && item.badge !== ''"
          class="bg-primary/10 text-primary max-w-14 truncate rounded-full px-1.5 py-0.5 text-[10px] leading-none font-semibold"
        >
          {{ item.badge }}
        </span>
        <!-- 与有下级菜单的箭头区域等宽，避免不同类型菜单文字错位。 -->
        <span aria-hidden="true" class="ml-1 size-3 shrink-0" />
      </button>
    </NavigationMenuLink>
  </NavigationMenuItem>
</template>
