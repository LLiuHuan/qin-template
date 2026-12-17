<script setup lang="ts">
import type { NavigationMenuTriggerProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { computed } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import {
  NavigationMenuTrigger,
  injectNavigationMenuContext,
  injectNavigationMenuItemContext,
  useForwardProps,
} from 'reka-ui';

import {
  QinMorphIcon,
  chevronDownIcon,
  chevronUpIcon,
} from '@/components/core/base';
import { cn } from '@/utils/common';
import { navigationMenuTriggerStyle } from '.';

const props = defineProps<
  NavigationMenuTriggerProps & { class?: HTMLAttributes['class'] }
>();

const delegatedProps = reactiveOmit(props, 'class');

const forwardedProps = useForwardProps(delegatedProps);

const menu = injectNavigationMenuContext();
const item = injectNavigationMenuItemContext();
// 菜单展开时 modelValue 等于当前 item 的 value；用同一套 chevron 上下形变
// 取代此前 rotate-180 的瞬间旋转（箭头视觉重心不会跳）。
const open = computed(() => menu.modelValue.value === item.value);
</script>

<template>
  <NavigationMenuTrigger
    data-slot="navigation-menu-trigger"
    v-bind="forwardedProps"
    :class="cn(navigationMenuTriggerStyle(), 'group', props.class)"
  >
    <slot />
    <QinMorphIcon
      aria-hidden="true"
      class="relative top-px ml-1 size-3"
      :icon="open ? chevronUpIcon : chevronDownIcon"
    />
  </NavigationMenuTrigger>
</template>
