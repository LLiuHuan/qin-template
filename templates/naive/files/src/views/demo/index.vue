<script setup lang="ts">
import {
  NButton,
  NCard,
  NCheckbox,
  NDataTable,
  NDropdown,
  NEmpty,
  NInput,
  NModal,
  NPagination,
  NPopconfirm,
  NRadioGroup,
  NSelect,
  NSkeleton,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  NText,
  NTooltip,
} from 'naive-ui';
import type { DataTableColumns, DropdownOption, SelectOption } from 'naive-ui';
import { computed, h, ref } from 'vue';

import { $t } from '@/locales';

defineOptions({ name: 'DemoPage' });

type SelectValue = string | number | Array<string | number> | null;

interface DemoRow {
  id: number;
  name: string;
  department: string;
  status: 'active' | 'paused';
  updatedAt: string;
}

const buttonLoading = ref(false);
const inputValue = ref('');
const passwordValue = ref('');
const textareaValue = ref('');
const singleSelectValue = ref<SelectValue>('frontend');
const multiSelectValue = ref<SelectValue>(['frontend', 'backend']);
const agreeChecked = ref(true);
const notifySwitch = ref(true);
const frameworkValue = ref<string | number | boolean | null>('vue');
const activeTab = ref<string | number>('overview');
const tablePage = ref(1);
const modalVisible = ref(false);
const deleteConfirmed = ref(false);
const dropdownSelection = ref('');

const selectOptions = computed<SelectOption[]>(() => [
  { label: $t('demo.selects.frontend'), value: 'frontend' },
  { label: $t('demo.selects.backend'), value: 'backend' },
  { label: $t('demo.selects.design'), value: 'design' },
]);

const frameworkOptions = computed(() => [
  { label: $t('demo.toggles.vue'), value: 'vue' },
  { label: $t('demo.toggles.react'), value: 'react' },
  { label: $t('demo.toggles.angular'), value: 'angular' },
]);

const dropdownOptions = computed<DropdownOption[]>(() => [
  { label: $t('demo.dropdown.edit'), key: 'edit' },
  { label: $t('demo.dropdown.duplicate'), key: 'duplicate' },
  { label: $t('demo.dropdown.archive'), key: 'archive' },
]);

const tableRows: DemoRow[] = [
  {
    id: 1,
    name: '陈晓',
    department: $t('demo.table.departments.rd'),
    status: 'active',
    updatedAt: '2026-11-24 09:12',
  },
  {
    id: 2,
    name: '李娜',
    department: $t('demo.table.departments.design'),
    status: 'active',
    updatedAt: '2026-11-23 17:40',
  },
  {
    id: 3,
    name: '王强',
    department: $t('demo.table.departments.marketing'),
    status: 'paused',
    updatedAt: '2026-11-22 14:05',
  },
  {
    id: 4,
    name: '赵敏',
    department: $t('demo.table.departments.success'),
    status: 'active',
    updatedAt: '2026-11-21 11:30',
  },
  {
    id: 5,
    name: '周涛',
    department: $t('demo.table.departments.data'),
    status: 'paused',
    updatedAt: '2026-11-20 16:48',
  },
];

const pageSize = 3;
const pageCount = Math.ceil(tableRows.length / pageSize);
const pagedRows = computed(() => {
  const start = (tablePage.value - 1) * pageSize;

  return tableRows.slice(start, start + pageSize);
});

const tableColumns = computed<DataTableColumns<DemoRow>>(() => [
  { title: $t('demo.table.id'), key: 'id', width: 72 },
  { title: $t('demo.table.name'), key: 'name' },
  { title: $t('demo.table.department'), key: 'department' },
  {
    title: $t('demo.table.status'),
    key: 'status',
    render: (row) =>
      h(
        NTag,
        {
          type: row.status === 'active' ? 'success' : 'warning',
          size: 'small',
          bordered: false,
        },
        {
          default: () =>
            row.status === 'active'
              ? $t('demo.table.active')
              : $t('demo.table.paused'),
        },
      ),
  },
  { title: $t('demo.table.updatedAt'), key: 'updatedAt' },
]);

function getRowKey(row: DemoRow): number {
  return row.id;
}

function simulateLoading(): void {
  buttonLoading.value = true;
  globalThis.setTimeout(() => {
    buttonLoading.value = false;
  }, 1200);
}

function handleDelete(): void {
  deleteConfirmed.value = true;
}

function handleDropdownSelect(key: string | number): void {
  dropdownSelection.value = String(key);
}
</script>

<template>
  <section class="mx-auto max-w-7xl space-y-5">
    <div class="space-y-2">
      <h1 class="text-3xl font-semibold tracking-tight">
        {{ $t('route.demo') }}
      </h1>
      <NText class="block text-sm leading-6" depth="3">
        {{ $t('demo.description') }}
      </NText>
    </div>

    <div class="grid gap-4 lg:grid-cols-2">
      <NCard :title="$t('demo.sections.buttons.title')">
        <NText class="block text-xs leading-5" depth="3">
          {{ $t('demo.sections.buttons.desc') }}
        </NText>
        <div class="mt-4 space-y-3">
          <div class="flex flex-wrap items-center gap-2">
            <NButton>{{ $t('demo.buttons.default') }}</NButton>
            <NButton type="primary">{{ $t('demo.buttons.primary') }}</NButton>
            <NButton type="info">{{ $t('demo.buttons.info') }}</NButton>
            <NButton type="success">
              {{ $t('demo.buttons.success') }}
            </NButton>
            <NButton type="warning">
              {{ $t('demo.buttons.warning') }}
            </NButton>
            <NButton type="error">{{ $t('demo.buttons.error') }}</NButton>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <NButton size="small">{{ $t('demo.buttons.small') }}</NButton>
            <NButton>{{ $t('demo.buttons.medium') }}</NButton>
            <NButton size="large">{{ $t('demo.buttons.large') }}</NButton>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <NButton disabled>{{ $t('demo.buttons.disabled') }}</NButton>
            <NButton
              type="primary"
              :loading="buttonLoading"
              @click="simulateLoading"
            >
              {{ $t('demo.buttons.loading') }}
            </NButton>
            <NButton ghost type="primary">
              {{ $t('demo.buttons.ghost') }}
            </NButton>
            <NButton text type="primary">{{ $t('demo.buttons.text') }}</NButton>
            <NButton dashed>{{ $t('demo.buttons.dashed') }}</NButton>
          </div>
        </div>
      </NCard>

      <NCard :title="$t('demo.sections.inputs.title')">
        <NText class="block text-xs leading-5" depth="3">
          {{ $t('demo.sections.inputs.desc') }}
        </NText>
        <div class="mt-4 space-y-3">
          <NInput
            v-model:value="inputValue"
            clearable
            :placeholder="$t('demo.inputs.placeholder')"
          />
          <NInput
            :value="$t('demo.inputs.disabledValue')"
            disabled
            :placeholder="$t('demo.inputs.disabled')"
          />
          <NInput
            v-model:value="passwordValue"
            type="password"
            show-password-on="click"
            :placeholder="$t('demo.inputs.password')"
          />
        </div>
      </NCard>

      <NCard :title="$t('demo.sections.textarea.title')">
        <NText class="block text-xs leading-5" depth="3">
          {{ $t('demo.sections.textarea.desc') }}
        </NText>
        <div class="mt-4">
          <NInput
            v-model:value="textareaValue"
            type="textarea"
            :rows="4"
            :placeholder="$t('demo.textarea.placeholder')"
          />
          <NText class="mt-2 block text-xs" depth="3">
            {{ $t('demo.textarea.length', { count: textareaValue.length }) }}
          </NText>
        </div>
      </NCard>

      <NCard :title="$t('demo.sections.selects.title')">
        <NText class="block text-xs leading-5" depth="3">
          {{ $t('demo.sections.selects.desc') }}
        </NText>
        <div class="mt-4 space-y-3">
          <NSelect
            v-model:value="singleSelectValue"
            :options="selectOptions"
            clearable
            :placeholder="$t('demo.selects.single')"
          />
          <NSelect
            v-model:value="multiSelectValue"
            multiple
            clearable
            :options="selectOptions"
            :placeholder="$t('demo.selects.multiple')"
          />
        </div>
      </NCard>

      <NCard :title="$t('demo.sections.toggles.title')">
        <NText class="block text-xs leading-5" depth="3">
          {{ $t('demo.sections.toggles.desc') }}
        </NText>
        <div class="mt-4 grid gap-5 sm:grid-cols-3">
          <div class="space-y-2">
            <NText class="block text-xs font-medium" depth="3">
              {{ $t('demo.toggles.checkbox') }}
            </NText>
            <NCheckbox v-model:checked="agreeChecked">
              {{ $t('demo.toggles.checkboxLabel') }}
            </NCheckbox>
          </div>
          <div class="space-y-2">
            <NText class="block text-xs font-medium" depth="3">
              {{ $t('demo.toggles.switch') }}
            </NText>
            <NSwitch v-model:value="notifySwitch">
              <template #checked>{{ $t('demo.toggles.on') }}</template>
              <template #unchecked>{{ $t('demo.toggles.off') }}</template>
            </NSwitch>
          </div>
          <div class="space-y-2">
            <NText class="block text-xs font-medium" depth="3">
              {{ $t('demo.toggles.radio') }}
            </NText>
            <NRadioGroup
              v-model:value="frameworkValue"
              :options="frameworkOptions"
            />
          </div>
        </div>
      </NCard>

      <NCard class="lg:col-span-2" :title="$t('demo.sections.tabs.title')">
        <NText class="block text-xs leading-5" depth="3">
          {{ $t('demo.sections.tabs.desc') }}
        </NText>
        <NTabs v-model:value="activeTab" class="mt-2" type="line">
          <NTabPane name="overview" :tab="$t('demo.tabs.overview')">
            <NText class="block text-sm leading-6" depth="3">
              {{ $t('demo.tabs.overviewContent') }}
            </NText>
          </NTabPane>
          <NTabPane name="usage" :tab="$t('demo.tabs.usage')">
            <NText class="block text-sm leading-6" depth="3">
              {{ $t('demo.tabs.usageContent') }}
            </NText>
          </NTabPane>
          <NTabPane name="settings" :tab="$t('demo.tabs.settings')">
            <NText class="block text-sm leading-6" depth="3">
              {{ $t('demo.tabs.settingsContent') }}
            </NText>
          </NTabPane>
        </NTabs>
      </NCard>

      <NCard class="lg:col-span-2" :title="$t('demo.sections.table.title')">
        <NText class="block text-xs leading-5" depth="3">
          {{ $t('demo.sections.table.desc') }}
        </NText>
        <div class="mt-4">
          <NDataTable
            :columns="tableColumns"
            :data="pagedRows"
            :row-key="getRowKey"
            :bordered="false"
            size="small"
          />
        </div>
        <div class="mt-4 flex flex-wrap items-center justify-between gap-3">
          <NText class="text-xs" depth="3">
            {{ $t('demo.table.total', { total: tableRows.length }) }}
          </NText>
          <NPagination v-model:page="tablePage" :page-count="pageCount" />
        </div>
      </NCard>

      <NCard :title="$t('demo.sections.tags.title')">
        <NText class="block text-xs leading-5" depth="3">
          {{ $t('demo.sections.tags.desc') }}
        </NText>
        <div class="mt-4 flex flex-wrap items-center gap-2">
          <NTag>{{ $t('demo.tags.default') }}</NTag>
          <NTag type="primary">{{ $t('demo.tags.primary') }}</NTag>
          <NTag type="info">{{ $t('demo.tags.info') }}</NTag>
          <NTag type="success">{{ $t('demo.tags.success') }}</NTag>
          <NTag type="warning">{{ $t('demo.tags.warning') }}</NTag>
          <NTag type="error">{{ $t('demo.tags.error') }}</NTag>
          <NTag type="primary" :bordered="false" round>
            {{ $t('demo.tags.round') }}
          </NTag>
        </div>
      </NCard>

      <NCard :title="$t('demo.sections.card.title')">
        <NText class="block text-xs leading-5" depth="3">
          {{ $t('demo.sections.card.desc') }}
        </NText>
        <div class="mt-4">
          <NCard
            size="small"
            :title="$t('demo.card.title')"
            :bordered="true"
            hoverable
          >
            <NText class="block text-sm leading-6" depth="3">
              {{ $t('demo.card.content') }}
            </NText>
            <template #footer>
              <div class="flex justify-end">
                <NButton size="tiny" text type="primary">
                  {{ $t('demo.card.footer') }}
                </NButton>
              </div>
            </template>
          </NCard>
        </div>
      </NCard>

      <NCard :title="$t('demo.sections.empty.title')">
        <NText class="block text-xs leading-5" depth="3">
          {{ $t('demo.sections.empty.desc') }}
        </NText>
        <NEmpty class="mt-4" :description="$t('demo.empty.description')" />
      </NCard>

      <NCard :title="$t('demo.sections.skeleton.title')">
        <NText class="block text-xs leading-5" depth="3">
          {{ $t('demo.sections.skeleton.desc') }}
        </NText>
        <div class="mt-4 flex items-start gap-3">
          <NSkeleton circle :width="40" :height="40" />
          <div class="flex-1 space-y-2">
            <NSkeleton text style="width: 60%" />
            <NSkeleton text style="width: 90%" />
            <NSkeleton text style="width: 75%" />
          </div>
        </div>
      </NCard>

      <NCard class="lg:col-span-2" :title="$t('demo.sections.dialogs.title')">
        <NText class="block text-xs leading-5" depth="3">
          {{ $t('demo.sections.dialogs.desc') }}
        </NText>
        <div class="mt-4 flex flex-wrap items-center gap-3">
          <NButton type="primary" @click="modalVisible = true">
            {{ $t('demo.dialogs.openModal') }}
          </NButton>
          <NPopconfirm @positive-click="handleDelete">
            <template #trigger>
              <NButton type="error" secondary>
                {{ $t('demo.dialogs.popconfirmTrigger') }}
              </NButton>
            </template>
            {{ $t('demo.dialogs.popconfirmContent') }}
          </NPopconfirm>
        </div>
        <NText v-if="deleteConfirmed" class="mt-3 block text-xs" depth="3">
          {{ $t('demo.dialogs.deleted') }}
        </NText>

        <NModal
          v-model:show="modalVisible"
          preset="card"
          :title="$t('demo.dialogs.modalTitle')"
          style="width: 480px; max-width: calc(100vw - 32px)"
        >
          <NText class="block text-sm leading-6">
            {{ $t('demo.dialogs.modalContent') }}
          </NText>
          <template #footer>
            <div class="flex justify-end gap-2">
              <NButton @click="modalVisible = false">
                {{ $t('demo.dialogs.cancel') }}
              </NButton>
              <NButton type="primary" @click="modalVisible = false">
                {{ $t('demo.dialogs.confirm') }}
              </NButton>
            </div>
          </template>
        </NModal>
      </NCard>

      <NCard :title="$t('demo.sections.tooltip.title')">
        <NText class="block text-xs leading-5" depth="3">
          {{ $t('demo.sections.tooltip.desc') }}
        </NText>
        <div class="mt-4">
          <NTooltip>
            <template #trigger>
              <NButton dashed>{{ $t('demo.tooltip.trigger') }}</NButton>
            </template>
            {{ $t('demo.tooltip.content') }}
          </NTooltip>
        </div>
      </NCard>

      <NCard :title="$t('demo.sections.dropdown.title')">
        <NText class="block text-xs leading-5" depth="3">
          {{ $t('demo.sections.dropdown.desc') }}
        </NText>
        <div class="mt-4">
          <NDropdown :options="dropdownOptions" @select="handleDropdownSelect">
            <NButton>{{ $t('demo.dropdown.trigger') }}</NButton>
          </NDropdown>
          <NText v-if="dropdownSelection" class="mt-3 block text-xs" depth="3">
            {{
              $t('demo.dropdown.selected', {
                action: $t(`demo.dropdown.${dropdownSelection}`),
              })
            }}
          </NText>
        </div>
      </NCard>
    </div>
  </section>
</template>
