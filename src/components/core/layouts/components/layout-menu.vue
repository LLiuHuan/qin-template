<script lang="ts" setup>
import type { FrameworkMenu, FrameworkMenuMode } from '../menu';
import { QinMenu } from '@/components/core/menu';

interface Props {
  /** 菜单列表。 */
  menus?: FrameworkMenu[];
  /** 当前激活菜单。 */
  active?: string;
  /** 水平菜单对齐方式。 */
  align?: 'center' | 'end' | 'start';
  /** 同一级菜单是否只展开一个目录。 */
  accordion?: boolean;
  /** 点击目录时是否进入第一个可访问子菜单。 */
  autoActivateChild?: boolean;
  /** 菜单模式。 */
  mode?: FrameworkMenuMode;
  /** 是否折叠。 */
  collapsed?: boolean;
  /** 折叠时是否在图标下方显示菜单标题。 */
  collapsedShowTitle?: boolean;
  /** 菜单项视觉风格。 */
  styleType?: 'plain' | 'rounded';
}

const props = withDefaults(defineProps<Props>(), {
  menus: () => [],
  active: '',
  align: 'start',
  accordion: true,
  autoActivateChild: false,
  mode: 'vertical',
  collapsed: false,
  collapsedShowTitle: false,
  styleType: 'rounded',
});

const emit = defineEmits<{
  select: [path: string];
}>();
</script>

<template>
  <!-- 布局仅依赖统一菜单契约，具体交互由框架菜单组件实现。 -->
  <QinMenu
    :active="props.active"
    :align="props.align"
    :accordion="props.accordion"
    :auto-activate-child="props.autoActivateChild"
    :collapsed="props.collapsed"
    :collapsed-show-title="props.collapsedShowTitle"
    :menus="props.menus"
    :mode="props.mode"
    :style-type="props.styleType"
    @select="(path: string) => emit('select', path)"
  />
</template>
