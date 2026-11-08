<script setup lang="ts">
import { ref } from 'vue';

import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { $t } from '@/locales';

import DataPolicyAuditsPanel from './components/dp-audits-panel.vue';
import DataPolicyBindingsPanel from './components/dp-bindings-panel.vue';
import DataPolicyPoliciesPanel from './components/dp-policies-panel.vue';

defineOptions({ name: 'SystemDataPolicyPage' });

/** 策略定义、主体绑定和不可变审计是三组独立端点，切换互不影响。 */
const tab = ref<'audits' | 'bindings' | 'policies'>('policies');
</script>

<template>
  <div class="space-y-4">
    <Tabs v-model="tab">
      <TabsList>
        <TabsTrigger value="policies">
          {{ $t('systemDataPolicy.tabPolicies') }}
        </TabsTrigger>
        <TabsTrigger value="bindings">
          {{ $t('systemDataPolicy.tabBindings') }}
        </TabsTrigger>
        <TabsTrigger value="audits">
          {{ $t('systemDataPolicy.tabAudits') }}
        </TabsTrigger>
      </TabsList>
    </Tabs>

    <DataPolicyPoliciesPanel v-if="tab === 'policies'" />
    <DataPolicyBindingsPanel v-else-if="tab === 'bindings'" />
    <DataPolicyAuditsPanel v-else />
  </div>
</template>
