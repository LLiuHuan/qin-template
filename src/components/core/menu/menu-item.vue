<script setup lang="ts">
import { computed, inject, ref, watch } from 'vue';

import type { FrameworkMenu } from '@/components/core/layouts/menu';
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from '@/components/ui/hover-card';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import CollapseTransition from './collapse-transition.vue';
import { menuContextKey } from './context';
import MenuItemButton from './menu-item-button.vue';

defineOptions({ name: 'QinMenuItem' });

const props = defineProps<{
  active?: string;
  autoActivateChild?: boolean;
  collapsed?: boolean;
  collapsedShowTitle?: boolean;
  item: FrameworkMenu;
  level?: number;
  styleType?: 'plain' | 'rounded';
}>();

const emit = defineEmits<{
  select: [path: string];
}>();

const context = inject(menuContextKey, undefined);
const localOpened = ref(false);
const currentLevel = computed(() => props.level ?? 0);
const menuKey = computed(() => props.item.key ?? props.item.path);
/** 子菜单与根菜单使用相同的隐藏及排序规则。 */
const visibleChildren = computed(() =>
  (props.item.children ?? [])
    .filter((child) => !child.hide)
    .toSorted((current, next) => (current.order ?? 0) - (next.order ?? 0)),
);
const opened = computed({
  get() {
    if (!context?.accordion.value) return localOpened.value;
    return context.openedKeys.get(currentLevel.value) === menuKey.value;
  },
  set(value: boolean) {
    localOpened.value = value;
    if (!context?.accordion.value) return;
    if (value) {
      context.openedKeys.set(currentLevel.value, menuKey.value);
    } else if (context.openedKeys.get(currentLevel.value) === menuKey.value) {
      context.openedKeys.delete(currentLevel.value);
    }
  },
});
const hasChildren = computed(() => visibleChildren.value.length > 0);
const isActive = computed(() => props.active === props.item.path);
const containsActive = computed(() => {
  const findActive = (items: FrameworkMenu[]): boolean =>
    items.some(
      (item) =>
        item.path === props.active ||
        (item.children ? findActive(item.children) : false),
    );

  return props.item.children ? findActive(props.item.children) : false;
});

watch(
  containsActive,
  (active) => {
    if (active) opened.value = true;
  },
  { immediate: true },
);

function handleClick() {
  if (hasChildren.value) {
    opened.value = !opened.value;
    if (props.autoActivateChild) {
      const firstChild = findFirstLeaf(props.item);
      if (firstChild) emit('select', firstChild.path);
    }
    return;
  }
  emit('select', props.item.path);
}

function findFirstLeaf(item: FrameworkMenu): FrameworkMenu | undefined {
  const children = (item.children ?? [])
    .filter((child) => !child.hide)
    .toSorted((current, next) => (current.order ?? 0) - (next.order ?? 0));

  for (const child of children) {
    const hasVisibleChildren = child.children?.some(
      (grandchild) => !grandchild.hide,
    );
    const leaf = hasVisibleChildren ? findFirstLeaf(child) : child;
    if (leaf) return leaf;
  }

  return undefined;
}
</script>

<template>
  <li class="relative">
    <!-- 折叠目录弹出可交互子菜单，折叠叶子菜单只显示名称提示。 -->
    <HoverCard
      v-if="collapsed && hasChildren"
      :close-delay="120"
      :open-delay="100"
    >
      <HoverCardTrigger as-child>
        <MenuItemButton
          :active="isActive"
          :collapsed="collapsed"
          :collapsed-show-title="collapsedShowTitle"
          :contains-active="containsActive"
          :has-children="hasChildren"
          :item="item"
          :level="currentLevel"
          :opened="opened"
          :style-type="styleType"
          @click="handleClick"
        />
      </HoverCardTrigger>
      <HoverCardContent align="start" class="w-56 p-2" side="right">
        <div class="text-sidebar-foreground/70 px-2 py-1.5 text-xs font-medium">
          {{ item.name }}
        </div>
        <ul class="space-y-1">
          <QinMenuItem
            v-for="child in visibleChildren"
            :key="child.key ?? child.path"
            :active="active"
            :auto-activate-child="autoActivateChild"
            :collapsed="false"
            :collapsed-show-title="false"
            :item="child"
            :level="0"
            :style-type="styleType"
            @select="(path) => emit('select', path)"
          />
        </ul>
      </HoverCardContent>
    </HoverCard>

    <!-- Tooltip 仅在折叠态挂载，避免展开时积累的悬停状态在收回后重新出现。 -->
    <Tooltip v-else-if="collapsed">
      <TooltipTrigger as-child>
        <MenuItemButton
          :active="isActive"
          :collapsed="collapsed"
          :collapsed-show-title="collapsedShowTitle"
          :contains-active="containsActive"
          :has-children="hasChildren"
          :item="item"
          :level="currentLevel"
          :opened="opened"
          :style-type="styleType"
          @click="handleClick"
        />
      </TooltipTrigger>
      <TooltipContent side="right">
        {{ item.name }}
      </TooltipContent>
    </Tooltip>

    <MenuItemButton
      v-else
      :active="isActive"
      :collapsed="false"
      :collapsed-show-title="collapsedShowTitle"
      :contains-active="containsActive"
      :has-children="hasChildren"
      :item="item"
      :level="currentLevel"
      :opened="opened"
      :style-type="styleType"
      @click="handleClick"
    />

    <!-- 与 Vben 一致使用真实高度折叠，避免绝对定位退场产生菜单叠层残影。 -->
    <CollapseTransition>
      <ul
        v-if="hasChildren && !collapsed"
        v-show="opened"
        class="mt-1 space-y-1"
      >
        <QinMenuItem
          v-for="child in visibleChildren"
          :key="child.key ?? child.path"
          :active="active"
          :auto-activate-child="autoActivateChild"
          :collapsed="collapsed"
          :collapsed-show-title="collapsedShowTitle"
          :item="child"
          :level="(level ?? 0) + 1"
          :style-type="styleType"
          @select="(path) => emit('select', path)"
        />
      </ul>
    </CollapseTransition>
  </li>
</template>
