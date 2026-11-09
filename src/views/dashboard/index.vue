<script setup lang="ts">
import { useNow } from '@vueuse/core';
import { computed, onMounted, ref } from 'vue';

import ConsoleAPI from '@/api/core/console';
import type {
  ConsoleOverview,
  ConsoleTrendDay,
  ConsoleTrends,
} from '@/api/core/console';
import { QinIcon } from '@/components/core/base';
import { AccessControl } from '@/components/core/base/access-control';
import { DataPanel } from '@/components/core/data-view';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAccess } from '@/composables/use-access';
import { $t } from '@/locales';
import { useSessionStore } from '@/store/modules/session';
import { useSettingStore } from '@/store/modules/setting';

defineOptions({ name: 'DashboardPage' });

const sessionStore = useSessionStore();
const settingStore = useSettingStore();
const { hasAccess } = useAccess();

// 页面长时间驻留时仍需跨午夜刷新日期；分钟级更新足以满足只展示日期的场景。
const now = useNow({ interval: 60_000 });
const formattedDate = computed(() =>
  new Intl.DateTimeFormat(settingStore.preferences.app.locale, {
    dateStyle: 'full',
    timeZone: settingStore.preferences.app.timezone,
  }).format(now.value),
);

/** 统计窗口候选值；后端会把越界值收敛到 1–90 天。 */
const WINDOW_OPTIONS = [7, 30, 90] as const;
const canViewConsole = computed(() =>
  hasAccess({ codes: ['sys:console:view'] }),
);

const windowDays = ref<number>(7);
const loading = ref(false);
const overview = ref<ConsoleOverview>();
const trends = ref<ConsoleTrends>();

function formatNumber(value?: number): string {
  return new Intl.NumberFormat(settingStore.preferences.app.locale).format(
    value ?? 0,
  );
}

function formatPercent(value?: number): string {
  if (value === undefined || Number.isNaN(value)) return '—';
  return `${value.toFixed(1)}%`;
}

/** Unix 秒转本地日期时间；0 表示「从未发生」，不能渲染成 1970 年。 */
function formatUnix(value?: number): string {
  if (!value) return '—';
  const date = new Date(value * 1000);
  if (Number.isNaN(date.getTime())) return '—';
  const pad = (input: number): string => String(input).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** 窗口内新增用户的环比方向，0 视为持平。 */
const growthTone = computed<'up' | 'down' | 'flat'>(() => {
  const rate = overview.value?.users.growthRate ?? 0;
  if (rate > 0) return 'up';
  if (rate < 0) return 'down';
  return 'flat';
});

const overviewCards = computed(() => {
  const data = overview.value;
  if (!data) return [];
  const numberFormat = new Intl.NumberFormat(
    settingStore.preferences.app.locale,
  );
  return [
    {
      key: 'users',
      icon: 'lucide:users-round',
      label: $t('dashboard.stats.users'),
      value: numberFormat.format(data.users.total),
      hint: $t('dashboard.stats.usersHint', {
        enabled: numberFormat.format(data.users.enabled),
        disabled: numberFormat.format(data.users.disabled),
      }),
    },
    {
      key: 'newUsers',
      icon: 'lucide:user-plus',
      label: $t('dashboard.stats.newUsers'),
      value: numberFormat.format(data.users.newInWindow),
      hint: $t('dashboard.stats.newUsersHint', {
        previous: numberFormat.format(data.users.newPrevious),
        rate: formatPercent(data.users.growthRate),
      }),
      tone: growthTone.value,
    },
    {
      key: 'signIns',
      icon: 'lucide:log-in',
      label: $t('dashboard.stats.signIns'),
      value: numberFormat.format(data.signIns.successInWindow),
      hint: $t('dashboard.stats.signInsHint', {
        failed: numberFormat.format(data.signIns.failureInWindow),
        unique: numberFormat.format(data.signIns.uniqueUsersInWindow),
      }),
    },
    {
      key: 'operations',
      icon: 'lucide:activity',
      label: $t('dashboard.stats.operations'),
      value: numberFormat.format(data.operations.inWindow),
      hint: $t('dashboard.stats.operationsHint', {
        previous: numberFormat.format(data.operations.previous),
      }),
    },
    {
      key: 'notices',
      icon: 'lucide:megaphone',
      label: $t('dashboard.stats.notices'),
      value: numberFormat.format(data.notices.published),
      hint: $t('dashboard.stats.noticesHint', {
        total: numberFormat.format(data.notices.total),
        rate: formatPercent(data.notices.readRate),
      }),
    },
    {
      key: 'online',
      icon: 'lucide:radio',
      label: $t('dashboard.stats.online'),
      value: numberFormat.format(data.system.onlineSessions),
      hint: $t('dashboard.stats.onlineHint', {
        users: numberFormat.format(data.system.onlineUsers),
      }),
    },
  ];
});

/** 趋势图的绘制参数；SVG 使用固定 viewBox，宽度自适应。 */
const CHART = { width: 600, height: 170, paddingX: 28, paddingY: 18 };

const trendSeries = [
  {
    key: 'operations',
    color: '#2563eb',
    labelKey: 'dashboard.trends.operations',
  },
  {
    key: 'signInSuccess',
    color: '#16a34a',
    labelKey: 'dashboard.trends.signIns',
  },
  { key: 'newUsers', color: '#f59e0b', labelKey: 'dashboard.trends.newUsers' },
] as const;

const trendDays = computed<ConsoleTrendDay[]>(() => trends.value?.days ?? []);

const trendMax = computed(() => {
  const values = trendDays.value.flatMap((day) => [
    day.operations,
    day.signInSuccess,
    day.newUsers,
  ]);
  return Math.max(1, ...values);
});

function trendPoints(key: (typeof trendSeries)[number]['key']): string {
  const days = trendDays.value;
  if (days.length === 0) return '';
  const usableWidth = CHART.width - CHART.paddingX * 2;
  const usableHeight = CHART.height - CHART.paddingY * 2;
  const step = days.length > 1 ? usableWidth / (days.length - 1) : 0;
  return days
    .map((day, index) => {
      const x = CHART.paddingX + step * index;
      const y =
        CHART.height -
        CHART.paddingY -
        (day[key] / trendMax.value) * usableHeight;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

/** X 轴只显示首、中、末三个日期，避免 90 天窗口把标签挤在一起。 */
const trendAxisLabels = computed(() => {
  const days = trendDays.value;
  if (days.length === 0) return [];
  const indexes = [
    ...new Set([0, Math.floor((days.length - 1) / 2), days.length - 1]),
  ];
  return indexes.map((index) => ({
    date: days[index]?.date ?? '',
    index,
  }));
});

const topModules = computed(() => overview.value?.operations.topModules ?? []);

async function loadConsole(): Promise<void> {
  if (!canViewConsole.value) return;
  loading.value = true;
  try {
    const [overviewResult, trendsResult] = await Promise.all([
      ConsoleAPI.getOverviewApi({ days: windowDays.value }),
      ConsoleAPI.getTrendsApi({ days: windowDays.value }),
    ]);
    overview.value = overviewResult;
    trends.value = trendsResult;
  } catch {
    // 请求拦截器已经统一提示错误；保留上一次成功的数据，避免整页闪烁。
  } finally {
    loading.value = false;
  }
}

function changeWindow(value: unknown): void {
  windowDays.value = Number(value ?? 0);
  void loadConsole();
}

onMounted(() => {
  void loadConsole();
});
</script>

<template>
  <section class="mx-auto max-w-7xl space-y-5">
    <div
      class="border-border bg-card overflow-hidden rounded-2xl border shadow-sm"
    >
      <div class="grid gap-8 p-7 md:grid-cols-[1fr_auto] md:p-10">
        <div class="space-y-4">
          <div>
            <h1 class="text-3xl font-semibold tracking-tight">
              {{ $t('dashboard.welcome', { name: sessionStore.displayName }) }}
            </h1>
            <p class="text-muted-foreground mt-2 max-w-2xl text-sm leading-6">
              {{ formattedDate }}
            </p>
          </div>
        </div>
        <div
          class="bg-primary/10 text-primary hidden size-32 place-items-center rounded-3xl md:grid"
        >
          <QinIcon class="size-14" icon="lucide:sparkles" />
        </div>
      </div>
    </div>

    <!-- 统计区只对持有 sys:console:view 的账号请求，避免无权限账号看到 403 提示。 -->
    <AccessControl :codes="['sys:console:view']">
      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h2 class="text-lg font-semibold tracking-tight">
            {{ $t('dashboard.stats.title') }}
          </h2>
          <div class="flex items-center gap-2">
            <span class="text-muted-foreground text-xs">
              {{ $t('dashboard.stats.window') }}
            </span>
            <Select
              :model-value="String(windowDays)"
              @update:model-value="changeWindow"
            >
              <SelectTrigger class="h-8 w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem
                  v-for="option in WINDOW_OPTIONS"
                  :key="option"
                  :value="String(option)"
                >
                  {{ $t('dashboard.stats.days', { days: option }) }}
                </SelectItem>
              </SelectContent>
            </Select>
            <button
              :aria-label="$t('dashboard.stats.refresh')"
              class="text-muted-foreground hover:text-foreground inline-flex size-8 items-center justify-center rounded-md border"
              :disabled="loading"
              type="button"
              @click="loadConsole"
            >
              <QinIcon
                class="size-4"
                :class="{ 'animate-spin': loading }"
                icon="lucide:refresh-cw"
              />
            </button>
          </div>
        </div>

        <div
          v-if="overview"
          class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6"
        >
          <DataPanel v-for="card in overviewCards" :key="card.key">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <p class="text-muted-foreground text-xs">{{ card.label }}</p>
                <p class="mt-2 text-2xl font-semibold tabular-nums">
                  {{ card.value }}
                </p>
                <p class="text-muted-foreground mt-1 truncate text-xs">
                  {{ card.hint }}
                </p>
              </div>
              <span
                class="bg-primary/10 text-primary grid size-9 shrink-0 place-items-center rounded-lg"
              >
                <QinIcon class="size-4" :icon="card.icon" />
              </span>
            </div>
          </DataPanel>
        </div>
        <p v-else class="text-muted-foreground py-6 text-sm">
          {{
            loading
              ? $t('dashboard.stats.loading')
              : $t('dashboard.stats.empty')
          }}
        </p>

        <div class="grid gap-4 lg:grid-cols-3">
          <DataPanel class="lg:col-span-2">
            <div class="flex items-center justify-between gap-3">
              <h3 class="text-sm font-semibold">
                {{ $t('dashboard.trends.title') }}
              </h3>
              <span class="text-muted-foreground text-xs">
                {{
                  trends
                    ? $t('dashboard.trends.window', { days: trends.windowDays })
                    : ''
                }}
              </span>
            </div>

            <div v-if="trendDays.length > 0" class="mt-3">
              <svg
                :aria-label="$t('dashboard.trends.title')"
                :viewBox="`0 0 ${CHART.width} ${CHART.height}`"
                class="h-44 w-full"
                preserveAspectRatio="none"
                role="img"
              >
                <line
                  v-for="ratio in [0, 0.25, 0.5, 0.75, 1]"
                  :key="ratio"
                  :x1="CHART.paddingX"
                  :x2="CHART.width - CHART.paddingX"
                  :y1="
                    CHART.paddingY + (CHART.height - CHART.paddingY * 2) * ratio
                  "
                  :y2="
                    CHART.paddingY + (CHART.height - CHART.paddingY * 2) * ratio
                  "
                  class="stroke-border"
                  stroke-dasharray="3 4"
                  stroke-width="1"
                />
                <polyline
                  v-for="series in trendSeries"
                  :key="series.key"
                  fill="none"
                  :points="trendPoints(series.key)"
                  :stroke="series.color"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  vector-effect="non-scaling-stroke"
                />
              </svg>
              <div
                class="text-muted-foreground mt-1 flex justify-between text-xs"
              >
                <span v-for="label in trendAxisLabels" :key="label.index">
                  {{ label.date }}
                </span>
              </div>
              <div class="mt-3 flex flex-wrap items-center gap-4 text-xs">
                <span
                  v-for="series in trendSeries"
                  :key="series.key"
                  class="text-muted-foreground inline-flex items-center gap-1.5"
                >
                  <span
                    class="size-2 rounded-full"
                    :style="{ backgroundColor: series.color }"
                  />
                  {{ $t(series.labelKey) }}
                </span>
                <span class="text-muted-foreground ml-auto">
                  {{
                    $t('dashboard.trends.max', { max: formatNumber(trendMax) })
                  }}
                </span>
              </div>
            </div>
            <p v-else class="text-muted-foreground py-8 text-sm">
              {{ $t('dashboard.trends.empty') }}
            </p>
          </DataPanel>

          <div class="space-y-4">
            <DataPanel v-if="overview">
              <h3 class="text-sm font-semibold">
                {{ $t('dashboard.system.title') }}
              </h3>
              <dl class="mt-3 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt class="text-muted-foreground text-xs">
                    {{ $t('dashboard.system.roles') }}
                  </dt>
                  <dd class="mt-1 font-semibold tabular-nums">
                    {{ formatNumber(overview.system.roles) }}
                  </dd>
                </div>
                <div>
                  <dt class="text-muted-foreground text-xs">
                    {{ $t('dashboard.system.permissions') }}
                  </dt>
                  <dd class="mt-1 font-semibold tabular-nums">
                    {{ formatNumber(overview.system.permissions) }}
                  </dd>
                </div>
                <div>
                  <dt class="text-muted-foreground text-xs">
                    {{ $t('dashboard.system.menus') }}
                  </dt>
                  <dd class="mt-1 font-semibold tabular-nums">
                    {{ formatNumber(overview.system.menus) }}
                  </dd>
                </div>
                <div>
                  <dt class="text-muted-foreground text-xs">
                    {{ $t('dashboard.system.departments') }}
                  </dt>
                  <dd class="mt-1 font-semibold tabular-nums">
                    {{ formatNumber(overview.system.departments) }}
                  </dd>
                </div>
                <div class="col-span-2">
                  <dt class="text-muted-foreground text-xs">
                    {{ $t('dashboard.system.lastSignIn') }}
                  </dt>
                  <dd class="mt-1 tabular-nums">
                    {{ formatUnix(overview.signIns.lastSuccessAt) }}
                  </dd>
                </div>
              </dl>
            </DataPanel>

            <DataPanel v-if="overview">
              <h3 class="text-sm font-semibold">
                {{ $t('dashboard.modules.title') }}
              </h3>
              <ul v-if="topModules.length > 0" class="mt-3 space-y-2 text-sm">
                <li
                  v-for="module in topModules"
                  :key="module.module"
                  class="flex items-center justify-between gap-3"
                >
                  <span class="truncate font-mono text-xs">
                    {{ module.module }}
                  </span>
                  <span class="text-muted-foreground tabular-nums">
                    {{ formatNumber(module.total) }}
                  </span>
                </li>
              </ul>
              <p v-else class="text-muted-foreground mt-3 text-xs">
                {{ $t('dashboard.modules.empty') }}
              </p>
            </DataPanel>
          </div>
        </div>
      </div>
    </AccessControl>
  </section>
</template>
