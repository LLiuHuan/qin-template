<script lang="ts" setup>
import type { CSSProperties } from 'vue';
import type { HeaderModeType, ThemeModeType } from '@/utils/preference';

// import type { LayoutHeaderModeType, ThemeModeType } from '@vben/types';

import { computed } from 'vue';
import { Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide';

// import { VbenIcon, VbenLogo } from '@vben-core/shadcn-ui';
import { QinLogo, QinMorphIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';
import { ThemeModeOptions } from '@/utils/preference';

defineOptions({ name: 'QinHeader' });

interface Props {
  /** 头部高度。 */
  height?: number;
  /** 头部显示模式，static 会跟随页面滚动。 */
  mode?: HeaderModeType;
  /** 是否显示菜单切换按钮。 */
  showToggle?: boolean;
  /** 是否显示默认 logo。 */
  showLogo?: boolean;
  /** 默认标题。 */
  title?: string;
  /** 亮色 logo。 */
  logoSrc?: string;
  /** 暗色 logo。 */
  logoSrcDark?: string;
  /** Logo 区域宽度，顶部通栏 + 侧边导航时用于精确对齐侧栏。 */
  logoMinWidth?: number;
  /** 顶部通栏 + 侧边导航时，Logo 分区应与侧栏使用同一主题。 */
  logoTheme?: ThemeModeType;
  /** 头部主题。 */
  theme?: ThemeModeType;
  /** 移动端抽屉是否打开。 */
  mobileOpen?: boolean;
  /** 桌面端侧栏是否折叠。 */
  sidebarCollapsed?: boolean;
  /** 是否使用移动端导航交互。 */
  mobile?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  height: 56,
  mode: 'fixed',
  showToggle: false,
  showLogo: true,
  title: 'Qin Admin',
  logoSrc: undefined,
  logoSrcDark: undefined,
  logoMinWidth: undefined,
  logoTheme: ThemeModeOptions.Light,
  theme: ThemeModeOptions.Light,
  mobileOpen: false,
  sidebarCollapsed: false,
  mobile: false,
});

const emit = defineEmits<{ toggle: [] }>();

// fixed 模式由父级放在滚动区外；这里用 sticky 保证组件单独使用时也稳定。
const headerClass = computed(() => {
  return props.mode === 'static' ? 'relative' : 'sticky top-0 z-30';
});

// 顶部通栏的侧边导航模式需要让 Logo 右边界与侧栏右边界完全重合。
const logoStyle = computed((): CSSProperties => {
  return props.logoMinWidth
    ? {
        minWidth: `${props.logoMinWidth}px`,
        width: `${props.logoMinWidth}px`,
      }
    : {};
});
</script>

<template>
  <!-- Header 外壳：只负责高度、固定方式和左右插槽。 -->
  <header
    :class="[theme, headerClass]"
    :style="{ height: `${height}px` }"
    class="qin-layout-header border-header-border bg-header text-header-foreground shrink-0 border-b"
  >
    <div class="flex h-full items-center gap-1.5 px-2 sm:gap-3 sm:px-3">
      <!-- Logo 区域：侧边布局可隐藏，顶部布局默认显示。 -->
      <div
        v-if="showLogo"
        :class="[
          logoMinWidth
            ? [
                'qin-layout-header-logo border-sidebar-border bg-sidebar text-sidebar-foreground -ml-3 h-full overflow-hidden border-r',
                // 与下方侧栏 Logo 区保持同一内边距，避免品牌区贴住窗口左边缘。
                sidebarCollapsed ? 'justify-center' : 'px-3',
                logoTheme,
              ]
            : '',
        ]"
        :style="logoStyle"
        class="flex shrink-0 items-center"
      >
        <slot name="logo">
          <QinLogo
            :collapsed="Boolean(logoMinWidth && sidebarCollapsed)"
            :src="logoSrc"
            :src-dark="logoSrcDark"
            :text="title"
            :theme="logoMinWidth ? logoTheme : theme"
          />
        </slot>
      </div>

      <!-- Logo 之后才是主 Header 区，确保 Logo 分隔线能与下方侧栏边界对齐。 -->
      <Button
        v-if="showToggle"
        :aria-label="
          mobileOpen
            ? $t('layout.closeNavigation')
            : mobile
              ? $t('layout.openNavigation')
              : sidebarCollapsed
                ? $t('layout.expandSidebar')
                : $t('layout.collapseSidebar')
        "
        class="text-header-muted-foreground hover:bg-header-accent hover:text-header-foreground dark:hover:bg-header-accent active:scale-95 max-sm:size-8"
        size="icon"
        type="button"
        variant="ghost"
        @click="emit('toggle')"
      >
        <QinMorphIcon
          class="size-5"
          :icon="
            mobileOpen
              ? X
              : mobile
                ? Menu
                : sidebarCollapsed
                  ? PanelLeftOpen
                  : PanelLeftClose
          "
        />
      </Button>

      <!-- 左侧区域：默认放横向菜单或面包屑。 -->
      <div class="min-w-0 flex-1 overflow-visible">
        <slot name="left"></slot>
      </div>

      <!-- 右侧区域：用户、通知、设置等入口放这里。 -->
      <div class="flex shrink-0 items-center gap-0.5 sm:gap-2">
        <slot name="right"></slot>
      </div>
    </div>
  </header>
</template>
