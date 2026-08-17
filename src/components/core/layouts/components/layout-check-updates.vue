<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useEventListener, useIntervalFn } from '@vueuse/core';

import { QinIcon } from '@/components/core/base';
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
    interval: 1,
    url: import.meta.env.BASE_URL || '/',
  },
);

const open = ref(false);
let lastVersionTag = '';
let currentVersionTag = '';
let checking = false;
const { pause: stopPolling, resume: startPolling } = useIntervalFn(
  () => void checkForUpdates(),
  () => props.interval * 60_000,
  { immediate: false },
);

/** 本地开发环境不检查部署版本，避免 Vite 的响应头变化产生误提示。 */
function isLocalDevelopment() {
  return ['127.0.0.1', 'localhost'].includes(globalThis.location.hostname);
}

async function getVersionTag() {
  if (isLocalDevelopment()) return '';

  try {
    const response = await fetch(props.url, {
      cache: 'no-store',
      method: 'HEAD',
    });
    if (!response.ok) return '';
    return (
      response.headers.get('etag') ??
      response.headers.get('last-modified') ??
      ''
    );
  } catch {
    // 更新检查不应影响应用正常使用，网络错误留待下一轮轮询重试。
    return '';
  }
}

async function checkForUpdates() {
  if (checking || open.value) return;
  checking = true;
  try {
    const versionTag = await getVersionTag();
    if (!versionTag) return;

    // 首次请求只建立基线，不把正常打开应用误判为更新。
    if (!lastVersionTag) {
      lastVersionTag = versionTag;
      return;
    }
    if (lastVersionTag !== versionTag) {
      currentVersionTag = versionTag;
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
    props.interval <= 0 ||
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
  lastVersionTag = currentVersionTag;
  open.value = false;
  start();
}

function handleRefresh() {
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
    lastVersionTag = '';
    void checkForUpdates().finally(start);
  },
);

useEventListener(document, 'visibilitychange', handleVisibilityChange);
</script>

<template>
  <Dialog :open="open">
    <DialogContent
      :show-close-button="false"
      class="sm:max-w-[420px]"
      @escape-key-down.prevent
      @pointer-down-outside.prevent
    >
      <DialogHeader>
        <div
          class="bg-primary/10 text-primary mb-1 flex size-10 items-center justify-center rounded-xl"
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
