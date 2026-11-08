<script setup lang="ts">
import { ref } from 'vue';

import DataPolicyAPI from '@/api/core/data-policy';
import { notify, QinIcon } from '@/components/core/base';
import { AccessControl } from '@/components/core/base/access-control';
import { DataPanel, DataTable } from '@/components/core/data-view';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { $t } from '@/locales';

defineOptions({ name: 'DataPolicyBindingsPanel' });

interface BindingRow {
  expireAt: string;
  policyId: string;
}

const subject = ref('');
const loadedSubject = ref('');
const rows = ref<BindingRow[]>([]);
const loading = ref(false);
const saving = ref(false);

function pad(input: number): string {
  return String(input).padStart(2, '0');
}

/** 后端使用 Unix 秒；空值表示长期有效。 */
function toUnixSeconds(value: string): number {
  if (!value) return 0;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? 0
    : Math.floor(parsed.getTime() / 1000);
}

function toLocalInput(seconds: number): string {
  if (!seconds) return '';
  const date = new Date(seconds * 1000);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

async function loadBindings(): Promise<void> {
  const target = subject.value.trim();
  if (!target) {
    notify($t('systemDataPolicy.subjectRequired'));
    return;
  }
  loading.value = true;
  try {
    const result = await DataPolicyAPI.getBindingsApi(target);
    loadedSubject.value = result.subject;
    rows.value = result.bindings.map((binding) => ({
      expireAt: toLocalInput(binding.expireAt),
      policyId: String(binding.policyId),
    }));
  } catch {
    rows.value = [];
    loadedSubject.value = '';
  } finally {
    loading.value = false;
  }
}

function addRow(): void {
  rows.value.push({ expireAt: '', policyId: '' });
}

function removeRow(index: number): void {
  rows.value.splice(index, 1);
}

async function save(): Promise<void> {
  const target = loadedSubject.value;
  if (!target) return;
  const bindings = rows.value
    .map((row) => ({
      expireAt: toUnixSeconds(row.expireAt),
      policyId: Number(row.policyId),
    }))
    .filter((row) => Number.isInteger(row.policyId) && row.policyId > 0);
  saving.value = true;
  try {
    await DataPolicyAPI.replaceBindingsApi(target, bindings);
    notify($t('systemDataPolicy.bindingsSaved'));
    await loadBindings();
  } catch {
    // 请求拦截器已经统一提示错误。
  } finally {
    saving.value = false;
  }
}

defineExpose({ loadBindings });
</script>

<template>
  <div class="space-y-4">
    <DataPanel>
      <form
        class="flex flex-wrap items-end gap-3"
        @submit.prevent="loadBindings"
      >
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('systemDataPolicy.subject') }}
          </span>
          <Input
            v-model="subject"
            class="h-9 w-64 font-mono text-xs"
            placeholder="user:1 / role:2 / dept:3"
          />
        </label>
        <Button type="submit" :disabled="loading">
          <QinIcon class="size-4" icon="lucide:search" />
          {{ $t('systemDataPolicy.loadBindings') }}
        </Button>
        <p class="text-muted-foreground w-full text-xs leading-5">
          {{ $t('systemDataPolicy.subjectHint') }}
        </p>
      </form>
    </DataPanel>

    <DataTable
      :empty="rows.length === 0"
      :empty-text="
        loadedSubject
          ? $t('systemDataPolicy.bindingsEmpty')
          : $t('systemDataPolicy.subjectRequired')
      "
      :loading="loading"
      min-width="48rem"
    >
      <template #header>
        <th class="px-4 py-2.5 font-medium">
          {{ $t('systemDataPolicy.policyId') }}
        </th>
        <th class="px-4 py-2.5 font-medium">
          {{ $t('systemDataPolicy.expireAt') }}
        </th>
        <th class="w-24 px-4 py-2.5 text-right font-medium">
          {{ $t('common.actions') }}
        </th>
      </template>

      <tr
        v-for="(row, index) in rows"
        :key="index"
        class="border-border/60 hover:bg-muted/30 border-t transition-colors"
      >
        <td class="px-4 py-2.5">
          <Input
            v-model="row.policyId"
            class="h-8 w-32 font-mono text-xs"
            inputmode="numeric"
          />
        </td>
        <td class="px-4 py-2.5">
          <Input
            v-model="row.expireAt"
            class="h-8 w-56"
            type="datetime-local"
          />
          <span class="text-muted-foreground text-xs">
            {{ $t('systemDataPolicy.expireHint') }}
          </span>
        </td>
        <td class="px-4 py-2.5 text-right">
          <Button
            :aria-label="$t('common.delete')"
            class="text-muted-foreground hover:text-destructive"
            size="icon-sm"
            :title="$t('common.delete')"
            type="button"
            variant="ghost"
            @click="removeRow(index)"
          >
            <QinIcon class="size-4" icon="lucide:trash-2" />
          </Button>
        </td>
      </tr>

      <template #footer>
        <div class="flex flex-wrap items-center gap-2">
          <AccessControl :codes="['sys:data-policy-binding:edit']">
            <Button type="button" variant="outline" @click="addRow">
              <QinIcon class="size-4" icon="lucide:plus" />
              {{ $t('systemDataPolicy.addBinding') }}
            </Button>
            <Button
              type="button"
              :disabled="!loadedSubject || saving"
              @click="save"
            >
              <QinIcon class="size-4" icon="lucide:save" />
              {{ $t('systemDataPolicy.saveBindings') }}
            </Button>
          </AccessControl>
          <span class="text-muted-foreground text-xs">
            {{ loadedSubject || '—' }}
          </span>
        </div>
      </template>
    </DataTable>
  </div>
</template>
