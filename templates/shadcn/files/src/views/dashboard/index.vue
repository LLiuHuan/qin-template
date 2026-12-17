<script setup lang="ts">
import { QinIcon } from '@/components/core/base';
import { DataPanel } from '@/components/core/data-view';
import { useSessionStore } from '@/store/modules/session';

defineOptions({ name: 'DashboardPage' });

interface KpiCard {
  hint: string;
  icon: string;
  key: string;
  label: string;
  value: string;
}

interface QuickStartItem {
  description: string;
  icon: string;
  key: string;
  title: string;
}

interface ActivityItem {
  actor: string;
  icon: string;
  id: string;
  time: string;
  title: string;
}

const sessionStore = useSessionStore();

/**
 * 工作台只放静态示例数据：模板产物不依赖任何后端接口，
 * 接入真实业务时把下面的常量换成接口数据即可。
 */
const kpiCards: KpiCard[] = [
  {
    hint: '较昨日 +12.4%',
    icon: 'lucide:mouse-pointer-click',
    key: 'visits',
    label: '今日访问',
    value: '1,284',
  },
  {
    hint: '本周累计 214',
    icon: 'lucide:user-plus',
    key: 'users',
    label: '新增用户',
    value: '36',
  },
  {
    hint: '其中 2 项已逾期',
    icon: 'lucide:list-checks',
    key: 'todos',
    label: '待办事项',
    value: '7',
  },
  {
    hint: '3 条未读提醒',
    icon: 'lucide:bell',
    key: 'messages',
    label: '系统消息',
    value: '12',
  },
];

const quickStartItems: QuickStartItem[] = [
  {
    description: '了解目录结构、路由分组与权限约定。',
    icon: 'lucide:book-open',
    key: 'docs',
    title: '阅读模板文档',
  },
  {
    description: '复制 .env 示例文件并填入后端服务地址。',
    icon: 'lucide:file-cog',
    key: 'env',
    title: '准备环境变量',
  },
  {
    description: '把本页示例数据替换成真实业务接口。',
    icon: 'lucide:replace',
    key: 'data',
    title: '接入真实数据',
  },
];

const activities: ActivityItem[] = [
  {
    actor: '王小明',
    icon: 'lucide:file-plus-2',
    id: 'activity-1',
    time: '10:24',
    title: '新建了页面「订单列表」',
  },
  {
    actor: '李思',
    icon: 'lucide:panel-left',
    id: 'activity-2',
    time: '09:58',
    title: '调整了侧边栏菜单顺序',
  },
  {
    actor: '系统',
    icon: 'lucide:refresh-cw',
    id: 'activity-3',
    time: '09:12',
    title: '完成一次版本更新检查',
  },
  {
    actor: '张岚',
    icon: 'lucide:shield-check',
    id: 'activity-4',
    time: '昨天 18:30',
    title: '更新了团队权限配置',
  },
];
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
              {{
                $t('dashboard.welcome', {
                  name: sessionStore.user?.name ?? '',
                })
              }}
            </h1>
            <p class="text-muted-foreground mt-2 max-w-2xl text-sm leading-6">
              本页为模板内置的静态示例，可直接替换成真实业务数据。
            </p>
          </div>
        </div>
        <div
          class="bg-primary/10 text-primary-text hidden size-32 place-items-center rounded-3xl md:grid"
        >
          <QinIcon class="size-14" icon="lucide:sparkles" />
        </div>
      </div>
    </div>

    <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <DataPanel v-for="card in kpiCards" :key="card.key">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0 space-y-1">
            <p class="text-muted-foreground text-xs">{{ card.label }}</p>
            <p class="text-2xl font-semibold tracking-tight">
              {{ card.value }}
            </p>
            <p class="text-muted-foreground text-xs">{{ card.hint }}</p>
          </div>
          <span
            class="bg-muted text-muted-foreground inline-flex size-9 shrink-0 items-center justify-center rounded-lg"
          >
            <QinIcon class="size-4" :icon="card.icon" />
          </span>
        </div>
      </DataPanel>
    </div>

    <div class="grid gap-4 lg:grid-cols-2">
      <DataPanel
        description="按顺序完成以下步骤即可跑通模板。"
        title="快速开始"
      >
        <div class="space-y-3">
          <div
            v-for="(item, index) in quickStartItems"
            :key="item.key"
            class="flex items-start gap-3"
          >
            <span
              class="bg-primary/10 text-primary-text inline-flex size-8 shrink-0 items-center justify-center rounded-full"
            >
              <QinIcon class="size-4" :icon="item.icon" />
            </span>
            <div class="min-w-0 flex-1">
              <p class="text-sm font-medium">
                {{ index + 1 }}. {{ item.title }}
              </p>
              <p class="text-muted-foreground text-xs leading-5">
                {{ item.description }}
              </p>
            </div>
          </div>
        </div>
      </DataPanel>

      <DataPanel description="以下记录均为静态示例。" title="最近动态">
        <div class="space-y-3">
          <div
            v-for="item in activities"
            :key="item.id"
            class="flex items-start gap-3"
          >
            <span
              class="bg-muted text-muted-foreground mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full"
            >
              <QinIcon class="size-4" :icon="item.icon" />
            </span>
            <div class="min-w-0 flex-1">
              <p class="text-sm">{{ item.title }}</p>
              <p class="text-muted-foreground text-xs">
                {{ item.actor }} · {{ item.time }}
              </p>
            </div>
          </div>
        </div>
      </DataPanel>
    </div>
  </section>
</template>
