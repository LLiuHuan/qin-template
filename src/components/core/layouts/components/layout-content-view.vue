<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import type { Component } from 'vue';
import type { TransitionPresetType } from '@/utils/preference';
import { QinIcon } from '@/components/core/base';
import {
  navigationLoading,
  navigationLoadingStartedAt,
} from '@/router/core/navigation-state';
import LayoutIframeView from './layout-iframe-view.vue';

defineOptions({ name: 'LayoutContentView' });

/**
 * KeepAlive 缓存实例上限的兜底值。
 *
 * 与页签偏好 `tabbar.maxCount` 的校验上限（30，0 表示页签数量不限）对齐：
 * 缓存上限必须能覆盖"可同时打开的页签数"，否则开满页签后最早的缓存会被静默淘汰，
 * 切回旧页签时页面重新挂载，表单内容、滚动位置和筛选条件全部丢失。
 * QinLayout 会按实际页签配置显式传入 `cacheMax`，这里的默认值只保证组件被独立使用时
 * 不会无限缓存（内存不受控）。
 */
const DEFAULT_CACHE_MAX = 30;

const props = withDefaults(
  defineProps<{
    /** 当前 RouterView 解析出的页面组件。 */
    component?: Component;
    /** 组件缓存键，包含路由完整地址与当前页面刷新版本。 */
    componentKey: string;
    /** 是否缓存当前页面。 */
    keepAlive?: boolean;
    /** 页面缓存实例上限，由布局按页签数量偏好（tabbar.maxCount）计算后传入。 */
    cacheMax?: number;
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
    cacheMax: DEFAULT_CACHE_MAX,
    component: undefined,
    iframeKeepAlive: false,
    keepAlive: true,
    loading: true,
    transitionEnable: true,
    transitionName: 'fade-slide',
  },
);

const route = useRoute();

/**
 * 当前页面是否应该进入 KeepAlive 缓存。
 *
 * 只把 `v-if` 挂到 KeepAlive 的**子组件**上：<KeepAlive> 本身必须始终挂载。
 * 若把 `v-if` 挂在 <KeepAlive> 上，进入任一 `meta.keepAlive === false` 的页面时
 * 整个 KeepAlive 会被卸载，其它页签已缓存的页面实例会一起销毁——切回那些页签时
 * 全部重新挂载，表单、滚动位置和筛选条件丢失。
 *
 * iframe 页面由 LayoutIframeView 常驻渲染，不进入 KeepAlive。
 */
const cacheCurrentPage = computed(
  () => props.keepAlive && !route.meta.iframeSrc,
);

/**
 * 关闭动画时使用的过渡名。
 *
 * 样式里没有定义任何 `page-instant-*` 类，Vue 检测不到 enter/leave 的过渡时长，
 * 会按"瞬时完成"处理，效果等同无动画。之所以不直接用 v-if 换掉整套结构：
 * 运行期切换动画偏好时卸载 <KeepAlive> 会连带销毁所有页签已缓存的页面实例
 * （表单、滚动位置与筛选条件全部丢失），必须保持结构与 <KeepAlive> 常挂载，
 * 只切换过渡名来开启/关闭动画能力。
 */
const INSTANT_TRANSITION_NAME = 'page-instant';

/** 实际生效的过渡名：动画关闭时切换为一个没有 CSS 定义的过渡名。 */
const pageTransitionName = computed(() =>
  props.transitionEnable ? props.transitionName : INSTANT_TRANSITION_NAME,
);

/**
 * 离场页的绝对定位（以及 `:has(> .fade-*-active)` 的溢出裁剪）由
 * `.page-route-leave-active` 提供；动画关闭时必须撤掉，避免瞬时过渡残留类名。
 */
const pageLeaveActiveClass = computed(() =>
  props.transitionEnable
    ? `${props.transitionName}-leave-active page-route-leave-active`
    : undefined,
);

/** 导航耗时超过该值才展示遮罩，避免快速切换闪一下。 */
const LOADING_DELAY = 120;
/** 遮罩一旦出现至少保持该时长，避免"刚出现就消失"的抖动。 */
const LOADING_MIN_VISIBLE = 320;

const showLoading = ref(false);
let delayTimer: ReturnType<typeof setTimeout> | undefined;
let hideTimer: ReturnType<typeof setTimeout> | undefined;
let shownAt = 0;

function clearLoadingTimers() {
  if (delayTimer) clearTimeout(delayTimer);
  if (hideTimer) clearTimeout(hideTimer);
  delayTimer = undefined;
  hideTimer = undefined;
}

function revealLoading() {
  delayTimer = undefined;
  shownAt = Date.now();
  showLoading.value = true;
}

function hideLoading() {
  hideTimer = undefined;
  shownAt = 0;
  showLoading.value = false;
}

watch(
  [navigationLoading, navigationLoadingStartedAt, () => props.loading],
  ([pending, startedAt, loadingEnabled]) => {
    clearLoadingTimers();

    if (!pending || !loadingEnabled) {
      if (!showLoading.value) return;
      // 已经展示过就补足最短展示时长，否则立即隐藏。
      const remaining = LOADING_MIN_VISIBLE - (Date.now() - shownAt);
      if (remaining <= 0) {
        hideLoading();
        return;
      }
      hideTimer = setTimeout(hideLoading, remaining);
      return;
    }

    if (showLoading.value) return;
    // 从导航开始计时：慢请求走了多久就少等多久，不重复叠加延迟。
    const elapsed = startedAt > 0 ? Date.now() - startedAt : 0;
    const wait = Math.max(0, LOADING_DELAY - elapsed);
    if (wait === 0) {
      revealLoading();
      return;
    }
    delayTimer = setTimeout(revealLoading, wait);
  },
  { immediate: true },
);

onBeforeUnmount(clearLoadingTimers);
</script>

<template>
  <div class="page-route-container relative min-h-full flex-1">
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
            class="text-primary-text size-4 animate-spin"
            icon="lucide:loader-circle"
          />
          {{ $t('common.loading') }}
        </div>
      </div>
    </Transition>

    <!-- 缓存页面的过渡：<KeepAlive> 始终挂载，v-if 只作用于它的子组件，
         决定"当前页面是否进入缓存"，因此切到不缓存的页面不会销毁其它页签的缓存实例。
         动画开关只切换过渡名与离场类名，不卸载 <KeepAlive>：运行期关闭动画时若换掉
         整套结构，所有页签的缓存实例会一起销毁。 -->
    <Transition
      appear
      :leave-active-class="pageLeaveActiveClass"
      :name="pageTransitionName"
    >
      <KeepAlive :max="cacheMax">
        <component
          :is="component"
          v-if="cacheCurrentPage"
          :key="componentKey"
        />
      </KeepAlive>
    </Transition>
    <!-- 非缓存页面不能和上面的 <KeepAlive> 放进同一个 <Transition>：那会让 Transition
         同时看到 KeepAlive 与页面组件两个根节点（Vue 只允许一个子节点，会告警并丢失动画）；
         也不能用包装节点包起来，包装节点会破坏 `.page-route-container:has(> .fade-*-active)`
         依赖的直接子节点选择器与离场页的绝对定位。故单独使用一个过渡。
         iframe 路由由 LayoutIframeView 常驻渲染，这里不再渲染路由占位组件，
         避免 iframe 覆盖层下重复实例化。 -->
    <Transition
      appear
      :leave-active-class="pageLeaveActiveClass"
      :name="pageTransitionName"
    >
      <component
        :is="component"
        v-if="!cacheCurrentPage && !route.meta.iframeSrc"
        :key="componentKey"
      />
    </Transition>
  </div>
</template>
