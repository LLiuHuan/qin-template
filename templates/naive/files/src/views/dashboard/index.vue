<script setup lang="ts">
import {
  NButton,
  NCard,
  NList,
  NListItem,
  NStatistic,
  NTag,
  NText,
  NThing,
} from 'naive-ui';
import { computed } from 'vue';
import { useRouter } from 'vue-router';

import { $t } from '@/locales';
import { useSessionStore } from '@/store/modules/session';

defineOptions({ name: 'DashboardPage' });

type ActivityTagType = 'success' | 'info' | 'warning' | 'error';

interface ActivityRecord {
  key: string;
  title: string;
  tag: string;
  time: string;
  type: ActivityTagType;
}

const userStore = useSessionStore();
const router = useRouter();

const kpis = computed(() => [
  {
    key: 'visits',
    label: $t('dashboard.kpi.visits'),
    hint: $t('dashboard.kpi.visitsHint'),
    value: '1,286',
  },
  {
    key: 'newUsers',
    label: $t('dashboard.kpi.newUsers'),
    hint: $t('dashboard.kpi.newUsersHint'),
    value: '56',
  },
  {
    key: 'todos',
    label: $t('dashboard.kpi.todos'),
    hint: $t('dashboard.kpi.todosHint'),
    value: '8',
  },
  {
    key: 'messages',
    label: $t('dashboard.kpi.messages'),
    hint: $t('dashboard.kpi.messagesHint'),
    value: '23',
  },
]);

const activities = computed<ActivityRecord[]>(() => [
  {
    key: 'config',
    title: $t('dashboard.activity.items.config'),
    tag: $t('dashboard.activity.tags.success'),
    time: $t('dashboard.activity.items.configTime'),
    type: 'success',
  },
  {
    key: 'register',
    title: $t('dashboard.activity.items.register'),
    tag: $t('dashboard.activity.tags.info'),
    time: $t('dashboard.activity.items.registerTime'),
    type: 'info',
  },
  {
    key: 'backup',
    title: $t('dashboard.activity.items.backup'),
    tag: $t('dashboard.activity.tags.success'),
    time: $t('dashboard.activity.items.backupTime'),
    type: 'success',
  },
  {
    key: 'alerts',
    title: $t('dashboard.activity.items.alerts'),
    tag: $t('dashboard.activity.tags.warning'),
    time: $t('dashboard.activity.items.alertsTime'),
    type: 'warning',
  },
]);

function goDemo(): void {
  void router.push({ name: 'DemoComponents' });
}

function goProfile(): void {
  void router.push({ name: 'AccountProfile' });
}
</script>

<template>
  <section class="mx-auto max-w-7xl space-y-5">
    <NCard>
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="space-y-2">
          <h1 class="text-3xl font-semibold tracking-tight">
            {{
              $t('dashboard.welcome', {
                name: userStore.user?.name ?? '',
              })
            }}
          </h1>
          <NText class="block text-sm leading-6" depth="3">
            {{ $t('dashboard.subtitle') }}
          </NText>
        </div>
        <NTag type="primary" :bordered="false" size="small">
          {{ $t('dashboard.environment') }}
        </NTag>
      </div>
    </NCard>

    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <NCard
        v-for="item in kpis"
        :key="item.key"
        size="small"
        :title="item.label"
      >
        <NStatistic :value="item.value" tabular-nums />
        <NText class="mt-2 block text-xs leading-5" depth="3">
          {{ item.hint }}
        </NText>
      </NCard>
    </div>

    <div class="grid gap-4 lg:grid-cols-[2fr_1fr]">
      <NCard :title="$t('dashboard.quickStart.title')">
        <NText class="block text-sm leading-6" depth="3">
          {{ $t('dashboard.quickStart.description') }}
        </NText>
        <div class="mt-4 flex flex-wrap items-center gap-3">
          <NButton type="primary" @click="goDemo">
            {{ $t('dashboard.quickStart.demo') }}
          </NButton>
          <NButton secondary @click="goProfile">
            {{ $t('dashboard.quickStart.profile') }}
          </NButton>
        </div>
      </NCard>

      <NCard :title="$t('dashboard.activity.title')">
        <NList>
          <NListItem v-for="item in activities" :key="item.key">
            <NThing :title="item.title">
              <template #description>
                <div class="flex flex-wrap items-center gap-2">
                  <NTag :type="item.type" size="small" :bordered="false">
                    {{ item.tag }}
                  </NTag>
                  <NText class="text-xs" depth="3">{{ item.time }}</NText>
                </div>
              </template>
            </NThing>
          </NListItem>
        </NList>
      </NCard>
    </div>
  </section>
</template>
