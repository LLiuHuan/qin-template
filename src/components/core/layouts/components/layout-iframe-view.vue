<script setup lang="ts">
import { computed, reactive, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useRoute } from 'vue-router';

import type { FrameworkTab } from '@/store/modules/tabbar';
import { QinIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';
import { $t, $te } from '@/locales';
import { useTabbarStore } from '@/store/modules/tabbar';
import { normalizeIframeUrl } from '@/utils/router/iframe';

defineOptions({ name: 'LayoutIframeView' });

const props = defineProps<{
  /** 是否常驻非活动 iframe；关闭时只渲染当前页面。 */
  keepAlive: boolean;
  /** 当前页面的刷新版本，由标签栏刷新操作递增。 */
  refreshKey: string;
}>();

const DEFAULT_SANDBOX = [
  'allow-downloads',
  'allow-forms',
  'allow-modals',
  'allow-popups',
  'allow-popups-to-escape-sandbox',
  'allow-same-origin',
  'allow-scripts',
].join(' ');

const route = useRoute();
const { tabs } = storeToRefs(useTabbarStore());
const loadingState = reactive<Record<string, boolean>>({});
const reloadVersions = reactive<Record<string, number>>({});
const refreshKeys = reactive<Record<string, string>>({});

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

function isActive(frame: FrameworkTab): boolean {
  return frame.key === route.fullPath;
}

function getFrameKey(frame: FrameworkTab): string {
  const refreshKey = refreshKeys[frame.key] ?? frame.key;
  return `${frame.key}:${refreshKey}:${reloadVersions[frame.key] ?? 0}`;
}

function isLoading(frame: FrameworkTab): boolean {
  return loadingState[frame.key] !== false;
}

function reload(frame: FrameworkTab): void {
  loadingState[frame.key] = true;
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
    if (!activeFrame.value) return;
    refreshKeys[path] = refreshKey;
    if (
      path === previousPath &&
      refreshKey !== previousRefreshKey &&
      activeFrame.value
    ) {
      loadingState[path] = true;
    }
  },
  { immediate: true },
);

watch(
  () => frames.value.map((frame) => frame.key),
  (keys) => {
    const validKeys = new Set(keys);
    for (const state of [loadingState, reloadVersions, refreshKeys]) {
      for (const key of Object.keys(state)) {
        if (!validKeys.has(key)) delete state[key];
      }
    }
  },
);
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
                class="text-primary size-5 animate-spin"
                icon="lucide:loader-circle"
              />
              {{ $t('iframe.loading') }}
            </div>
          </div>
          <iframe
            :key="getFrameKey(frame)"
            :allow="frame.iframeAllow"
            class="absolute inset-0 size-full border-0"
            loading="lazy"
            referrerpolicy="strict-origin-when-cross-origin"
            :sandbox="frame.iframeSandbox ?? DEFAULT_SANDBOX"
            :src="resolveSource(frame)"
            :title="frame.title"
            @load="loadingState[frame.key] = false"
          />
        </template>
      </div>
    </section>
  </template>
</template>
