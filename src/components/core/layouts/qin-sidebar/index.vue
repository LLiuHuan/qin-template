<script lang="ts" setup>
import type { ThemeModeType } from '@/utils/preference';

import { onBeforeUnmount, shallowRef } from 'vue';
import { useSidebarDrag } from './hooks/use-sidebar-drag';
import { QinLogo } from '@/components/core/base';

defineOptions({ name: 'QinSidebar' });

interface Props {
  /** 侧栏宽度。 */
  width: number;
  /** 侧栏高度。 */
  height?: string;
  /** Logo 区域高度，应与相邻 Header 保持一致。 */
  logoHeight?: number;
  /** 侧栏标题。 */
  title?: string;
  /** 双列布局第二列的分组标题；传入后替代 Logo 区。 */
  headerTitle?: string;
  /** 是否显示顶部 logo。 */
  showLogo?: boolean;
  /** 亮色 logo。 */
  logoSrc?: string;
  /** 暗色 logo。 */
  logoSrcDark?: string;
  /** 侧栏主题。 */
  theme?: ThemeModeType;
  /** 是否在滚动容器内吸顶，主要用于 static header 的顶部通栏布局。 */
  sticky?: boolean;
  /** 是否允许拖动侧栏边缘调整宽度。 */
  draggable?: boolean;
  /** 是否处于折叠状态。 */
  collapsed?: boolean;
  /** 是否以浮层方式展开，不挤压右侧内容。 */
  floating?: boolean;
  /** 浮层展开时在文档流中保留的宽度。 */
  reservedWidth?: number;
  /** 底部插槽是否悬浮显示，双列菜单用于放置左下角折叠按钮。 */
  footerFloating?: boolean;
  /** 浮层侧栏是否可见；普通文档流侧栏始终可见。 */
  visible?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  height: '100dvh',
  logoHeight: 50,
  title: 'Qin Admin',
  headerTitle: undefined,
  showLogo: false,
  logoSrc: undefined,
  logoSrcDark: undefined,
  theme: 'dark',
  sticky: false,
  draggable: true,
  collapsed: false,
  floating: false,
  reservedWidth: undefined,
  footerFloating: false,
  visible: true,
});

const emit = defineEmits<{
  enter: [];
  leave: [];
  'update:width': [value: number];
}>();

const asideRef = shallowRef<HTMLElement | null>(null);
const dragBarRef = shallowRef<HTMLElement | null>(null);

const { startDrag, endDrag } = useSidebarDrag();

const SIDEBAR_MIN_WIDTH = 180;
const SIDEBAR_MAX_WIDTH = 320;
const SIDEBAR_KEYBOARD_STEP = 8;

const handleDragSidebar = (event: PointerEvent) => {
  startDrag(
    event,
    {
      min: SIDEBAR_MIN_WIDTH,
      max: SIDEBAR_MAX_WIDTH,
    },
    {
      target: asideRef.value,
      dragBar: dragBarRef.value,
    },
    (newWidth) => {
      if (!asideRef.value) return;
      asideRef.value.style.width = `${newWidth}px`;
      emit('update:width', newWidth);
    },
  );
};

/** 键盘用户可用方向键调整侧栏宽度，Home/End 快速到达边界。 */
function handleDragKeydown(event: KeyboardEvent) {
  let width = props.width;
  if (event.key === 'ArrowLeft') width -= SIDEBAR_KEYBOARD_STEP;
  else if (event.key === 'ArrowRight') width += SIDEBAR_KEYBOARD_STEP;
  else if (event.key === 'Home') width = SIDEBAR_MIN_WIDTH;
  else if (event.key === 'End') width = SIDEBAR_MAX_WIDTH;
  else return;

  event.preventDefault();
  emit(
    'update:width',
    Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, width)),
  );
}

onBeforeUnmount(endDrag);
</script>

<template>
  <!-- 侧栏外壳：只负责宽度、主题、顶部 logo 和默认滚动容器。 -->
  <div
    :class="{ 'sticky top-0': sticky }"
    :style="{
      height,
      width: `${floating ? (reservedWidth ?? width) : width}px`,
    }"
    class="relative hidden shrink-0 transition-[width] duration-200 ease-out md:block"
  >
    <aside
      ref="asideRef"
      :aria-hidden="floating && !visible ? true : undefined"
      :class="[
        theme,
        // 收起浮层时宽度仍在过渡；普通态保持同一导航层级，避免标签栏盖住侧栏。
        floating ? 'absolute inset-y-0 left-0 z-40' : 'relative z-40',
        {
          'shadow-xl': floating && visible,
          // 收起只做原地淡出：悬浮菜单一旦平移，用户会看到「先左移再消失」的抖动。
          'pointer-events-none opacity-0': floating && !visible,
        },
      ]"
      :style="{ height: '100%', width: `${width}px` }"
      :inert="floating && !visible"
      class="qin-layout-sidebar transition-[width,box-shadow,opacity] duration-200 ease-out"
      @mouseenter="emit('enter')"
      @mouseleave="emit('leave')"
    >
      <!-- 内容单独裁剪，拖拽条可以越过侧栏边界显示在内容区域上方。 -->
      <div
        class="qin-layout-sidebar-body border-sidebar-border bg-sidebar flex size-full flex-col overflow-hidden border-r"
      >
        <!-- 侧栏 logo：普通侧边布局下显示，顶部通栏布局下隐藏。 -->
        <div
          v-if="showLogo || (headerTitle && !collapsed)"
          :class="collapsed ? 'justify-center px-0' : 'px-3'"
          :style="{ height: `${logoHeight}px` }"
          class="qin-layout-sidebar-logo bg-sidebar text-sidebar-foreground flex shrink-0 items-center"
        >
          <div v-if="headerTitle" class="flex min-w-0 flex-1 items-center">
            <span :title="headerTitle" class="truncate text-sm font-semibold">
              {{ headerTitle }}
            </span>
          </div>
          <slot v-else name="logo">
            <QinLogo
              :collapsed="collapsed"
              :src="logoSrc"
              :src-dark="logoSrcDark"
              :text="title"
              :theme="theme"
            />
          </slot>
        </div>

        <!-- 侧栏内容：通常放纵向菜单。 -->
        <div
          :class="{ 'pb-12': footerFloating }"
          class="qin-layout-sidebar-content min-h-0 flex-1 scrollbar-thin overflow-auto overscroll-contain py-2"
        >
          <slot></slot>
        </div>

        <div
          v-if="$slots.footer"
          :class="
            footerFloating
              ? 'absolute right-3 bottom-2 left-3 z-10 flex items-center justify-end gap-2'
              : [
                  'border-sidebar-border flex shrink-0 items-center border-t p-2',
                  collapsed ? 'justify-center' : 'justify-end',
                ]
          "
        >
          <slot name="footer"></slot>
        </div>
      </div>

      <div
        v-if="props.draggable"
        ref="dragBarRef"
        :aria-label="$t('layout.resizeSidebar')"
        aria-orientation="vertical"
        :aria-valuemax="SIDEBAR_MAX_WIDTH"
        :aria-valuemin="SIDEBAR_MIN_WIDTH"
        :aria-valuenow="Math.round(width)"
        class="hover:bg-primary absolute inset-y-0 -right-px z-50 w-0.5 cursor-col-resize transition-colors before:absolute before:inset-y-0 before:-right-1 before:-left-1 before:content-['']"
        role="separator"
        tabindex="0"
        @keydown="handleDragKeydown"
        @pointerdown="handleDragSidebar"
      ></div>
    </aside>
  </div>
</template>
