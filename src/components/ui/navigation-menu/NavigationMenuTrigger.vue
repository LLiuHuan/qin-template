<script setup lang="ts">
import type { NavigationMenuTriggerProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { Icon as IconifyIcon } from '@iconify/vue';
import { reactiveOmit } from '@vueuse/core';
import { NavigationMenuTrigger, useForwardProps } from 'reka-ui';
import { cn } from '@/utils/common';
import { navigationMenuTriggerStyle } from '.';

const props = defineProps<
  NavigationMenuTriggerProps & { class?: HTMLAttributes['class'] }
>();

const delegatedProps = reactiveOmit(props, 'class');

const forwardedProps = useForwardProps(delegatedProps);
</script>

<template>
  <NavigationMenuTrigger
    data-slot="navigation-menu-trigger"
    v-bind="forwardedProps"
    :class="cn(navigationMenuTriggerStyle(), 'group', props.class)"
  >
    <slot />
    <IconifyIcon
      aria-hidden="true"
      class="relative top-px ml-1 size-3 transition duration-300 group-data-[state=open]:rotate-180"
      icon="lucide:chevron-down"
    />
  </NavigationMenuTrigger>
</template>
