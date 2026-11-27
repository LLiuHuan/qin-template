<!--
  工作台

  element-plus 版静态示例：欢迎语里的用户名取自当前会话，4 个 KPI、快速开始入口和
  最近动态都是写死的演示数据，页面不请求任何后端接口。控件全部来自 element-plus，
  外观交给库自己维护，不覆盖 .el-* 内部类名。
-->
<script setup lang="ts">
import {
  ElButton,
  ElCard,
  ElCol,
  ElRow,
  ElStatistic,
  ElTag,
} from 'element-plus';
import { computed } from 'vue';
import { useRouter } from 'vue-router';

import { QinIcon } from '@/components/core/base';
import { $t } from '@/locales';
import { useSessionStore } from '@/store/modules/session';

defineOptions({ name: 'DashboardPage' });

type TagType = 'primary' | 'success' | 'info' | 'warning' | 'danger';

interface KpiCard {
  /** 卡片下方的一行补充说明，同样是演示文案 */
  hint: string;
  icon: string;
  key: string;
  label: string;
  suffix: string;
  value: number;
}

interface QuickAction {
  description: string;
  icon: string;
  key: string;
  label: string;
  path: string;
}

interface ActivityItem {
  key: string;
  tag: string;
  text: string;
  time: string;
  type: TagType;
}

const router = useRouter();
const sessionStore = useSessionStore();

/** 4 个 KPI 的数字写死，真实项目里换成自己的统计接口。 */
const kpis = computed<KpiCard[]>(() => [
  {
    key: 'visits',
    icon: 'lucide:eye',
    label: $t('dashboard.stats.todayVisits'),
    value: 1286,
    suffix: $t('dashboard.stats.todayVisitsUnit'),
    hint: $t('dashboard.stats.todayVisitsHint'),
  },
  {
    key: 'users',
    icon: 'lucide:user-plus',
    label: $t('dashboard.stats.newUsers'),
    value: 96,
    suffix: $t('dashboard.stats.newUsersUnit'),
    hint: $t('dashboard.stats.newUsersHint'),
  },
  {
    key: 'todos',
    icon: 'lucide:list-checks',
    label: $t('dashboard.stats.todos'),
    value: 8,
    suffix: $t('dashboard.stats.todosUnit'),
    hint: $t('dashboard.stats.todosHint'),
  },
  {
    key: 'messages',
    icon: 'lucide:bell',
    label: $t('dashboard.stats.messages'),
    value: 24,
    suffix: $t('dashboard.stats.messagesUnit'),
    hint: $t('dashboard.stats.messagesHint'),
  },
]);

/** 快速开始只跳转生成产物里保留下来的页面，路径与路由表一一对应。 */
const quickActions = computed<QuickAction[]>(() => [
  {
    key: 'demo',
    icon: 'lucide:component',
    label: $t('dashboard.quickStart.demo'),
    description: $t('dashboard.quickStart.demoHint'),
    path: '/demo/components',
  },
  {
    key: 'profile',
    icon: 'lucide:user-round',
    label: $t('dashboard.quickStart.profile'),
    description: $t('dashboard.quickStart.profileHint'),
    path: '/account/profile',
  },
  {
    key: 'forbidden',
    icon: 'lucide:shield-off',
    label: $t('dashboard.quickStart.forbidden'),
    description: $t('dashboard.quickStart.forbiddenHint'),
    path: '/exception/403',
  },
  {
    key: 'serverError',
    icon: 'lucide:server-crash',
    label: $t('dashboard.quickStart.serverError'),
    description: $t('dashboard.quickStart.serverErrorHint'),
    path: '/exception/500',
  },
]);

/** 最近动态固定 4 条，时间与类型都在这里写死。 */
const activities: ActivityItem[] = [
  {
    key: 'config',
    time: '10:24',
    type: 'primary',
    tag: $t('dashboard.activity.system'),
    text: $t('dashboard.activity.config'),
  },
  {
    key: 'user',
    time: '09:48',
    type: 'success',
    tag: $t('dashboard.activity.account'),
    text: $t('dashboard.activity.user'),
  },
  {
    key: 'role',
    time: '昨天 18:02',
    type: 'warning',
    tag: $t('dashboard.activity.permission'),
    text: $t('dashboard.activity.role'),
  },
  {
    key: 'backup',
    time: '昨天 03:00',
    type: 'info',
    tag: $t('dashboard.activity.maintenance'),
    text: $t('dashboard.activity.backup'),
  },
];

function go(path: string): void {
  void router.push(path);
}
</script>

<template>
  <section class="mx-auto max-w-7xl space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="space-y-2">
        <h1 class="text-3xl font-semibold tracking-tight">
          {{
            $t('dashboard.welcome', {
              name: sessionStore.user?.name ?? '',
            })
          }}
        </h1>
        <p class="text-muted-foreground mt-2 max-w-2xl text-sm leading-6">
          {{ $t('dashboard.subtitle') }}
        </p>
      </div>
      <ElTag disable-transitions type="success">
        {{ $t('dashboard.badge') }}
      </ElTag>
    </div>

    <div class="space-y-3">
      <h2 class="text-lg font-semibold tracking-tight">
        {{ $t('dashboard.stats.title') }}
      </h2>
      <ElRow :gutter="12" class="gap-y-3">
        <ElCol v-for="card in kpis" :key="card.key" :lg="6" :sm="12" :xs="24">
          <ElCard class="h-full" shadow="never">
            <template #header>
              <div class="flex items-center justify-between gap-2">
                <span class="text-sm font-semibold">{{ card.label }}</span>
                <QinIcon
                  class="text-muted-foreground size-4"
                  :icon="card.icon"
                />
              </div>
            </template>
            <ElStatistic
              class="tabular-nums"
              :suffix="card.suffix"
              :value="card.value"
            />
            <p class="text-muted-foreground mt-1 truncate text-xs">
              {{ card.hint }}
            </p>
          </ElCard>
        </ElCol>
      </ElRow>
    </div>

    <ElRow :gutter="16" class="gap-y-4">
      <ElCol :lg="14" :xs="24">
        <ElCard class="h-full" shadow="never">
          <template #header>
            <h2 class="text-base font-semibold">
              {{ $t('dashboard.quickStart.title') }}
            </h2>
          </template>
          <p class="text-muted-foreground text-sm leading-6">
            {{ $t('dashboard.quickStart.description') }}
          </p>
          <div class="mt-4 grid gap-3 sm:grid-cols-2">
            <!--
              快捷入口是"卡片式按钮"，不是普通按钮：用 Element 的 type="default"
              加自定义内容，外观由本块的 class 决定。不要给 ElButton 叠
              justify-start / py-3 这类工具类，它会覆盖组件自带的
              justify-content / padding / height，属于与库样式打架。
            -->
            <ElButton
              v-for="action in quickActions"
              :key="action.key"
              class="quick-action"
              type="default"
              @click="go(action.path)"
            >
              <div class="quick-action__body">
                <QinIcon class="size-4" :icon="action.icon" />
                <span class="quick-action__text">
                  <span class="quick-action__label">{{ action.label }}</span>
                  <span class="quick-action__desc">
                    {{ action.description }}
                  </span>
                </span>
              </div>
            </ElButton>
          </div>
        </ElCard>
      </ElCol>

      <ElCol :lg="10" :xs="24">
        <ElCard class="h-full" shadow="never">
          <template #header>
            <h2 class="text-base font-semibold">
              {{ $t('dashboard.activity.title') }}
            </h2>
          </template>
          <p class="text-muted-foreground text-sm leading-6">
            {{ $t('dashboard.activity.description') }}
          </p>
          <ul class="mt-4 space-y-3">
            <li
              v-for="item in activities"
              :key="item.key"
              class="border-border/60 flex items-start justify-between gap-3 border-b pb-3 last:border-b-0 last:pb-0"
            >
              <div class="space-y-1">
                <p class="text-sm leading-5">{{ item.text }}</p>
                <span class="text-muted-foreground text-xs">{{
                  item.time
                }}</span>
              </div>
              <ElTag disable-transitions :type="item.type" size="small">
                {{ item.tag }}
              </ElTag>
            </li>
          </ul>
        </ElCard>
      </ElCol>
    </ElRow>
  </section>
</template>

<style scoped>
/*
  卡片式快捷入口。这里写的是"本页自己的外观"，靠 scoped 属性选择器拿到比
  `.el-button` 更高的优先级，而不是用 `!important` 去硬压库样式。
*/
.quick-action {
  width: 100%;
  height: auto;
  padding: 12px;
  justify-content: flex-start;
  text-align: left;
  white-space: normal;
}

.quick-action__body {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}

.quick-action__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.quick-action__label {
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.25rem;
}

.quick-action__desc {
  color: var(--muted-foreground);
  font-size: 0.75rem;
  line-height: 1rem;
}
</style>
