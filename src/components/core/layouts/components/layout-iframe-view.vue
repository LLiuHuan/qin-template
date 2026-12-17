<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useRoute } from 'vue-router';

import type { FrameworkTab } from '@/store/modules/tabbar';
import { QinIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';
import { $t, $te } from '@/locales';
import { useTabbarStore } from '@/store/modules/tabbar';
import {
  normalizeIframeUrl,
  resolveIframeSandbox,
} from '@/utils/router/iframe';

defineOptions({ name: 'LayoutIframeView' });

/**
 * 内嵌页面的兜底超时：没有 @load、也没有 @error（例如请求挂起、被网络中间设备
 * 静默丢弃）时，超时后主动进入错误态，避免页面永远停在 loading 遮罩上。
 */
const FRAME_LOAD_TIMEOUT = 15_000;

/**
 * 单个 iframe 的加载状态。
 *
 * 之前只用 `loadingState: Record<string, boolean>` 记录"是否还在加载"，且只有
 * 模板 `@load` 会把它置为 false：加载失败或被挂起时状态永远不会变化。
 * 这里补上 error 态，并在超出兜底时长后由定时器主动迁移过去。
 */
type FrameStatus = 'loading' | 'ready' | 'error';

const props = defineProps<{
  /** 是否常驻非活动 iframe；关闭时只渲染当前页面。 */
  keepAlive: boolean;
  /** 当前页面的刷新版本，由标签栏刷新操作递增。 */
  refreshKey: string;
}>();

const route = useRoute();
const { tabs } = storeToRefs(useTabbarStore());
const frameStatus = reactive<Record<string, FrameStatus>>({});
const reloadVersions = reactive<Record<string, number>>({});
const refreshKeys = reactive<Record<string, string>>({});
/** 各 frame 的超时定时器：切页签、重新加载、卸载组件时都必须清理。 */
const loadTimers = new Map<string, ReturnType<typeof setTimeout>>();

function readMetaString(value: unknown, allowEmpty = false) {
  return typeof value === 'string' && (allowEmpty || value.trim())
    ? value
    : undefined;
}

function resolveTitle(value: unknown): string {
  if (typeof value !== 'string' || !value) return $t('iframe.title');
  return $te(value) ? $t(value) : value;
}

const activeFrame = computed<FrameworkTab | undefined>(() => {
  const iframeSrc = readMetaString(route.meta.iframeSrc);
  if (!iframeSrc) return undefined;
  return {
    affix: Boolean(route.meta.fixedTab),
    fixed: Boolean(route.meta.fixedTab),
    iframeAllow: readMetaString(route.meta.iframeAllow),
    iframeSandbox: readMetaString(route.meta.iframeSandbox, true),
    iframeSrc,
    keepAlive: route.meta.keepAlive !== false,
    key: route.fullPath,
    title: resolveTitle(route.meta.title),
  };
});

const frames = computed(() => {
  const persistentFrames = props.keepAlive
    ? tabs.value.filter((tab) => tab.iframeSrc && tab.keepAlive !== false)
    : [];
  const active = activeFrame.value;
  if (!active || persistentFrames.some((tab) => tab.key === active.key)) {
    return persistentFrames;
  }
  return [...persistentFrames, active];
});

function resolveSource(frame: FrameworkTab): string | undefined {
  try {
    const source = normalizeIframeUrl(frame.iframeSrc);
    if (!source) return undefined;
    const url = new URL(source, globalThis.location.origin);
    if (globalThis.location.protocol === 'https:' && url.protocol === 'http:') {
      return undefined;
    }
    return url.href;
  } catch {
    return undefined;
  }
}

/**
 * 后端 meta.iframeSandbox 只能作为「能力申请」，最终值必须经过白名单过滤；
 * 同源地址还会被强制去掉脚本权限，避免 iframe 读取父页面存储。
 */
function resolveSandbox(frame: FrameworkTab): string {
  return resolveIframeSandbox(frame.iframeSandbox, resolveSource(frame));
}

function isActive(frame: FrameworkTab): boolean {
  return frame.key === route.fullPath;
}

function getFrameKey(frame: FrameworkTab): string {
  const refreshKey = refreshKeys[frame.key] ?? frame.key;
  return `${frame.key}:${refreshKey}:${reloadVersions[frame.key] ?? 0}`;
}

function statusOf(frame: FrameworkTab): FrameStatus {
  return frameStatus[frame.key] ?? 'loading';
}

function isLoading(frame: FrameworkTab): boolean {
  return statusOf(frame) === 'loading';
}

function isError(frame: FrameworkTab): boolean {
  return statusOf(frame) === 'error';
}

/** 只有 http(s) 地址才展示「在新窗口打开」；同源相对地址也会被补全为绝对地址。 */
function isHttpSource(frame: FrameworkTab): boolean {
  const source = resolveSource(frame);
  return Boolean(source && /^https?:/u.test(source));
}

function clearLoadTimer(key: string): void {
  const timer = loadTimers.get(key);
  if (timer !== undefined) clearTimeout(timer);
  loadTimers.delete(key);
}

function clearAllLoadTimers(): void {
  for (const key of [...loadTimers.keys()]) clearLoadTimer(key);
}

/**
 * 只给当前激活的 frame 计时：非激活 iframe 被 v-show 隐藏且带 `loading="lazy"`，
 * 浏览器可能一直不发起加载，一起计时会把只是"尚未轮到显示"的页面误判为超时。
 * 切回该页签时由激活监听重新计时。
 */
function armLoadTimer(frame: FrameworkTab): void {
  clearLoadTimer(frame.key);
  if (!isActive(frame) || statusOf(frame) !== 'loading') return;
  loadTimers.set(
    frame.key,
    setTimeout(() => {
      loadTimers.delete(frame.key);
      if (frameStatus[frame.key] === 'loading')
        frameStatus[frame.key] = 'error';
    }, FRAME_LOAD_TIMEOUT),
  );
}

/** 进入（或重新进入）加载态：刷新状态并开始超时计时。 */
function startLoading(frame: FrameworkTab): void {
  frameStatus[frame.key] = 'loading';
  armLoadTimer(frame);
}

function markReady(frame: FrameworkTab): void {
  clearLoadTimer(frame.key);
  frameStatus[frame.key] = 'ready';
}

function markError(frame: FrameworkTab): void {
  clearLoadTimer(frame.key);
  frameStatus[frame.key] = 'error';
}

function reload(frame: FrameworkTab): void {
  startLoading(frame);
  reloadVersions[frame.key] = (reloadVersions[frame.key] ?? 0) + 1;
}

function openExternally(frame: FrameworkTab): void {
  const source = resolveSource(frame);
  if (source) globalThis.open(source, '_blank', 'noopener,noreferrer');
}

watch(
  () => [route.fullPath, props.refreshKey] as const,
  ([path, refreshKey], previous) => {
    const previousPath = previous?.[0];
    const previousRefreshKey = previous?.[1];
    const active = activeFrame.value;
    if (!active) return;
    refreshKeys[path] = refreshKey;
    // 同一页面的刷新版本变化说明标签栏触发了刷新：iframe 会重新挂载，重新计时。
    if (path === previousPath && refreshKey !== previousRefreshKey) {
      startLoading(active);
    }
  },
  { immediate: true },
);

watch(
  () => frames.value.map((frame) => frame.key),
  (keys) => {
    const validKeys = new Set(keys);
    for (const state of [frameStatus, reloadVersions, refreshKeys]) {
      for (const key of Object.keys(state)) {
        if (!validKeys.has(key)) delete state[key];
      }
    }
    for (const key of [...loadTimers.keys()]) {
      if (!validKeys.has(key)) clearLoadTimer(key);
    }
    // 新出现的 frame（首次打开或重新打开页签）从 loading 开始计时。
    for (const frame of frames.value) {
      if (!frameStatus[frame.key]) startLoading(frame);
    }
  },
  { immediate: true },
);

// 切换页签：离开的 frame 停止计时（隐藏的懒加载 iframe 可能永远不触发 load），
// 进入的 frame 若仍在加载则重新开始计时，覆盖"隐藏期间错过超时"的场景。
watch(
  () => route.fullPath,
  () => {
    const active = activeFrame.value;
    for (const key of [...loadTimers.keys()]) {
      if (key !== active?.key) clearLoadTimer(key);
    }
    if (active) armLoadTimer(active);
  },
);

onBeforeUnmount(clearAllLoadTimers);
</script>

<template>
  <template v-for="frame in frames" :key="frame.key">
    <section
      v-show="isActive(frame)"
      class="border-border bg-background min-h-120 overflow-hidden rounded-xl border shadow-sm"
    >
      <header
        class="border-border bg-muted/30 flex h-12 items-center justify-between gap-3 border-b px-3"
      >
        <div class="flex min-w-0 items-center gap-2">
          <QinIcon
            class="text-muted-foreground size-4"
            icon="lucide:panel-top"
          />
          <span class="truncate text-sm font-medium">{{ frame.title }}</span>
        </div>
        <div class="flex shrink-0 items-center gap-1">
          <Button
            :aria-label="$t('iframe.reload')"
            size="icon"
            variant="ghost"
            @click="reload(frame)"
          >
            <QinIcon class="size-4" icon="lucide:refresh-cw" />
          </Button>
          <Button
            :aria-label="$t('iframe.openExternally')"
            size="icon"
            variant="ghost"
            @click="openExternally(frame)"
          >
            <QinIcon class="size-4" icon="lucide:external-link" />
          </Button>
        </div>
      </header>

      <div class="relative min-h-[calc(100dvh-220px)]">
        <div
          v-if="!resolveSource(frame)"
          class="text-muted-foreground absolute inset-0 grid place-items-center p-6 text-center text-sm"
          role="alert"
        >
          {{ $t('iframe.invalidSource') }}
        </div>
        <template v-else>
          <div
            v-if="isLoading(frame)"
            class="bg-background/90 text-muted-foreground absolute inset-0 z-10 grid place-items-center backdrop-blur-[1px]"
            role="status"
            aria-live="polite"
          >
            <div class="flex items-center gap-2 text-sm">
              <QinIcon
                class="text-primary-text size-5 animate-spin"
                icon="lucide:loader-circle"
              />
              {{ $t('iframe.loading') }}
            </div>
          </div>
          <!-- 加载失败/超时兜底：iframe 触发 @error 或 15 秒内没有 @load 时覆盖提示层，
               避免只看到浏览器的错误页或永远停在 loading 遮罩上。 -->
          <div
            v-else-if="isError(frame)"
            class="bg-background/95 text-muted-foreground absolute inset-0 z-10 grid place-items-center p-6 text-center backdrop-blur-[1px]"
            role="alert"
          >
            <div class="flex max-w-sm flex-col items-center gap-3">
              <QinIcon
                class="text-destructive size-6"
                icon="lucide:circle-alert"
              />
              <p class="text-sm">{{ $t('iframe.loadError') }}</p>
              <div class="flex flex-wrap items-center justify-center gap-2">
                <Button size="sm" variant="outline" @click="reload(frame)">
                  <QinIcon class="size-4" icon="lucide:refresh-cw" />
                  {{ $t('iframe.reload') }}
                </Button>
                <a
                  v-if="isHttpSource(frame)"
                  :href="resolveSource(frame)"
                  class="border-border bg-background hover:bg-accent hover:text-accent-foreground inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-sm font-medium transition-colors"
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  <QinIcon class="size-4" icon="lucide:external-link" />
                  {{ $t('iframe.openExternally') }}
                </a>
              </div>
            </div>
          </div>
          <iframe
            :key="getFrameKey(frame)"
            :allow="frame.iframeAllow"
            class="absolute inset-0 size-full border-0"
            loading="lazy"
            referrerpolicy="strict-origin-when-cross-origin"
            :sandbox="resolveSandbox(frame)"
            :src="resolveSource(frame)"
            :title="frame.title"
            @error="markError(frame)"
            @load="markReady(frame)"
          />
        </template>
      </div>
    </section>
  </template>
</template>
