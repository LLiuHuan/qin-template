<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useResizeObserver } from '@vueuse/core';

import type { FrameworkMenu } from '@/components/core/layouts/menu';
import { QinIcon } from '@/components/core/base';
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuList,
  NavigationMenuTrigger,
} from '@/components/ui/navigation-menu';
import QinHorizontalMenuItem from './horizontal-menu-item.vue';
import QinMenuItem from './menu-item.vue';

defineOptions({ name: 'QinHorizontalMenu' });

const props = withDefaults(
  defineProps<{
    active?: string;
    align?: 'center' | 'end' | 'start';
    menus?: FrameworkMenu[];
    styleType?: 'plain' | 'rounded';
  }>(),
  {
    active: '',
    align: 'start',
    menus: () => [],
    styleType: 'rounded',
  },
);

const emit = defineEmits<{
  select: [path: string];
}>();

const modelValue = ref('');
const containerRef = ref<HTMLElement>();
const visibleCount = ref(props.menus.length);
const measured = ref(false);
const itemWidths = new Map<string, number>();

const visibleMenus = computed(() => props.menus.slice(0, visibleCount.value));
const overflowMenus = computed(() => props.menus.slice(visibleCount.value));
const overflowActive = computed(() =>
  overflowMenus.value.some((item) => containsPath(item, props.active)),
);

function handleSelect(path: string) {
  modelValue.value = '';
  emit('select', path);
}

function getMenuKey(menu: FrameworkMenu) {
  return String(menu.key ?? menu.path);
}

function containsPath(menu: FrameworkMenu, path?: string): boolean {
  return (
    menu.path === path ||
    Boolean(menu.children?.some((child) => containsPath(child, path)))
  );
}

/**
 * 根据顶栏实际可用宽度计算可直接显示的菜单数量。
 * 被收起菜单的宽度会缓存下来，后续窗口缩放时无需重新插入 DOM 测量。
 */
function updateVisibleMenus() {
  const container = containerRef.value;
  if (!container) return;

  const availableWidth = container.clientWidth;
  const widths = props.menus.map(
    (menu) => itemWidths.get(getMenuKey(menu)) ?? 0,
  );
  if (!availableWidth || widths.some((width) => width <= 0)) return;

  const gap = 4;
  const moreTriggerWidth = 40;
  const fullWidth =
    widths.reduce((total, width) => total + width, 0) +
    Math.max(0, widths.length - 1) * gap;

  if (fullWidth <= availableWidth) {
    visibleCount.value = props.menus.length;
    measured.value = true;
    return;
  }

  let usedWidth = 0;
  let count = 0;
  for (const width of widths) {
    const itemWidth = width + (count > 0 ? gap : 0);
    const moreWidth = moreTriggerWidth + (count > 0 ? gap : 0);
    if (usedWidth + itemWidth + moreWidth > availableWidth) break;
    usedWidth += itemWidth;
    count += 1;
  }

  visibleCount.value = count;
  measured.value = true;
}

/** 首次完整渲染菜单后记录每一项的自然宽度。 */
async function measureMenuItems() {
  await nextTick();
  const container = containerRef.value;
  if (!container) return;

  const elements = container.querySelectorAll<HTMLElement>(
    '[data-horizontal-menu-item]',
  );
  for (const element of elements) {
    const key = element.dataset.horizontalMenuItem;
    if (key) itemWidths.set(key, element.getBoundingClientRect().width);
  }
  updateVisibleMenus();
}

watch(
  () =>
    props.menus
      .map((menu) => `${getMenuKey(menu)}:${menu.name}:${menu.badge ?? ''}`)
      .join('|'),
  () => {
    itemWidths.clear();
    visibleCount.value = props.menus.length;
    measured.value = false;
    void measureMenuItems();
  },
);

onMounted(() => {
  void measureMenuItems();
});

useResizeObserver(containerRef, updateVisibleMenus);
</script>

<template>
  <div ref="containerRef" class="w-full min-w-0">
    <NavigationMenu
      v-model="modelValue"
      :class="{ invisible: !measured }"
      class="w-full max-w-none"
      :delay-duration="80"
      :skip-delay-duration="150"
      :viewport="true"
    >
      <NavigationMenuList
        :class="[
          'w-full px-1',
          align === 'center'
            ? 'justify-center'
            : align === 'end'
              ? 'justify-end'
              : 'justify-start',
        ]"
      >
        <QinHorizontalMenuItem
          v-for="item in visibleMenus"
          :key="item.key ?? item.path"
          :active="active"
          :data-horizontal-menu-item="getMenuKey(item)"
          :item="item"
          :style-type="styleType"
          @select="handleSelect"
        />

        <!-- 与 Vben 一致：空间不足时将末尾菜单收纳到更多菜单中。 -->
        <NavigationMenuItem
          v-if="overflowMenus.length"
          class="shrink-0"
          value="__more__"
        >
          <NavigationMenuTrigger
            :aria-label="$t('layout.moreMenu')"
            :class="
              overflowActive
                ? 'qin-horizontal-menu-active bg-accent text-accent-foreground'
                : 'text-muted-foreground bg-transparent'
            "
            class="qin-horizontal-menu-item size-9 px-0 [&>svg:last-child]:hidden"
          >
            <QinIcon
              :class="{ 'text-accent-foreground': overflowActive }"
              icon="lucide:ellipsis"
              class="size-4"
            />
          </NavigationMenuTrigger>
          <NavigationMenuContent class="w-60 md:w-60">
            <ul class="space-y-1">
              <QinMenuItem
                v-for="item in overflowMenus"
                :key="item.key ?? item.path"
                :active="active"
                :collapsed="false"
                :collapsed-show-title="false"
                :item="item"
                :level="0"
                :style-type="styleType"
                @select="handleSelect"
              />
            </ul>
          </NavigationMenuContent>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  </div>
</template>
