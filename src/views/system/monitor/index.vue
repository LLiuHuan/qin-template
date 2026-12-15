<script setup lang="ts">
import {
  computed,
  onActivated,
  onDeactivated,
  onMounted,
  onUnmounted,
  ref,
  watch,
} from 'vue';

import MonitorAPI from '@/api/core/monitor';
import type { MonitorHostSnapshot } from '@/api/core/monitor';
import { QinIcon } from '@/components/core/base';
import { AccessControl } from '@/components/core/base/access-control';
import { DataPanel } from '@/components/core/data-view';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';

defineOptions({ name: 'SystemMonitorPage' });

/** 单行指标：只存语言键，模板里再交给 $t，避免切换语言后不刷新。 */
interface DetailRow {
  labelKey: string;
  value: string;
}

const EMPTY = '—';
const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB'] as const;

const snapshot = ref<MonitorHostSnapshot>();
const loading = ref(false);
const lite = ref(false);
const autoRefresh = ref(true);
const intervalSeconds = ref('15');

let refreshTimer: ReturnType<typeof setInterval> | undefined;
/**
 * 页面是否处于激活状态。
 *
 * 系统页默认进 KeepAlive，离开页签后组件不会卸载；如果只靠 `onUnmounted` 停表，
 * 后台页签会一直按 15s 打接口。这里用 `onActivated/onDeactivated` 管理，
 * 并在浏览器标签隐藏（`visibilitychange`）时一并暂停。
 */
let pageActive = true;
/** 轻量模式在请求在途时被切换，等当前请求结束后再补采一次。 */
let liteChangePending = false;

const cpu = computed(() => snapshot.value?.cpu);
const memory = computed(() => snapshot.value?.memory);
const runtime = computed(() => snapshot.value?.runtime);
const disks = computed(() => snapshot.value?.disks ?? []);
const warnings = computed(() => snapshot.value?.warnings ?? []);

const panelDescription = computed(() =>
  snapshot.value
    ? $t('systemMonitor.collectedAt', {
        time: formatUnixSeconds(snapshot.value.collectedAt),
      })
    : $t('systemMonitor.description'),
);

const hostRows = computed<DetailRow[]>(() => {
  const host = snapshot.value?.host;
  if (!host) return [];
  return [
    { labelKey: 'systemMonitor.hostname', value: host.hostname || EMPTY },
    { labelKey: 'systemMonitor.platform', value: host.platform || EMPTY },
    {
      labelKey: 'systemMonitor.platformVersion',
      value: host.platformVer || EMPTY,
    },
    { labelKey: 'systemMonitor.kernelArch', value: host.kernelArch || EMPTY },
    {
      labelKey: 'systemMonitor.kernelVersion',
      value: host.kernelVer || EMPTY,
    },
    {
      labelKey: 'systemMonitor.bootTime',
      value: formatUnixSeconds(host.bootTime),
    },
    {
      labelKey: 'systemMonitor.uptime',
      value: formatUptime(host.uptimeSecond),
    },
  ];
});

const runtimeRows = computed<DetailRow[]>(() => {
  const value = runtime.value;
  if (!value) return [];
  return [
    { labelKey: 'systemMonitor.goVersion', value: value.goVersion || EMPTY },
    { labelKey: 'systemMonitor.goroutines', value: String(value.goroutines) },
    {
      labelKey: 'systemMonitor.heapAlloc',
      value: formatBytes(value.heapAlloc),
    },
    { labelKey: 'systemMonitor.heapSys', value: formatBytes(value.heapSys) },
    { labelKey: 'systemMonitor.processSys', value: formatBytes(value.sys) },
    { labelKey: 'systemMonitor.numGC', value: String(value.numGC) },
    {
      labelKey: 'systemMonitor.liveObjects',
      value: String(value.liveObjects),
    },
    {
      labelKey: 'systemMonitor.processStart',
      value: formatUnixSeconds(value.processStart),
    },
  ];
});

/** 交换分区没有独立使用率字段，这里按总量自行换算；无 swap 时显示 0。 */
const swapPercent = computed(() => {
  const value = memory.value;
  if (!value || !value.swapTotal) return 0;
  return (value.swapUsed / value.swapTotal) * 100;
});

/** 后端时间字段一律是 Unix 秒，这里按偏好时区展示。 */
function formatUnixSeconds(value?: number): string {
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds <= 0) return EMPTY;
  return formatDateTime(seconds * 1000, {
    fallback: EMPTY,
    withSeconds: true,
  });
}

/** 运行时长只保留两个量级，避免出现「3 天 4 小时 5 分 6 秒」这种噪声。 */
function formatUptime(totalSeconds?: number): string {
  const seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  if (days > 0) {
    return `${$t('systemMonitor.durationDay', { n: days })} ${$t(
      'systemMonitor.durationHour',
      { n: hours },
    )}`;
  }
  if (hours > 0) {
    return `${$t('systemMonitor.durationHour', { n: hours })} ${$t(
      'systemMonitor.durationMinute',
      { n: minutes },
    )}`;
  }
  if (minutes > 0) {
    return `${$t('systemMonitor.durationMinute', { n: minutes })} ${$t(
      'systemMonitor.durationSecond',
      { n: rest },
    )}`;
  }
  return $t('systemMonitor.durationSecond', { n: rest });
}

/** 字节数统一用 1024 进制并保留一位小数，单位本身属于技术符号不做翻译。 */
function formatBytes(value?: number): string {
  const bytes = Number(value);
  if (!Number.isFinite(bytes)) return EMPTY;
  if (bytes <= 0) return `0.0 ${BYTE_UNITS[0]}`;
  let size = bytes;
  let unit = 0;
  while (size >= 1024 && unit < BYTE_UNITS.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return `${size.toFixed(1)} ${BYTE_UNITS[unit]}`;
}

function formatPercent(value?: number): string {
  const percent = Number(value);
  if (!Number.isFinite(percent)) return EMPTY;
  return `${percent.toFixed(1)}%`;
}

/** 平均负载保留两位小数；缺失时退化为占位符而不是 NaN。 */
function formatLoad(value?: number): string {
  const load = Number(value);
  if (!Number.isFinite(load)) return EMPTY;
  return load.toFixed(2);
}

/** 进度条宽度必须收敛到 0–100，避免后端异常值把布局撑破。 */
function clampPercent(value?: number): number {
  const percent = Number(value);
  if (!Number.isFinite(percent)) return 0;
  return Math.min(100, Math.max(0, percent));
}

/** 用量越高进度条越醒目，阈值与常见监控面板保持一致。 */
function usageToneClass(value?: number): string {
  const percent = Number(value);
  if (percent >= 90) return 'bg-destructive';
  if (percent >= 75) return 'bg-amber-500';
  return 'bg-primary';
}

function stopTimer(): void {
  if (refreshTimer !== undefined) {
    clearInterval(refreshTimer);
    refreshTimer = undefined;
  }
}

function startTimer(): void {
  stopTimer();
  if (!autoRefresh.value || !pageActive) return;
  if (globalThis.document?.visibilityState === 'hidden') return;
  refreshTimer = setInterval(
    () => {
      void loadSnapshot();
    },
    Number(intervalSeconds.value) * 1000,
  );
}

/** 标签页重新可见时立刻补采一次，再恢复轮询，避免看到过期快照。 */
function handleVisibilityChange(): void {
  if (globalThis.document.visibilityState === 'visible') {
    if (pageActive && autoRefresh.value) void loadSnapshot();
    startTimer();
    return;
  }
  stopTimer();
}

/** 手动刷新与自动刷新共用同一入口，并跳过重叠请求避免旧快照覆盖新快照。 */
async function loadSnapshot(): Promise<void> {
  if (loading.value) return;
  loading.value = true;
  try {
    snapshot.value = await MonitorAPI.getHostSnapshotApi(lite.value);
  } catch {
    // 请求拦截器已经统一提示错误，保留上一次成功的快照。
  } finally {
    loading.value = false;
    if (liteChangePending) {
      liteChangePending = false;
      void loadSnapshot();
    }
  }
}

watch([autoRefresh, intervalSeconds], startTimer);

// 切换轻量模式后立刻按新口径重新采集，不需要用户再点一次刷新。
watch(lite, () => {
  if (loading.value) {
    liteChangePending = true;
    return;
  }
  void loadSnapshot();
});

onMounted(() => {
  void loadSnapshot();
  startTimer();
  globalThis.document?.addEventListener(
    'visibilitychange',
    handleVisibilityChange,
  );
});

onActivated(() => {
  pageActive = true;
  startTimer();
});

onDeactivated(() => {
  pageActive = false;
  stopTimer();
});

onUnmounted(() => {
  stopTimer();
  globalThis.document?.removeEventListener(
    'visibilitychange',
    handleVisibilityChange,
  );
});
</script>

<template>
  <div class="space-y-4">
    <DataPanel
      :description="panelDescription"
      :title="$t('systemMonitor.title')"
    >
      <template #actions>
        <AccessControl :codes="['sys:monitor:view']">
          <div class="flex flex-wrap items-center gap-3">
            <label class="flex items-center gap-2 text-sm">
              <Switch v-model="autoRefresh" />
              <span class="text-muted-foreground">
                {{ $t('systemMonitor.autoRefresh') }}
              </span>
            </label>
            <Select v-model="intervalSeconds" :disabled="!autoRefresh">
              <SelectTrigger
                :aria-label="$t('systemMonitor.interval')"
                class="h-8 w-24"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="15">
                  {{ $t('systemMonitor.interval15') }}
                </SelectItem>
                <SelectItem value="30">
                  {{ $t('systemMonitor.interval30') }}
                </SelectItem>
              </SelectContent>
            </Select>
            <label class="flex items-center gap-2 text-sm">
              <Switch v-model="lite" />
              <span class="text-muted-foreground">
                {{ $t('systemMonitor.lite') }}
              </span>
            </label>
            <Button
              :disabled="loading"
              type="button"
              variant="outline"
              @click="loadSnapshot"
            >
              <QinIcon class="size-4" icon="lucide:refresh-cw" />
              {{ $t('systemMonitor.refresh') }}
            </Button>
          </div>
        </AccessControl>
      </template>

      <div
        v-if="!snapshot"
        class="text-muted-foreground flex items-center gap-2 text-sm"
      >
        <QinIcon
          v-if="loading"
          class="size-4 animate-spin"
          icon="lucide:loader-circle"
        />
        {{ loading ? $t('systemMonitor.loading') : $t('systemMonitor.empty') }}
      </div>
      <p v-else class="text-muted-foreground text-xs leading-5">
        {{ $t('systemMonitor.liteHint') }}
      </p>
    </DataPanel>

    <div
      v-if="warnings.length > 0"
      class="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm"
    >
      <div class="flex items-start gap-2">
        <QinIcon
          class="mt-0.5 size-4 shrink-0 text-amber-600"
          icon="lucide:triangle-alert"
        />
        <div class="min-w-0 space-y-1">
          <p class="font-medium">
            {{ $t('systemMonitor.warnings', { count: warnings.length }) }}
          </p>
          <ul class="text-muted-foreground list-disc space-y-0.5 pl-4">
            <li v-for="warning in warnings" :key="warning" class="break-words">
              {{ warning }}
            </li>
          </ul>
        </div>
      </div>
    </div>

    <div v-if="snapshot" class="grid gap-4 xl:grid-cols-2">
      <DataPanel :title="$t('systemMonitor.host')">
        <dl class="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div
            v-for="row in hostRows"
            :key="row.labelKey"
            class="flex flex-col gap-0.5"
          >
            <dt class="text-muted-foreground">{{ $t(row.labelKey) }}</dt>
            <dd class="font-medium break-all">{{ row.value }}</dd>
          </div>
        </dl>
      </DataPanel>

      <DataPanel :title="$t('systemMonitor.cpu')">
        <div class="space-y-4">
          <div class="flex items-baseline justify-between gap-3 text-sm">
            <span class="text-muted-foreground shrink-0">
              {{ $t('systemMonitor.cpuModel') }}
            </span>
            <span
              class="truncate text-right font-medium"
              :title="cpu?.modelName || EMPTY"
            >
              {{ cpu?.modelName || EMPTY }}
            </span>
          </div>

          <div class="space-y-1.5">
            <div class="flex items-baseline justify-between gap-3 text-sm">
              <span class="text-muted-foreground">
                {{ $t('systemMonitor.usage') }}
              </span>
              <span class="font-medium tabular-nums">
                {{ formatPercent(cpu?.usedPercent) }}
              </span>
            </div>
            <div class="bg-muted h-2 w-full overflow-hidden rounded-full">
              <div
                class="h-full rounded-full transition-all duration-300"
                :class="usageToneClass(cpu?.usedPercent)"
                :style="{ width: `${clampPercent(cpu?.usedPercent)}%` }"
              />
            </div>
          </div>

          <dl class="grid grid-cols-2 gap-3 text-sm">
            <div class="flex flex-col gap-0.5">
              <dt class="text-muted-foreground">
                {{ $t('systemMonitor.physicalCores') }}
              </dt>
              <dd class="font-medium tabular-nums">
                {{ cpu?.cores ?? EMPTY }}
              </dd>
            </div>
            <div class="flex flex-col gap-0.5">
              <dt class="text-muted-foreground">
                {{ $t('systemMonitor.logicalCores') }}
              </dt>
              <dd class="font-medium tabular-nums">
                {{ cpu?.logical ?? EMPTY }}
              </dd>
            </div>
          </dl>

          <div class="space-y-1.5">
            <p class="text-muted-foreground text-sm">
              {{ $t('systemMonitor.load') }}
            </p>
            <dl class="grid grid-cols-3 gap-3 text-sm">
              <div class="flex flex-col gap-0.5">
                <dt class="text-muted-foreground text-xs">
                  {{ $t('systemMonitor.load1') }}
                </dt>
                <dd class="font-medium tabular-nums">
                  {{ formatLoad(cpu?.load1) }}
                </dd>
              </div>
              <div class="flex flex-col gap-0.5">
                <dt class="text-muted-foreground text-xs">
                  {{ $t('systemMonitor.load5') }}
                </dt>
                <dd class="font-medium tabular-nums">
                  {{ formatLoad(cpu?.load5) }}
                </dd>
              </div>
              <div class="flex flex-col gap-0.5">
                <dt class="text-muted-foreground text-xs">
                  {{ $t('systemMonitor.load15') }}
                </dt>
                <dd class="font-medium tabular-nums">
                  {{ formatLoad(cpu?.load15) }}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </DataPanel>

      <DataPanel :title="$t('systemMonitor.memory')">
        <div class="space-y-4">
          <div class="space-y-1.5">
            <div class="flex items-baseline justify-between gap-3 text-sm">
              <span class="text-muted-foreground">
                {{ $t('systemMonitor.usage') }}
              </span>
              <span class="font-medium tabular-nums">
                {{ formatPercent(memory?.usedPercent) }}
              </span>
            </div>
            <div class="bg-muted h-2 w-full overflow-hidden rounded-full">
              <div
                class="h-full rounded-full transition-all duration-300"
                :class="usageToneClass(memory?.usedPercent)"
                :style="{ width: `${clampPercent(memory?.usedPercent)}%` }"
              />
            </div>
          </div>

          <dl class="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
            <div class="flex flex-col gap-0.5">
              <dt class="text-muted-foreground">
                {{ $t('systemMonitor.memoryTotal') }}
              </dt>
              <dd class="font-medium tabular-nums">
                {{ formatBytes(memory?.total) }}
              </dd>
            </div>
            <div class="flex flex-col gap-0.5">
              <dt class="text-muted-foreground">
                {{ $t('systemMonitor.memoryUsed') }}
              </dt>
              <dd class="font-medium tabular-nums">
                {{ formatBytes(memory?.used) }}
              </dd>
            </div>
            <div class="flex flex-col gap-0.5">
              <dt class="text-muted-foreground">
                {{ $t('systemMonitor.memoryAvailable') }}
              </dt>
              <dd class="font-medium tabular-nums">
                {{ formatBytes(memory?.available) }}
              </dd>
            </div>
          </dl>

          <div class="space-y-1.5">
            <div class="flex items-baseline justify-between gap-3 text-sm">
              <span class="text-muted-foreground">
                {{ $t('systemMonitor.swap') }}
              </span>
              <span class="font-medium tabular-nums">
                {{ formatBytes(memory?.swapUsed) }} /
                {{ formatBytes(memory?.swapTotal) }}
              </span>
            </div>
            <div class="bg-muted h-1.5 w-full overflow-hidden rounded-full">
              <div
                class="h-full rounded-full transition-all duration-300"
                :class="usageToneClass(swapPercent)"
                :style="{ width: `${clampPercent(swapPercent)}%` }"
              />
            </div>
          </div>
        </div>
      </DataPanel>

      <DataPanel :title="$t('systemMonitor.runtime')">
        <dl class="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div
            v-for="row in runtimeRows"
            :key="row.labelKey"
            class="flex flex-col gap-0.5"
          >
            <dt class="text-muted-foreground">{{ $t(row.labelKey) }}</dt>
            <dd class="font-medium break-all tabular-nums">{{ row.value }}</dd>
          </div>
        </dl>
      </DataPanel>

      <DataPanel
        class="xl:col-span-2"
        :description="lite ? $t('systemMonitor.diskLiteSkipped') : ''"
        :padded="false"
        :title="$t('systemMonitor.disks')"
      >
        <div class="overflow-x-auto">
          <table
            class="w-full border-collapse text-sm"
            style="min-width: 46rem"
          >
            <thead class="bg-muted/40 text-muted-foreground text-left">
              <tr>
                <th class="px-4 py-2.5 font-medium">
                  {{ $t('systemMonitor.diskPath') }}
                </th>
                <th class="w-28 px-4 py-2.5 font-medium">
                  {{ $t('systemMonitor.diskFsType') }}
                </th>
                <th class="w-32 px-4 py-2.5 font-medium">
                  {{ $t('systemMonitor.diskTotal') }}
                </th>
                <th class="w-32 px-4 py-2.5 font-medium">
                  {{ $t('systemMonitor.diskUsed') }}
                </th>
                <th class="w-32 px-4 py-2.5 font-medium">
                  {{ $t('systemMonitor.diskFree') }}
                </th>
                <th class="w-56 px-4 py-2.5 font-medium">
                  {{ $t('systemMonitor.usage') }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="disks.length === 0">
                <td
                  class="text-muted-foreground px-4 py-10 text-center"
                  colspan="6"
                >
                  {{
                    lite
                      ? $t('systemMonitor.diskLiteSkipped')
                      : $t('systemMonitor.diskEmpty')
                  }}
                </td>
              </tr>
              <template v-else>
                <tr
                  v-for="disk in disks"
                  :key="disk.path"
                  class="border-border/60 hover:bg-muted/30 border-t transition-colors"
                >
                  <td class="px-4 py-2.5">
                    <code
                      class="bg-muted/60 text-foreground/80 rounded px-1.5 py-0.5 font-mono text-xs break-all"
                    >
                      {{ disk.path || EMPTY }}
                    </code>
                  </td>
                  <td class="text-muted-foreground px-4 py-2.5">
                    {{ disk.fsType || EMPTY }}
                  </td>
                  <td class="px-4 py-2.5 tabular-nums">
                    {{ formatBytes(disk.total) }}
                  </td>
                  <td class="px-4 py-2.5 tabular-nums">
                    {{ formatBytes(disk.used) }}
                  </td>
                  <td class="px-4 py-2.5 tabular-nums">
                    {{ formatBytes(disk.free) }}
                  </td>
                  <td class="px-4 py-2.5">
                    <div class="flex items-center gap-2">
                      <div
                        class="bg-muted h-1.5 w-24 shrink-0 overflow-hidden rounded-full"
                      >
                        <div
                          class="h-full rounded-full transition-all duration-300"
                          :class="usageToneClass(disk.usedPercent)"
                          :style="{
                            width: `${clampPercent(disk.usedPercent)}%`,
                          }"
                        />
                      </div>
                      <span class="text-muted-foreground text-xs tabular-nums">
                        {{ formatPercent(disk.usedPercent) }}
                      </span>
                    </div>
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>
      </DataPanel>
    </div>
  </div>
</template>
