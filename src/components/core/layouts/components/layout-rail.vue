<script lang="ts" setup>
import { computed } from 'vue';

import type { FrameworkMenu } from '../menu';
import type { NavigationStyleType, ThemeModeType } from '@/utils/preference';
import { QinIcon } from '@/components/core/base';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface Props {
  /** 顶级菜单列表。 */
  menus?: FrameworkMenu[];
  /** 当前激活的顶级菜单。 */
  active?: string;
  /** 窄栏宽度。 */
  width?: number;
  /** 窄栏高度。 */
  height?: string;
  /** 窄栏主题。 */
  theme?: ThemeModeType;
  /** Logo 区域高度，与左侧布局的 Header 保持同一水平线。 */
  logoHeight?: number;
  /** 是否显示 Logo 区域；顶部混合双列布局由通栏 Header 承担品牌展示。 */
  showLogo?: boolean;
  /** 应用名称，用于 Logo 的无障碍说明。 */
  title?: string;
  /** 亮色与暗色 Logo。 */
  logoSrc?: string;
  logoSrcDark?: string;
  /** 是否折叠为纯图标窄栏。 */
  collapsed?: boolean;
  /** 折叠宽度。 */
  collapseWidth?: number;
  /** 是否显示底部折叠按钮。 */
  showCollapseButton?: boolean;
  /** 一级菜单项的视觉风格。 */
  styleType?: NavigationStyleType;
}

const props = withDefaults(defineProps<Props>(), {
  menus: () => [],
  active: '',
  width: 84,
  height: '100dvh',
  theme: 'dark',
  logoHeight: 50,
  showLogo: true,
  title: 'Qin Admin',
  logoSrc: undefined,
  logoSrcDark: undefined,
  collapsed: false,
  collapseWidth: 60,
  showCollapseButton: true,
  styleType: 'rounded',
});

const emit = defineEmits<{
  leave: [];
  menuEnter: [menu: FrameworkMenu];
  menuLeave: [];
  select: [menu: FrameworkMenu];
  'update:collapsed': [collapsed: boolean];
}>();

const resolvedWidth = computed(() =>
  props.collapsed ? props.collapseWidth : props.width,
);
const showLabel = computed(() => !props.collapsed);
const resolvedLogoSrc = computed(() =>
  props.theme === 'dark' && props.logoSrcDark
    ? props.logoSrcDark
    : props.logoSrc,
);
</script>

<template>
  <!-- 双列菜单窄栏：Logo、菜单、底部区域分别固定，只有中间菜单独立滚动。 -->
  <aside
    :class="theme"
    :style="{ height, width: `${resolvedWidth}px` }"
    class="qin-layout-sidebar border-sidebar-border bg-sidebar text-sidebar-foreground relative hidden shrink-0 flex-col overflow-hidden border-r transition-[width] duration-200 ease-out md:flex"
    @mouseleave="emit('leave')"
  >
    <div
      v-if="showLogo"
      :style="{ height: `${logoHeight}px` }"
      class="qin-layout-sidebar-logo flex shrink-0 items-center justify-center"
    >
      <slot name="logo">
        <Avatar
          v-if="resolvedLogoSrc"
          :alt="title"
          :src="resolvedLogoSrc"
          :size="30"
          fit="contain"
          class="rounded-none bg-transparent"
        />
        <span
          v-else
          class="bg-sidebar-primary text-sidebar-primary-foreground flex size-8 items-center justify-center rounded-lg shadow-sm"
          :aria-label="title"
        >
          <QinIcon class="size-4.5" icon="lucide:blocks" />
        </span>
      </slot>
    </div>

    <TooltipProvider :delay-duration="160">
      <nav
        :aria-label="$t('layout.primaryMenu')"
        :class="[
          { 'pb-12': showCollapseButton },
          styleType === 'plain' ? 'px-0' : 'px-2',
        ]"
        class="min-h-0 flex-1 [scrollbar-width:thin] overflow-y-auto overscroll-contain py-2"
      >
        <ul class="space-y-1">
          <li v-for="menu in menus" :key="menu.key ?? menu.path">
            <Tooltip>
              <TooltipTrigger as-child>
                <button
                  :aria-current="menu.path === active ? 'page' : undefined"
                  :aria-label="menu.name"
                  :class="[
                    menu.path === active
                      ? 'bg-sidebar-primary/10 text-sidebar-primary'
                      : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                    showLabel ? 'h-14 gap-1' : 'h-11',
                    styleType === 'plain' ? 'rounded-none' : 'rounded-lg',
                  ]"
                  class="group relative flex w-full cursor-pointer flex-col items-center justify-center px-1 transition-[color,background-color,transform,box-shadow] duration-150 ease-out active:scale-95"
                  type="button"
                  @click="emit('select', menu)"
                  @mouseenter="emit('menuEnter', menu)"
                  @mouseleave="emit('menuLeave')"
                >
                  <QinIcon
                    v-if="menu.icon"
                    :icon="menu.icon"
                    class="size-5 shrink-0 transition-transform duration-150 group-hover:scale-105"
                  />
                  <span
                    v-else
                    class="flex size-5 items-center justify-center text-xs font-semibold"
                  >
                    {{ menu.name.slice(0, 1) }}
                  </span>
                  <span
                    v-if="showLabel"
                    class="w-full truncate text-center text-[11px] leading-4"
                  >
                    {{ menu.name }}
                  </span>
                  <span
                    v-if="menu.badge !== undefined && menu.badge !== ''"
                    class="bg-destructive ring-sidebar absolute top-1.5 right-1.5 size-1.5 rounded-full ring-2"
                  />
                </button>
              </TooltipTrigger>
              <TooltipContent v-if="!showLabel" side="right">
                {{ menu.name }}
              </TooltipContent>
            </Tooltip>
          </li>
        </ul>
      </nav>
    </TooltipProvider>

    <Button
      v-if="showCollapseButton"
      :aria-label="
        collapsed
          ? $t('layout.expandPrimaryMenu')
          : $t('layout.collapsePrimaryMenu')
      "
      class="bg-sidebar-accent/70 text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground absolute bottom-2 left-1/2 size-6 -translate-x-1/2 rounded-sm"
      size="icon"
      :title="
        collapsed
          ? $t('layout.expandPrimaryMenu')
          : $t('layout.collapsePrimaryMenu')
      "
      variant="ghost"
      @click="emit('update:collapsed', !collapsed)"
    >
      <QinIcon
        class="size-4"
        :icon="collapsed ? 'lucide:chevrons-right' : 'lucide:chevrons-left'"
      />
    </Button>
  </aside>
</template>
