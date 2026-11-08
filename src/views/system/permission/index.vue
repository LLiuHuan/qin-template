<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';

import PermissionAPI from '@/api/core/permission';
import type { PermissionPoolItem } from '@/api/core/permission';
import { QinIcon } from '@/components/core/base';
import { DataPanel, DataTable, StatusBadge } from '@/components/core/data-view';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { $t } from '@/locales';

defineOptions({ name: 'SystemPermissionPage' });

/** 后端状态码：1 启用、2 禁用。 */
const StatusEnabled = 1;

const loading = ref(false);
const keyword = ref('');
const items = ref<PermissionPoolItem[]>([]);

const filteredItems = computed(() => {
  const keywordValue = keyword.value.trim().toLowerCase();
  if (!keywordValue) return items.value;
  return items.value.filter(
    (item) =>
      item.permission.toLowerCase().includes(keywordValue) ||
      item.description.toLowerCase().includes(keywordValue),
  );
});

const enabledCount = computed(
  () => items.value.filter((item) => item.status === StatusEnabled).length,
);

async function loadPool(): Promise<void> {
  loading.value = true;
  try {
    items.value = await PermissionAPI.getPermissionPoolApi();
  } catch {
    // 请求拦截器已经统一提示错误，保留上一次成功的结果。
  } finally {
    loading.value = false;
  }
}

function resetKeyword(): void {
  keyword.value = '';
}

onMounted(loadPool);
</script>

<template>
  <div class="space-y-4">
    <DataPanel
      :description="$t('systemPermission.readOnlyNotice')"
      :padded="false"
      :title="$t('route.permission')"
    >
      <div class="flex flex-wrap items-end gap-3 p-4">
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemPermission.search')
          }}</span>
          <Input v-model="keyword" class="h-9 w-72" />
        </label>
        <div class="flex items-center gap-2">
          <Button type="button" variant="outline" @click="resetKeyword">
            {{ $t('systemPermission.reset') }}
          </Button>
          <Button :disabled="loading" type="button" @click="loadPool">
            <QinIcon class="size-4" icon="lucide:refresh-cw" />
            {{ $t('systemPermission.refresh') }}
          </Button>
        </div>
      </div>
    </DataPanel>

    <DataTable
      :empty="filteredItems.length === 0"
      :empty-text="$t('systemPermission.empty')"
      :loading="loading"
      min-width="48rem"
    >
      <template #header>
        <th class="px-4 py-2.5 font-medium">
          {{ $t('systemPermission.code') }}
        </th>
        <th class="px-4 py-2.5 font-medium">
          {{ $t('systemPermission.description') }}
        </th>
        <th class="w-28 px-4 py-2.5 font-medium">
          {{ $t('systemPermission.status') }}
        </th>
      </template>

      <tr
        v-for="item in filteredItems"
        :key="item.id"
        class="border-border/60 hover:bg-muted/30 border-t transition-colors"
      >
        <td class="px-4 py-2.5">
          <code
            class="bg-muted/60 text-foreground/80 rounded px-1.5 py-0.5 font-mono text-xs"
          >
            {{ item.permission }}
          </code>
        </td>
        <td class="text-muted-foreground px-4 py-2.5">
          {{ item.description }}
        </td>
        <td class="px-4 py-2.5">
          <StatusBadge :tone="item.status === 1 ? 'success' : 'muted'" dot>
            {{
              item.status === 1
                ? $t('systemPermission.statusEnabled')
                : $t('systemPermission.statusDisabled')
            }}
          </StatusBadge>
        </td>
      </tr>

      <template #footer>
        <span class="text-muted-foreground text-xs">
          {{
            $t('systemPermission.summary', {
              enabled: enabledCount,
              total: items.length,
            })
          }}
        </span>
      </template>
    </DataTable>
  </div>
</template>
