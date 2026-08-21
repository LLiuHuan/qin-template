<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import { useResizeObserver } from '@vueuse/core';

import type { FrameworkMenu } from '@/components/core/layouts/menu';
import { QinIcon } from '@/components/core/base';
import {
  NavigationMenu,
  NavigationMenuList,
} from '@/components/ui/navigation-menu';
import QinHorizontalMenuItem from './horizontal-menu-item.vue';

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
const scrollRef = ref<HTMLElement>();
const showLeftArrow = ref(false);
const showRightArrow = ref(false);

function handleSelect(path: string) {
  modelValue.value = '';
  emit('select', path);
}

function getMenuKey(menu: FrameworkMenu) {
  return String(menu.key ?? menu.path);
}

function updateScrollState() {
  const element = scrollRef.value;
  if (!element) return;
  showLeftArrow.value = element.scrollLeft > 1;
  showRightArrow.value =
    element.scrollLeft + element.clientWidth < element.scrollWidth - 1;
}

function scrollMenu(direction: 'left' | 'right') {
  scrollRef.value?.scrollBy({
    behavior: 'smooth',
    left: direction === 'left' ? -220 : 220,
  });
}

function handleWheel(event: WheelEvent) {
  const element = scrollRef.value;
  if (!element || element.scrollWidth <= element.clientWidth) return;
  const delta =
    Math.abs(event.deltaX) > Math.abs(event.deltaY)
      ? event.deltaX
      : event.deltaY;
  if (!delta) return;

  event.preventDefault();
  event.stopPropagation();
  element.scrollLeft = Math.max(
    0,
    Math.min(
      element.scrollLeft + delta,
      element.scrollWidth - element.clientWidth,
    ),
  );
  updateScrollState();
}

async function scrollActiveIntoView() {
  await nextTick();
  const element = scrollRef.value;
  if (!element) return;
  const activeItem = [
    ...element.querySelectorAll<HTMLElement>('[data-horizontal-menu-item]'),
  ].find((item) => item.querySelector('.qin-horizontal-menu-active'));
  if (!activeItem) {
    updateScrollState();
    return;
  }

  const itemLeft = activeItem.offsetLeft;
  const itemRight = itemLeft + activeItem.offsetWidth;
  if (itemLeft < element.scrollLeft) {
    element.scrollTo({ behavior: 'smooth', left: itemLeft - 4 });
  } else if (itemRight > element.scrollLeft + element.clientWidth) {
    element.scrollTo({
      behavior: 'smooth',
      left: itemRight - element.clientWidth + 4,
    });
  }
  updateScrollState();
}

watch(
  [() => props.menus, () => props.active],
  () => void scrollActiveIntoView(),
  { deep: true, immediate: true, flush: 'post' },
);

useResizeObserver(containerRef, () => void scrollActiveIntoView());
</script>

<template>
  <div ref="containerRef" class="relative w-full min-w-0">
    <NavigationMenu
      v-model="modelValue"
      class="w-full max-w-none"
      :delay-duration="80"
      :skip-delay-duration="150"
      :viewport="true"
    >
      <div
        ref="scrollRef"
        class="qin-horizontal-menu-scroll w-full overflow-x-auto overflow-y-hidden"
        @scroll.passive="updateScrollState"
        @wheel="handleWheel"
      >
        <NavigationMenuList
          :class="[
            'w-max min-w-full px-1',
            align === 'center'
              ? 'justify-center'
              : align === 'end'
                ? 'justify-end'
                : 'justify-start',
          ]"
        >
          <QinHorizontalMenuItem
            v-for="item in menus"
            :key="item.key ?? item.path"
            :active="active"
            :data-horizontal-menu-item="getMenuKey(item)"
            :item="item"
            :style-type="styleType"
            @select="handleSelect"
          />
        </NavigationMenuList>
      </div>
    </NavigationMenu>

    <button
      v-show="showLeftArrow"
      :aria-label="$t('layout.scrollMenuLeft')"
      class="qin-horizontal-menu-arrow bg-header text-header-muted-foreground hover:bg-header-accent hover:text-header-foreground absolute inset-y-1 left-0 z-20 flex w-7 cursor-pointer items-center justify-center rounded-md"
      type="button"
      @click="scrollMenu('left')"
    >
      <QinIcon class="size-4" icon="lucide:chevron-left" />
    </button>
    <button
      v-show="showRightArrow"
      :aria-label="$t('layout.scrollMenuRight')"
      class="qin-horizontal-menu-arrow bg-header text-header-muted-foreground hover:bg-header-accent hover:text-header-foreground absolute inset-y-1 right-0 z-20 flex w-7 cursor-pointer items-center justify-center rounded-md"
      type="button"
      @click="scrollMenu('right')"
    >
      <QinIcon class="size-4" icon="lucide:chevron-right" />
    </button>
  </div>
</template>

<style scoped>
.qin-horizontal-menu-scroll {
  scrollbar-width: none;
  -ms-overflow-style: none;
}

.qin-horizontal-menu-scroll::-webkit-scrollbar {
  display: none;
  width: 0;
  height: 0;
}
</style>
