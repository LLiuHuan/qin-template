<script lang="ts" setup>
import type { ThemeModeType } from '@/utils/preference';
import type { FrameworkMenu } from '../menu';

import { QinLogo } from '@/components/core/base';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@/components/ui/sheet';
import { useLayoutScrollLock } from '@/composables/use-scroll-lock';
import LayoutMenu from './layout-menu.vue';

interface Props {
  /** 抽屉是否打开。 */
  open?: boolean;
  /** 菜单数据。 */
  menus?: FrameworkMenu[];
  /** 当前激活菜单。 */
  active?: string;
  /** 抽屉宽度。 */
  width?: number;
  /** 抽屉标题。 */
  title?: string;
  /** 亮色 logo。 */
  logoSrc?: string;
  /** 暗色 logo。 */
  logoSrcDark?: string;
  /** 抽屉主题。 */
  theme?: ThemeModeType;
}

const props = withDefaults(defineProps<Props>(), {
  open: false,
  menus: () => [],
  active: '',
  width: 220,
  title: 'Qin Admin',
  logoSrc: undefined,
  logoSrcDark: undefined,
  theme: 'dark',
});

const emit = defineEmits<{
  close: [];
  select: [path: string];
}>();

// 抽屉打开期间锁住布局滚动容器，避免滑动抽屉时背景内容跟着滚动
useLayoutScrollLock(() => props.open);

function handleOpenChange(value: boolean) {
  if (!value) emit('close');
}
</script>

<template>
  <!-- 移动端导航直接使用 Shadcn Sheet，复用其焦点管理和进出场动画。 -->
  <Sheet :open="props.open" @update:open="handleOpenChange">
    <SheetContent
      :close-label="$t('common.close')"
      :class="props.theme"
      :style="{ width: `min(${props.width}px, calc(100vw - 24px))` }"
      class="bg-sidebar gap-0 p-0 sm:max-w-none"
      side="left"
    >
      <div class="flex h-14 items-center px-2 pr-12">
        <slot name="logo">
          <QinLogo
            :src="props.logoSrc"
            :src-dark="props.logoSrcDark"
            :text="props.title"
            :theme="props.theme"
          />
        </slot>
      </div>
      <SheetTitle class="sr-only">
        {{ $t('mobileNavigation.title') }}
      </SheetTitle>
      <SheetDescription class="sr-only">
        {{ $t('mobileNavigation.description') }}
      </SheetDescription>

      <div class="min-h-0 flex-1 overflow-auto overscroll-contain py-2">
        <slot>
          <LayoutMenu
            :active="props.active"
            :menus="props.menus"
            @select="(path) => emit('select', path)"
          />
        </slot>
      </div>
    </SheetContent>
  </Sheet>
</template>
