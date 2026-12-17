<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useEventListener, useIntervalFn } from '@vueuse/core';

import { QinIcon } from '@/components/core/base';
import { confirmPageLeave } from '@/composables/use-page-leave-guard';
import { normalizePollingInterval } from '@/utils/common';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

defineOptions({ name: 'LayoutCheckUpdates' });

const props = withDefaults(
  defineProps<{
    /** 轮询间隔，单位为分钟；小于等于 0 时不启动检查。 */
    interval?: number;
    /** 默认检查当前应用入口，也可以由宿主项目传入独立版本文件。 */
    url?: string;
  }>(),
  {
    interval: 5,
    url: `${import.meta.env.BASE_URL}_app.version.json`,
  },
);

const open = ref(false);
let checking = false;
let availableBuildId = '';
let dismissedBuildId = '';
const pollingInterval = computed(() =>
  normalizePollingInterval(props.interval),
);
const { pause: stopPolling, resume: startPolling } = useIntervalFn(
  () => void checkForUpdates(),
  () => pollingInterval.value ?? 60_000,
  { immediate: false },
);

/** 本地开发环境不检查部署版本，避免 Vite 的响应头变化产生误提示。 */
function isLocalDevelopment() {
  return ['127.0.0.1', '::1', 'localhost'].includes(
    globalThis.location.hostname,
  );
}

interface DeploymentMetadata {
  buildId: string;
  version: string;
}

function isDeploymentMetadata(value: unknown): value is DeploymentMetadata {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as DeploymentMetadata).buildId === 'string' &&
    Boolean((value as DeploymentMetadata).buildId.trim()) &&
    typeof (value as DeploymentMetadata).version === 'string' &&
    Boolean((value as DeploymentMetadata).version.trim())
  );
}

async function getDeploymentMetadata() {
  if (isLocalDevelopment()) return undefined;

  try {
    const url = new URL(props.url, document.baseURI);
    url.searchParams.set('_t', String(Date.now()));
    const response = await fetch(url, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return undefined;
    const value: unknown = await response.json();
    return isDeploymentMetadata(value) ? value : undefined;
  } catch {
    // 更新检查不应影响应用正常使用，网络错误留待下一轮轮询重试。
    return undefined;
  }
}

async function checkForUpdates() {
  if (checking || open.value) return;
  checking = true;
  try {
    const metadata = await getDeploymentMetadata();
    if (
      metadata &&
      metadata.buildId !== __APP_BUILD_ID__ &&
      metadata.buildId !== dismissedBuildId
    ) {
      availableBuildId = metadata.buildId;
      open.value = true;
      stop();
    }
  } finally {
    checking = false;
  }
}

function start() {
  stop();
  if (
    document.hidden ||
    open.value ||
    pollingInterval.value === undefined ||
    isLocalDevelopment()
  ) {
    return;
  }
  startPolling();
}

function stop() {
  stopPolling();
}

function handleLater() {
  dismissedBuildId = availableBuildId;
  open.value = false;
  start();
}

async function handleRefresh() {
  if (!(await confirmPageLeave())) return;
  globalThis.location.reload();
}

function handleVisibilityChange() {
  if (document.hidden) {
    stop();
    return;
  }
  void checkForUpdates().finally(start);
}

onMounted(() => {
  void checkForUpdates().finally(start);
});

watch(
  () => props.interval,
  () => start(),
  { flush: 'sync' },
);

watch(
  () => props.url,
  () => {
    availableBuildId = '';
    dismissedBuildId = '';
    void checkForUpdates().finally(start);
  },
);

useEventListener(document, 'visibilitychange', handleVisibilityChange);
</script>

<template>
  <Dialog :open="open">
    <DialogContent
      :show-close-button="false"
      class="sm:max-w-105"
      @escape-key-down.prevent
      @pointer-down-outside.prevent
    >
      <DialogHeader>
        <div
          class="bg-primary/10 text-primary-text mb-1 flex size-10 items-center justify-center rounded-xl"
        >
          <QinIcon class="size-5" icon="lucide:refresh-cw" />
        </div>
        <DialogTitle>{{ $t('update.title') }}</DialogTitle>
        <DialogDescription>
          {{ $t('update.description') }}
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button variant="outline" @click="handleLater">
          {{ $t('update.later') }}
        </Button>
        <Button @click="handleRefresh">
          <QinIcon class="size-4" icon="lucide:rotate-cw" />
          {{ $t('update.refresh') }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
