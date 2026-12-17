<!--
  工作台（antdv-next 版，静态示例）

  页面只使用 antdv-next 自己的组件：Card / Row / Col / Statistic / Tag。
  主题与语言由 App.vue 的 ConfigProvider 统一提供，这里不再包一层 ConfigProvider，
  也没有 app.use() 全局注册，所以所有组件都必须显式命名导入。
  布局与间距沿用 Tailwind utility，不覆盖 antdv-next 的内部类名（无 !important、无 :deep）。

  这是生成器的最小示例页：所有数字与动态都是静态内容，不请求任何接口。
  接入业务时把 kpis / quickSteps / activities 换成自己的数据源即可。
-->
<script setup lang="ts">
import { Card, Col, Row, Statistic, Tag } from 'antdv-next';

import { useSessionStore } from '@/store/modules/session';

defineOptions({ name: 'DashboardPage' });

/**
 * 页面沿用现有会话 Store 的命名：模板里的表达式保持 userStore.user?.name，
 * 避免为了一个别名再复制一份用户状态。
 */
const userStore = useSessionStore();

/// antdv-next 的 Statistic 只负责渲染，数字写好即可；文案 key 放在模板里保证跟随语言切换。
interface KpiCard {
  hintKey: string;
  key: string;
  precision?: number;
  prefix?: string;
  suffix?: string;
  titleKey: string;
  value: number;
}

const kpis: KpiCard[] = [
  {
    hintKey: 'dashboard.kpi.ordersHint',
    key: 'orders',
    titleKey: 'dashboard.kpi.orders',
    value: 1_286,
  },
  {
    hintKey: 'dashboard.kpi.revenueHint',
    key: 'revenue',
    prefix: '¥',
    titleKey: 'dashboard.kpi.revenue',
    value: 86_420,
  },
  {
    hintKey: 'dashboard.kpi.usersHint',
    key: 'users',
    titleKey: 'dashboard.kpi.users',
    value: 328,
  },
  {
    hintKey: 'dashboard.kpi.conversionHint',
    key: 'conversion',
    precision: 1,
    suffix: '%',
    titleKey: 'dashboard.kpi.conversion',
    value: 12.6,
  },
];

const quickSteps = [
  {
    descriptionKey: 'dashboard.quickStart.stepApiDescription',
    key: 'api',
    titleKey: 'dashboard.quickStart.stepApiTitle',
  },
  {
    descriptionKey: 'dashboard.quickStart.stepThemeDescription',
    key: 'theme',
    titleKey: 'dashboard.quickStart.stepThemeTitle',
  },
  {
    descriptionKey: 'dashboard.quickStart.stepComponentDescription',
    key: 'component',
    titleKey: 'dashboard.quickStart.stepComponentTitle',
  },
] as const;

/// 动态条目的 time 故意写成字符串：示例数据不需要跨时区换算，接入接口后再格式化。
const activities = [
  {
    color: 'green',
    descriptionKey: 'dashboard.activity.item1Description',
    key: 'login',
    tagKey: 'dashboard.activity.tagLogin',
    time: '09:24',
    titleKey: 'dashboard.activity.item1Title',
  },
  {
    color: 'blue',
    descriptionKey: 'dashboard.activity.item2Description',
    key: 'user',
    tagKey: 'dashboard.activity.tagUser',
    time: '10:05',
    titleKey: 'dashboard.activity.item2Title',
  },
  {
    color: 'orange',
    descriptionKey: 'dashboard.activity.item3Description',
    key: 'setting',
    tagKey: 'dashboard.activity.tagSetting',
    time: '11:38',
    titleKey: 'dashboard.activity.item3Title',
  },
  {
    color: 'purple',
    descriptionKey: 'dashboard.activity.item4Description',
    key: 'deploy',
    tagKey: 'dashboard.activity.tagDeploy',
    time: '13:12',
    titleKey: 'dashboard.activity.item4Title',
  },
] as const;
</script>

<template>
  <section class="mx-auto max-w-7xl space-y-4">
    <!-- e2e 依赖 /欢迎.*用户/：欢迎语里的名字来自会话，保留原始表达式。 -->
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="text-2xl font-semibold tracking-tight">
          {{ $t('dashboard.welcome', { name: userStore.user?.name ?? '' }) }}
        </h1>
        <p class="text-muted-foreground mt-1 max-w-2xl text-sm leading-6">
          {{ $t('dashboard.intro') }}
        </p>
      </div>
      <Tag color="processing">{{ $t('dashboard.staticBadge') }}</Tag>
    </div>

    <!-- KPI：数字是写死的演示值，antdv-next 自己负责千分位与小数位。 -->
    <Row :gutter="[16, 16]">
      <Col v-for="item in kpis" :key="item.key" :sm="12" :xl="6">
        <Card class="h-full" size="small" :title="$t(item.titleKey)">
          <Statistic
            class="tabular-nums"
            :precision="item.precision"
            :prefix="item.prefix"
            :suffix="item.suffix"
            :value="item.value"
          />
          <p class="text-muted-foreground mt-2 text-xs leading-5">
            {{ $t(item.hintKey) }}
          </p>
        </Card>
      </Col>
    </Row>

    <div class="grid gap-4 lg:grid-cols-3">
      <Card class="lg:col-span-2" :title="$t('dashboard.quickStart.title')">
        <p class="text-muted-foreground text-xs leading-5">
          {{ $t('dashboard.quickStart.description') }}
        </p>
        <ol class="mt-4 space-y-4">
          <li
            v-for="(step, index) in quickSteps"
            :key="step.key"
            class="flex items-start gap-3"
          >
            <span
              class="bg-primary/10 text-primary-text grid size-6 shrink-0 place-items-center rounded-full text-xs font-medium"
            >
              {{ index + 1 }}
            </span>
            <div class="min-w-0">
              <p class="text-sm font-medium">{{ $t(step.titleKey) }}</p>
              <p class="text-muted-foreground mt-1 text-xs leading-5">
                {{ $t(step.descriptionKey) }}
              </p>
            </div>
          </li>
        </ol>
      </Card>

      <Card :title="$t('dashboard.activity.title')">
        <p class="text-muted-foreground text-xs leading-5">
          {{ $t('dashboard.activity.description') }}
        </p>
        <ul class="mt-4 space-y-4">
          <li
            v-for="item in activities"
            :key="item.key"
            class="flex items-start justify-between gap-3"
          >
            <div class="min-w-0">
              <p class="truncate text-sm font-medium">
                {{ $t(item.titleKey) }}
              </p>
              <p class="text-muted-foreground mt-1 text-xs leading-5">
                {{ $t(item.descriptionKey) }}
              </p>
            </div>
            <div class="shrink-0 text-right">
              <Tag :color="item.color">{{ $t(item.tagKey) }}</Tag>
              <p class="text-muted-foreground mt-1 text-xs tabular-nums">
                {{ item.time }}
              </p>
            </div>
          </li>
        </ul>
      </Card>
    </div>
  </section>
</template>
