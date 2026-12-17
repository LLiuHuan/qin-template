<script setup lang="ts">
import type { TabsTriggerProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import { TabsTrigger, useForwardProps } from 'reka-ui';
import { cn } from '@/utils/common';

const props = defineProps<
  TabsTriggerProps & { class?: HTMLAttributes['class'] }
>();

const delegatedProps = reactiveOmit(props, 'class');

const forwardedProps = useForwardProps(delegatedProps);
</script>

<template>
  <TabsTrigger
    data-slot="tabs-trigger"
    :class="
      cn(
        // 下划线式页签：常态灰字，悬停只加深文字色；激活态用主色文本变体（--primary-text，
        // 浅主色下会自动派生成可读的深色，见 setting store），
        // 底部指示条用独立元素做 scale-x 过渡（比 after 伪元素更好控制层级与对齐）。
        'text-muted-foreground hover:text-foreground data-[state=active]:text-primary-text group/trigger relative inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-none border-0 bg-transparent px-2 text-sm font-medium whitespace-nowrap transition-colors duration-200 outline-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4',
        props.class,
      )
    "
    v-bind="forwardedProps"
  >
    <slot />
    <span
      aria-hidden="true"
      class="bg-primary pointer-events-none absolute inset-x-1 -bottom-px h-0.5 rounded-full transition-transform duration-200 ease-out group-data-[state=active]/trigger:scale-x-100 group-data-[state=inactive]/trigger:scale-x-0"
    />
  </TabsTrigger>
</template>
