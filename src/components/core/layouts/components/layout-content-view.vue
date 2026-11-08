<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';

import type { Component } from 'vue';
import type { TransitionPresetType } from '@/utils/preference';
import { QinIcon } from '@/components/core/base';
import { navigationLoading } from '@/router/core/navigation-state';
import LayoutIframeView from './layout-iframe-view.vue';

defineOptions({ name: 'LayoutContentView' });

const props = withDefaults(
  defineProps<{
    /** 当前 RouterView 解析出的页面组件。 */
    component?: Component;
    /** 组件缓存键，包含路由完整地址与当前页面刷新版本。 */
    componentKey: string;
    /** 是否缓存当前页面。 */
    keepAlive?: boolean;
    /** 是否让已打开的 iframe 在切换标签后继续驻留 DOM。 */
    iframeKeepAlive?: boolean;
    /** 是否显示延迟加载遮罩。 */
    loading?: boolean;
    /** 是否启用页面切换动画。 */
    transitionEnable?: boolean;
    /** 页面切换动画预设。 */
    transitionName?: TransitionPresetType;
  }>(),
  {
    component: undefined,
    iframeKeepAlive: false,
    keepAlive: true,
    loading: true,
    transitionEnable: true,
    transitionName: 'fade-slide',
  },
);

const showLoading = ref(false);
let loadingTimer: ReturnType<typeof setTimeout> | undefined;

watch(
  [navigationLoading, () => props.loading],
  ([pending, loadingEnabled]) => {
    if (loadingTimer) clearTimeout(loadingTimer);
    loadingTimer = undefined;

    if (!pending || !loadingEnabled) {
      showLoading.value = false;
      return;
    }

    // 快速路由切换不展示遮罩，避免界面产生不必要的闪烁。
    loadingTimer = setTimeout(() => {
      showLoading.value = true;
    }, 120);
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  if (loadingTimer) clearTimeout(loadingTimer);
});
</script>

<template>
  <div class="page-route-container relative min-h-full">
    <LayoutIframeView
      :keep-alive="iframeKeepAlive ?? false"
      :refresh-key="componentKey"
    />
    <Transition name="page-loading">
      <div
        v-if="showLoading"
        class="bg-background-deep/88 absolute inset-0 z-30 grid min-h-44 place-items-center backdrop-blur-[1px]"
        role="status"
        aria-live="polite"
      >
        <div
          class="border-border bg-background text-muted-foreground flex items-center gap-2 rounded-lg border px-3 py-2 text-xs shadow-sm"
        >
          <QinIcon
            class="text-primary size-4 animate-spin"
            icon="lucide:loader-circle"
          />
          {{ $t('common.loading') }}
        </div>
      </div>
    </Transition>

    <Transition
      v-if="transitionEnable"
      appear
      :leave-active-class="`${transitionName}-leave-active page-route-leave-active`"
      :name="transitionName"
    >
      <KeepAlive v-if="keepAlive" :max="20">
        <component
          :is="component"
          v-if="!$route.meta.iframeSrc"
          :key="componentKey"
        />
      </KeepAlive>
      <component
        :is="component"
        v-else-if="!$route.meta.iframeSrc"
        :key="componentKey"
      />
    </Transition>
    <template v-else>
      <KeepAlive v-if="keepAlive" :max="20">
        <component
          :is="component"
          v-if="!$route.meta.iframeSrc"
          :key="componentKey"
        />
      </KeepAlive>
      <component
        :is="component"
        v-else-if="!$route.meta.iframeSrc"
        :key="componentKey"
      />
    </template>
  </div>
</template>
