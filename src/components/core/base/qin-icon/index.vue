<template>
  <component :is="icon as Component" v-if="isComponent" v-bind="$attrs" />
  <img
    v-else-if="isRemoteIcon"
    :src="icon as string"
    v-bind="$attrs"
    :alt="typeof $attrs.alt === 'string' ? $attrs.alt : ''"
    referrerpolicy="no-referrer"
  />
  <IconifyIcon v-else-if="icon" v-bind="$attrs" :icon="icon as string" />
  <IconifyIcon v-else-if="fallback" v-bind="$attrs" icon="lucide:circle-help" />
</template>

<script lang="ts" setup>
import type { Component } from 'vue';

import { computed } from 'vue';
import { Icon as IconifyIcon } from '@iconify/vue';
import { isFunction, isHttpUrl, isObject, isString } from '@/utils/common';

defineOptions({ name: 'QinIcon', inheritAttrs: false });

const props = defineProps<{
  /** 未传入图标时是否显示默认占位图标。 */
  fallback?: boolean;
  icon?: Component | Function | string;
}>();

// 是否是远程图标
const isRemoteIcon = computed(() => {
  return isString(props.icon) && isHttpUrl(props.icon);
});

// 是否是组件
const isComponent = computed(() => {
  const { icon } = props;
  return !isString(icon) && (isObject(icon) || isFunction(icon));
});
</script>
