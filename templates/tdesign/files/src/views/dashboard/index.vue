<!--
  工作台（tdesign-vue-next 版）

  静态示例页：KPI、快速开始与最近动态全部是本地写死的数据，不请求任何接口，
  也不依赖权限码。控件只来自 tdesign-vue-next（Card / Statistic / Tag / Button），
  布局与间距用 Tailwind utility 与设计 token，外观交给 TDesign 自身。
-->
<script setup lang="ts">
import { Button, Card, Statistic, Tag } from 'tdesign-vue-next';
import { computed } from 'vue';
import { useRouter } from 'vue-router';

import { QinIcon } from '@/components/core/base';
import { $t } from '@/locales';
import { useSessionStore } from '@/store/modules/session';

defineOptions({ name: 'DashboardPage' });

type KpiIcon =
  | 'lucide:eye'
  | 'lucide:user-plus'
  | 'lucide:list-checks'
  | 'lucide:mail';

type ActivityTheme = 'success' | 'primary' | 'warning';

interface KpiItem {
  key: string;
  label: string;
  hint: string;
  icon: KpiIcon;
  value: number;
}

interface ActivityRecord {
  key: string;
  title: string;
  tag: string;
  time: string;
  theme: ActivityTheme;
}

const userStore = useSessionStore();
const router = useRouter();

const kpis = computed<KpiItem[]>(() => [
  {
    key: 'visits',
    label: $t('dashboard.kpi.visits'),
    hint: $t('dashboard.kpi.visitsHint'),
    icon: 'lucide:eye',
    value: 1286,
  },
  {
    key: 'newUsers',
    label: $t('dashboard.kpi.newUsers'),
    hint: $t('dashboard.kpi.newUsersHint'),
    icon: 'lucide:user-plus',
    value: 56,
  },
  {
    key: 'todos',
    label: $t('dashboard.kpi.todos'),
    hint: $t('dashboard.kpi.todosHint'),
    icon: 'lucide:list-checks',
    value: 8,
  },
  {
    key: 'messages',
    label: $t('dashboard.kpi.messages'),
    hint: $t('dashboard.kpi.messagesHint'),
    icon: 'lucide:mail',
    value: 23,
  },
]);

const activities = computed<ActivityRecord[]>(() => [
  {
    key: 'config',
    title: $t('dashboard.activity.items.config'),
    tag: $t('dashboard.activity.tags.success'),
    time: $t('dashboard.activity.items.configTime'),
    theme: 'success',
  },
  {
    key: 'register',
    title: $t('dashboard.activity.items.register'),
    tag: $t('dashboard.activity.tags.info'),
    time: $t('dashboard.activity.items.registerTime'),
    theme: 'primary',
  },
  {
    key: 'backup',
    title: $t('dashboard.activity.items.backup'),
    tag: $t('dashboard.activity.tags.success'),
    time: $t('dashboard.activity.items.backupTime'),
    theme: 'success',
  },
  {
    key: 'alerts',
    title: $t('dashboard.activity.items.alerts'),
    tag: $t('dashboard.activity.tags.warning'),
    time: $t('dashboard.activity.items.alertsTime'),
    theme: 'warning',
  },
]);

/** 快速开始只做站内跳转，不触发任何数据加载。 */
function goDemo(): void {
  void router.push({ name: 'DemoComponents' });
}

function goProfile(): void {
  void router.push({ name: 'AccountProfile' });
}
</script>

<template>
  <section class="mx-auto max-w-7xl space-y-5">
    <Card>
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="space-y-2">
          <h1 class="text-3xl font-semibold tracking-tight">
            {{
              $t('dashboard.welcome', {
                name: userStore.user?.name ?? '',
              })
            }}
          </h1>
          <p class="text-muted-foreground block max-w-2xl text-sm leading-6">
            {{ $t('dashboard.subtitle') }}
          </p>
        </div>
        <Tag size="small" theme="primary" variant="light">
          {{ $t('dashboard.environment') }}
        </Tag>
      </div>
    </Card>

    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Card
        v-for="item in kpis"
        :key="item.key"
        size="small"
        :title="item.label"
      >
        <Statistic :value="item.value">
          <template #prefix>
            <QinIcon class="text-primary-text size-4" :icon="item.icon" />
          </template>
        </Statistic>
        <p class="text-muted-foreground mt-2 block text-xs leading-5">
          {{ item.hint }}
        </p>
      </Card>
    </div>

    <div class="grid gap-4 lg:grid-cols-[2fr_1fr]">
      <Card :title="$t('dashboard.quickStart.title')">
        <p class="text-muted-foreground block text-sm leading-6">
          {{ $t('dashboard.quickStart.description') }}
        </p>
        <div class="mt-4 flex flex-wrap items-center gap-3">
          <Button theme="primary" @click="goDemo">
            <template #icon>
              <QinIcon class="size-4" icon="lucide:layout-grid" />
            </template>
            {{ $t('dashboard.quickStart.demo') }}
          </Button>
          <Button variant="outline" @click="goProfile">
            <template #icon>
              <QinIcon class="size-4" icon="lucide:user-round" />
            </template>
            {{ $t('dashboard.quickStart.profile') }}
          </Button>
        </div>
      </Card>

      <Card :title="$t('dashboard.activity.title')">
        <ul class="space-y-3.5">
          <li
            v-for="item in activities"
            :key="item.key"
            class="flex flex-wrap items-center justify-between gap-2"
          >
            <p class="min-w-0 flex-1 text-sm leading-5">{{ item.title }}</p>
            <div class="flex shrink-0 items-center gap-2">
              <Tag :theme="item.theme" size="small" variant="light">
                {{ item.tag }}
              </Tag>
              <span class="text-muted-foreground text-xs">{{ item.time }}</span>
            </div>
          </li>
        </ul>
      </Card>
    </div>
  </section>
</template>
