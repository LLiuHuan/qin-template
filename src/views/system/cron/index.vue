<script setup lang="ts">
import { ref } from 'vue';

import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { $t } from '@/locales';

import CronGroupsPanel from './components/cron-groups-panel.vue';
import CronJobsPanel from './components/cron-jobs-panel.vue';
import CronRunsPanel from './components/cron-runs-panel.vue';

defineOptions({ name: 'SystemCronPage' });

/** 四个页签对应四组互不重叠的端点，切换时各自维护自己的分页与筛选状态。 */
const tab = ref<'executions' | 'groups' | 'jobs' | 'runs'>('jobs');
</script>

<template>
  <div class="space-y-4">
    <Tabs v-model="tab">
      <TabsList>
        <TabsTrigger value="jobs">{{ $t('systemCron.tabJobs') }}</TabsTrigger>
        <TabsTrigger value="groups">
          {{ $t('systemCron.tabGroups') }}
        </TabsTrigger>
        <TabsTrigger value="executions">
          {{ $t('systemCron.tabExecutions') }}
        </TabsTrigger>
        <TabsTrigger value="runs">{{ $t('systemCron.tabRuns') }}</TabsTrigger>
      </TabsList>
    </Tabs>

    <CronJobsPanel v-if="tab === 'jobs'" />
    <CronGroupsPanel v-else-if="tab === 'groups'" />
    <CronRunsPanel v-else-if="tab === 'executions'" kind="execution" />
    <CronRunsPanel v-else kind="run" />
  </div>
</template>
