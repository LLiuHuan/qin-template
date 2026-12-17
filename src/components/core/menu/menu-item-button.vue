<script setup lang="ts">
import { computed } from 'vue';

import type { FrameworkMenu } from '@/components/core/layouts/menu';
import {
  QinIcon,
  QinMorphIcon,
  chevronDownIcon,
  chevronRightIcon,
} from '@/components/core/base';

defineOptions({ name: 'QinMenuItemButton' });

const props = defineProps<{
  active: boolean;
  collapsed?: boolean;
  collapsedShowTitle?: boolean;
  containsActive: boolean;
  hasChildren: boolean;
  item: FrameworkMenu;
  level: number;
  opened: boolean;
  styleType?: 'plain' | 'rounded';
}>();

const emit = defineEmits<{ click: [] }>();

/**
 * 折叠菜单没有图标时使用名称首字符占位。
 * Array.from 能正确处理中文和超出 BMP 的 Unicode 字符，英文统一转为大写。
 */
const fallbackText = computed(() => {
  const firstCharacter = Array.from(props.item.name.trim())[0] ?? '?';
  return firstCharacter.toLocaleUpperCase();
});
</script>

<template>
  <button
    :aria-label="collapsed ? item.name : undefined"
    :aria-expanded="hasChildren ? opened : undefined"
    :class="[
      active
        ? styleType === 'plain'
          ? 'bg-primary/10 text-primary-text before:bg-primary'
          : 'bg-primary/10 text-primary-text'
        : containsActive
          ? styleType === 'plain'
            ? 'text-primary-text bg-transparent'
            : 'bg-sidebar-primary/5 text-sidebar-foreground'
          : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-primary-text',
      styleType === 'plain'
        ? 'rounded-none before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:rounded-r-full'
        : 'rounded-md',
      // 列间距按状态各自声明：Tailwind 里同属性的多个工具类最终由 CSS 顺序决定，
      // 基础 class 里再写一份 gap 会压掉这里的取值（曾导致折叠+标题态实际是 gap-3）。
      // 宽度也按状态各自声明：纯图标收起态是固定正方形，其余状态撑满侧栏宽度。
      // 基础 class 里再写一份 w-full 会压掉 size-10 的宽度（曾导致收起后条目被拉成 47×40）。
      collapsed
        ? collapsedShowTitle
          ? 'min-h-12 w-full flex-col justify-center gap-1 px-0.5 py-2'
          : // 纯图标收起态固定正方形：条目尺寸不随侧栏宽度变化，
            // 悬停展开/收起时列表不会因为按 224px 宽度重排而抖动。
            'mx-auto size-10 justify-center px-0'
        : 'h-10 w-full justify-start gap-3 px-3',
    ]"
    :style="{
      paddingLeft: collapsed ? undefined : `${12 + level * 14}px`,
    }"
    class="group relative flex cursor-pointer items-center text-sm font-medium transition-[color,background-color,box-shadow,transform] duration-200 ease-out active:scale-[0.99]"
    type="button"
    @click="emit('click')"
  >
    <QinIcon
      v-if="item.icon"
      :class="collapsed && !collapsedShowTitle ? 'size-5' : 'size-4'"
      :icon="item.icon"
      class="shrink-0"
    />
    <span
      v-else-if="collapsed"
      aria-hidden="true"
      :class="collapsedShowTitle ? 'size-4 text-[10px]' : 'size-5 text-xs'"
      class="bg-sidebar-accent text-sidebar-foreground/70 group-hover:bg-sidebar-accent group-hover:text-primary-text flex shrink-0 items-center justify-center rounded-md font-semibold transition-[color,background-color,transform] duration-200 group-hover:scale-105"
    >
      {{ fallbackText }}
    </span>
    <span
      v-if="!collapsed || collapsedShowTitle"
      :class="
        collapsed
          ? 'w-full text-center text-[10px] leading-3'
          : 'min-w-0 flex-1 text-left'
      "
      class="truncate"
    >
      {{ item.name }}
    </span>
    <span
      v-if="item.badge !== undefined && item.badge !== '' && !collapsed"
      class="bg-primary/10 text-primary-text ml-auto max-w-16 shrink-0 truncate rounded-full px-1.5 py-0.5 text-[10px] leading-none font-semibold"
    >
      {{ item.badge }}
    </span>
    <span
      v-else-if="item.badge !== undefined && item.badge !== ''"
      class="bg-primary absolute top-1 right-1 size-1.5 rounded-full"
    />
    <QinMorphIcon
      v-if="hasChildren && !collapsed"
      class="size-3.5 shrink-0"
      :icon="opened ? chevronDownIcon : chevronRightIcon"
    />
  </button>
</template>
