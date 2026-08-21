<script setup lang="ts">
import { computed, provide, reactive, toRef } from 'vue';

import type {
  FrameworkMenu,
  FrameworkMenuMode,
} from '@/components/core/layouts/menu';
import QinHorizontalMenu from './horizontal-menu.vue';
import QinMenuItem from './menu-item.vue';
import { menuContextKey } from './context';
import { TooltipProvider } from '@/components/ui/tooltip';

defineOptions({ name: 'QinMenu' });

const props = withDefaults(
  defineProps<{
    active?: string;
    align?: 'center' | 'end' | 'start';
    accordion?: boolean;
    autoActivateChild?: boolean;
    collapsed?: boolean;
    collapsedShowTitle?: boolean;
    menus?: FrameworkMenu[];
    mode?: FrameworkMenuMode;
    styleType?: 'plain' | 'rounded';
  }>(),
  {
    active: '',
    align: 'start',
    accordion: true,
    autoActivateChild: false,
    collapsed: false,
    collapsedShowTitle: false,
    menus: () => [],
    mode: 'vertical',
    styleType: 'rounded',
  },
);

const visibleMenus = computed(() =>
  props.menus
    .filter((item) => !item.hide)
    .toSorted((current, next) => (current.order ?? 0) - (next.order ?? 0)),
);

const emit = defineEmits<{
  select: [path: string];
}>();

provide(menuContextKey, {
  accordion: toRef(props, 'accordion'),
  openedKeys: reactive(new Map<number, string>()),
});
</script>

<template>
  <TooltipProvider :delay-duration="200">
    <QinHorizontalMenu
      v-if="mode === 'horizontal'"
      :active="active"
      :align="align"
      :menus="visibleMenus"
      :style-type="styleType"
      @select="(path) => emit('select', path)"
    />

    <nav v-else :aria-label="$t('layout.mainMenu')" class="w-full min-w-0">
      <ul :class="styleType === 'plain' ? 'px-0' : 'px-2'" class="space-y-1">
        <QinMenuItem
          v-for="item in visibleMenus"
          :key="item.key ?? item.path"
          :active="active"
          :collapsed="collapsed"
          :collapsed-show-title="collapsedShowTitle"
          :auto-activate-child="autoActivateChild"
          :item="item"
          :style-type="styleType"
          @select="(path) => emit('select', path)"
        />
      </ul>
    </nav>
  </TooltipProvider>
</template>
