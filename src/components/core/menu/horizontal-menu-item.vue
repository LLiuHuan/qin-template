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

/** 水平菜单下拉项同样遵循递归菜单的隐藏与排序规则。 */
const visibleChildren = computed(() =>
  (props.item.children ?? [])
    .filter((child) => !child.hide)
    .toSorted((current, next) => (current.order ?? 0) - (next.order ?? 0)),
);
const hasChildren = computed(() => visibleChildren.value.length > 0);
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
            ? 'qin-horizontal-menu-active bg-primary/10 text-(--primary-text-header)'
            : 'text-header-muted-foreground hover:bg-header-accent focus:bg-header-accent data-[state=open]:bg-header-accent bg-transparent hover:text-(--primary-text-header) focus:text-(--primary-text-header) data-[state=open]:text-(--primary-text-header)'
        "
        class="qin-horizontal-menu-item gap-2 px-3"
      >
        <QinIcon v-if="item.icon" :icon="item.icon" class="size-4" />
        <span v-else aria-hidden="true" class="size-4 shrink-0" />
        <span>{{ item.name }}</span>
        <span
          v-if="item.badge !== undefined && item.badge !== ''"
          class="bg-primary/10 max-w-14 truncate rounded-full px-1.5 py-0.5 text-[10px] leading-none font-semibold text-(--primary-text-header)"
        >
          {{ item.badge }}
        </span>
      </NavigationMenuTrigger>

      <!-- 二级菜单项较多时在面板内滚动，避免超出视口后被 viewport 裁掉。 -->
      <NavigationMenuContent
        class="max-h-[calc(100dvh-6rem)] w-60 scrollbar-thin overflow-y-auto overscroll-contain md:w-60"
      >
        <ul class="space-y-1">
          <QinMenuItem
            v-for="child in visibleChildren"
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
            ? 'qin-horizontal-menu-active bg-primary/10 text-(--primary-text-header)'
            : 'text-header-muted-foreground hover:bg-header-accent hover:text-(--primary-text-header)'
        "
        class="qin-horizontal-menu-item h-9 cursor-pointer gap-2 rounded-md px-3 py-0 text-sm font-medium whitespace-nowrap transition-[color,background-color,transform] duration-200 ease-out active:scale-[0.98]"
        style="display: flex; flex-direction: row; align-items: center"
        type="button"
        @click="emit('select', item.path)"
      >
        <QinIcon v-if="item.icon" :icon="item.icon" class="size-4" />
        <span v-else aria-hidden="true" class="size-4 shrink-0" />
        <span>{{ item.name }}</span>
        <span
          v-if="item.badge !== undefined && item.badge !== ''"
          class="bg-primary/10 max-w-14 truncate rounded-full px-1.5 py-0.5 text-[10px] leading-none font-semibold text-(--primary-text-header)"
        >
          {{ item.badge }}
        </span>
        <!-- 与有下级菜单的箭头区域等宽，避免不同类型菜单文字错位。 -->
        <span aria-hidden="true" class="ml-1 size-3 shrink-0" />
      </button>
    </NavigationMenuLink>
  </NavigationMenuItem>
</template>
