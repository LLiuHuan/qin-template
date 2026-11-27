<!--
  组件演示（tdesign-vue-next 版）

  集中展示模板内置的 TDesign 组件用法，所有交互都停留在本地状态，不发请求。
  外观完全交给 tdesign-vue-next：不做权重覆盖，也不穿透组件内部选择器改样式。

  两个已知限制的规避方式：
  - TInput 的 $attrs 落在包裹层、TdInputProps 也没有 id，需要真实 <input> 上的 id 时
    用局部指令 v-td-input-id 挂载后写入（与登录页一致）；
  - TSwitch 渲染成 div 且不带 role，这里补上 role="switch" 与 aria-checked。
-->
<script setup lang="ts">
import type { DirectiveBinding } from 'vue';
import type {
  DropdownOption,
  PrimaryTableCol,
  RadioOption,
  SelectOption,
  SelectValue,
} from 'tdesign-vue-next';

import {
  Button,
  Card,
  Checkbox,
  Dialog,
  Dropdown,
  Empty,
  Input,
  Pagination,
  Popconfirm,
  RadioGroup,
  Select,
  Skeleton,
  Switch,
  Table,
  TabPanel,
  Tabs,
  Tag,
  Textarea,
  Tooltip,
} from 'tdesign-vue-next';
import { computed, h, ref, shallowRef } from 'vue';

import { QinIcon } from '@/components/core/base';
import { $t } from '@/locales';

defineOptions({ name: 'DemoPage' });

const vTdInputId = {
  mounted(el: HTMLElement, binding: DirectiveBinding<string>): void {
    const input = el.querySelector('input');
    if (input) input.setAttribute('id', binding.value);
  },
};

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
const singleSelectValue = shallowRef<SelectValue>('frontend');
const multiSelectValue = shallowRef<SelectValue>(['frontend', 'backend']);
const agreeChecked = ref(true);
const notifySwitch = ref(true);
const frameworkValue = ref<string | number | boolean>('vue');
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

const radioOptions = computed<RadioOption[]>(() => [
  { label: $t('demo.toggles.vue'), value: 'vue' },
  { label: $t('demo.toggles.react'), value: 'react' },
  { label: $t('demo.toggles.angular'), value: 'angular' },
]);

const dropdownOptions = computed<DropdownOption[]>(() => [
  { content: $t('demo.dropdown.edit'), value: 'edit' },
  { content: $t('demo.dropdown.duplicate'), value: 'duplicate' },
  { content: $t('demo.dropdown.archive'), value: 'archive' },
]);

const tableRows = computed<DemoRow[]>(() => [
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
]);

const pageSize = 3;
const pagedRows = computed(() => {
  const start = (tablePage.value - 1) * pageSize;

  return tableRows.value.slice(start, start + pageSize);
});

const tableColumns = computed<PrimaryTableCol[]>(() => [
  { colKey: 'id', title: $t('demo.table.id'), width: 72 },
  { colKey: 'name', title: $t('demo.table.name') },
  { colKey: 'department', title: $t('demo.table.department') },
  {
    colKey: 'status',
    title: $t('demo.table.status'),
    cell: (_h, { row }) => {
      const status = (row as DemoRow).status;
      return h(
        Tag,
        {
          size: 'small',
          theme: status === 'active' ? 'success' : 'warning',
          variant: 'light',
        },
        () =>
          status === 'active'
            ? $t('demo.table.active')
            : $t('demo.table.paused'),
      );
    },
  },
  { colKey: 'updatedAt', title: $t('demo.table.updatedAt') },
]);

/** 用定时器模拟一次异步提交，展示 loading 态。 */
function simulateLoading(): void {
  buttonLoading.value = true;
  globalThis.setTimeout(() => {
    buttonLoading.value = false;
  }, 1200);
}

function handleDelete(): void {
  deleteConfirmed.value = true;
}

function handleDropdownClick(item: DropdownOption): void {
  dropdownSelection.value = String(item.value ?? '');
}
</script>

<template>
  <section class="mx-auto max-w-7xl space-y-5">
    <div class="space-y-2">
      <h1 class="text-3xl font-semibold tracking-tight">
        {{ $t('route.demo') }}
      </h1>
      <p class="text-muted-foreground block text-sm leading-6">
        {{ $t('demo.description') }}
      </p>
    </div>

    <div class="grid gap-4 lg:grid-cols-2">
      <Card :title="$t('demo.sections.buttons.title')">
        <p class="text-muted-foreground block text-xs leading-5">
          {{ $t('demo.sections.buttons.desc') }}
        </p>
        <div class="mt-4 space-y-3">
          <div class="flex flex-wrap items-center gap-2">
            <Button>{{ $t('demo.buttons.default') }}</Button>
            <Button theme="primary">{{ $t('demo.buttons.primary') }}</Button>
            <Button theme="success">{{ $t('demo.buttons.success') }}</Button>
            <Button theme="warning">{{ $t('demo.buttons.warning') }}</Button>
            <Button theme="danger">{{ $t('demo.buttons.danger') }}</Button>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <Button size="small">{{ $t('demo.buttons.small') }}</Button>
            <Button>{{ $t('demo.buttons.medium') }}</Button>
            <Button size="large">{{ $t('demo.buttons.large') }}</Button>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <Button variant="outline">
              {{ $t('demo.buttons.outline') }}
            </Button>
            <Button variant="dashed">{{ $t('demo.buttons.dashed') }}</Button>
            <Button theme="primary" variant="text">
              {{ $t('demo.buttons.text') }}
            </Button>
            <Button shape="round">{{ $t('demo.buttons.round') }}</Button>
            <Button
              :aria-label="$t('demo.buttons.circle')"
              shape="circle"
              variant="outline"
            >
              <template #icon>
                <QinIcon class="size-4" icon="lucide:plus" />
              </template>
            </Button>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <Button disabled>{{ $t('demo.buttons.disabled') }}</Button>
            <Button
              :loading="buttonLoading"
              theme="primary"
              @click="simulateLoading"
            >
              {{ $t('demo.buttons.loading') }}
            </Button>
          </div>
        </div>
      </Card>

      <Card :title="$t('demo.sections.inputs.title')">
        <p class="text-muted-foreground block text-xs leading-5">
          {{ $t('demo.sections.inputs.desc') }}
        </p>
        <div class="mt-4 space-y-3">
          <label class="text-muted-foreground block text-xs" for="demo-input">
            {{ $t('demo.inputs.clearable') }}
          </label>
          <Input
            v-model="inputValue"
            v-td-input-id="'demo-input'"
            clearable
            :placeholder="$t('demo.inputs.placeholder')"
          />
          <label
            class="text-muted-foreground block text-xs"
            for="demo-input-disabled"
          >
            {{ $t('demo.inputs.disabled') }}
          </label>
          <Input
            v-td-input-id="'demo-input-disabled'"
            :placeholder="$t('demo.inputs.disabled')"
            :value="$t('demo.inputs.disabledValue')"
            disabled
          />
          <label
            class="text-muted-foreground block text-xs"
            for="demo-input-password"
          >
            {{ $t('demo.inputs.password') }}
          </label>
          <Input
            v-model="passwordValue"
            v-td-input-id="'demo-input-password'"
            :placeholder="$t('demo.inputs.password')"
            type="password"
          />
        </div>
      </Card>

      <Card :title="$t('demo.sections.textarea.title')">
        <p class="text-muted-foreground block text-xs leading-5">
          {{ $t('demo.sections.textarea.desc') }}
        </p>
        <div class="mt-4">
          <Textarea
            v-model="textareaValue"
            :maxlength="200"
            :placeholder="$t('demo.textarea.placeholder')"
            :autosize="{ minRows: 3, maxRows: 5 }"
          />
          <p class="text-muted-foreground mt-2 block text-xs">
            {{ $t('demo.textarea.length', { count: textareaValue.length }) }}
          </p>
        </div>
      </Card>

      <Card :title="$t('demo.sections.selects.title')">
        <p class="text-muted-foreground block text-xs leading-5">
          {{ $t('demo.sections.selects.desc') }}
        </p>
        <div class="mt-4 space-y-3">
          <Select
            v-model="singleSelectValue"
            clearable
            :options="selectOptions"
            :placeholder="$t('demo.selects.single')"
          />
          <Select
            v-model="multiSelectValue"
            clearable
            :min-collapsed-num="1"
            multiple
            :options="selectOptions"
            :placeholder="$t('demo.selects.multiple')"
          />
        </div>
      </Card>

      <Card :title="$t('demo.sections.toggles.title')">
        <p class="text-muted-foreground block text-xs leading-5">
          {{ $t('demo.sections.toggles.desc') }}
        </p>
        <div class="mt-4 grid gap-5 sm:grid-cols-3">
          <div class="space-y-2">
            <p class="text-muted-foreground block text-xs font-medium">
              {{ $t('demo.toggles.checkbox') }}
            </p>
            <Checkbox v-model="agreeChecked">
              {{ $t('demo.toggles.checkboxLabel') }}
            </Checkbox>
          </div>
          <div class="space-y-2">
            <p class="text-muted-foreground block text-xs font-medium">
              {{ $t('demo.toggles.switch') }}
            </p>
            <div class="flex items-center gap-2">
              <Switch
                v-model="notifySwitch"
                :aria-checked="notifySwitch"
                :aria-label="$t('demo.toggles.switchLabel')"
                role="switch"
              />
              <span class="text-muted-foreground text-xs">
                {{
                  notifySwitch ? $t('demo.toggles.on') : $t('demo.toggles.off')
                }}
              </span>
            </div>
          </div>
          <div class="space-y-2">
            <p class="text-muted-foreground block text-xs font-medium">
              {{ $t('demo.toggles.radio') }}
            </p>
            <RadioGroup
              v-model="frameworkValue"
              :options="radioOptions"
              variant="default-filled"
            />
          </div>
        </div>
      </Card>

      <Card class="lg:col-span-2" :title="$t('demo.sections.tabs.title')">
        <p class="text-muted-foreground block text-xs leading-5">
          {{ $t('demo.sections.tabs.desc') }}
        </p>
        <Tabs v-model="activeTab" class="mt-2" theme="card">
          <TabPanel value="overview" :label="$t('demo.tabs.overview')">
            <p class="text-muted-foreground block text-sm leading-6">
              {{ $t('demo.tabs.overviewContent') }}
            </p>
          </TabPanel>
          <TabPanel value="usage" :label="$t('demo.tabs.usage')">
            <p class="text-muted-foreground block text-sm leading-6">
              {{ $t('demo.tabs.usageContent') }}
            </p>
          </TabPanel>
          <TabPanel value="settings" :label="$t('demo.tabs.settings')">
            <p class="text-muted-foreground block text-sm leading-6">
              {{ $t('demo.tabs.settingsContent') }}
            </p>
          </TabPanel>
        </Tabs>
      </Card>

      <Card class="lg:col-span-2" :title="$t('demo.sections.table.title')">
        <p class="text-muted-foreground block text-xs leading-5">
          {{ $t('demo.sections.table.desc') }}
        </p>
        <div class="mt-4">
          <Table
            hover
            row-key="id"
            size="small"
            stripe
            :columns="tableColumns"
            :data="pagedRows"
          />
        </div>
        <div class="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p class="text-muted-foreground text-xs">
            {{ $t('demo.table.total', { total: tableRows.length }) }}
          </p>
          <Pagination
            v-model="tablePage"
            :page-size="pageSize"
            :total="tableRows.length"
          />
        </div>
      </Card>

      <Card :title="$t('demo.sections.tags.title')">
        <p class="text-muted-foreground block text-xs leading-5">
          {{ $t('demo.sections.tags.desc') }}
        </p>
        <div class="mt-4 flex flex-wrap items-center gap-2">
          <Tag>{{ $t('demo.tags.default') }}</Tag>
          <Tag theme="primary">{{ $t('demo.tags.primary') }}</Tag>
          <Tag theme="success">{{ $t('demo.tags.success') }}</Tag>
          <Tag theme="warning">{{ $t('demo.tags.warning') }}</Tag>
          <Tag theme="danger">{{ $t('demo.tags.danger') }}</Tag>
          <Tag theme="primary" variant="outline">
            {{ $t('demo.tags.outline') }}
          </Tag>
          <Tag shape="round" theme="success" variant="light-outline">
            {{ $t('demo.tags.round') }}
          </Tag>
        </div>
      </Card>

      <Card :title="$t('demo.sections.card.title')">
        <p class="text-muted-foreground block text-xs leading-5">
          {{ $t('demo.sections.card.desc') }}
        </p>
        <div class="mt-4">
          <Card
            hover-shadow
            size="small"
            :title="$t('demo.card.title')"
            :bordered="true"
          >
            <p class="text-muted-foreground block text-sm leading-6">
              {{ $t('demo.card.content') }}
            </p>
            <template #footer>
              <div class="flex justify-end">
                <Button size="small" theme="primary" variant="text">
                  {{ $t('demo.card.footer') }}
                </Button>
              </div>
            </template>
          </Card>
        </div>
      </Card>

      <Card :title="$t('demo.sections.empty.title')">
        <p class="text-muted-foreground block text-xs leading-5">
          {{ $t('demo.sections.empty.desc') }}
        </p>
        <Empty class="mt-4" :description="$t('demo.empty.description')" />
      </Card>

      <Card :title="$t('demo.sections.skeleton.title')">
        <p class="text-muted-foreground block text-xs leading-5">
          {{ $t('demo.sections.skeleton.desc') }}
        </p>
        <div class="mt-4">
          <Skeleton animation="gradient" theme="avatar-text" />
        </div>
      </Card>

      <Card class="lg:col-span-2" :title="$t('demo.sections.dialogs.title')">
        <p class="text-muted-foreground block text-xs leading-5">
          {{ $t('demo.sections.dialogs.desc') }}
        </p>
        <div class="mt-4 flex flex-wrap items-center gap-3">
          <Button theme="primary" @click="modalVisible = true">
            {{ $t('demo.dialogs.openModal') }}
          </Button>
          <Popconfirm
            :content="$t('demo.dialogs.popconfirmContent')"
            theme="danger"
            @confirm="handleDelete"
          >
            <Button theme="danger" variant="outline">
              {{ $t('demo.dialogs.popconfirmTrigger') }}
            </Button>
          </Popconfirm>
        </div>
        <p
          v-if="deleteConfirmed"
          class="text-muted-foreground mt-3 block text-xs"
        >
          {{ $t('demo.dialogs.deleted') }}
        </p>

        <Dialog
          v-model:visible="modalVisible"
          :header="$t('demo.dialogs.modalTitle')"
          width="480px"
        >
          <p class="block text-sm leading-6">
            {{ $t('demo.dialogs.modalContent') }}
          </p>
          <template #footer>
            <div class="flex justify-end gap-2">
              <Button @click="modalVisible = false">
                {{ $t('demo.dialogs.cancel') }}
              </Button>
              <Button theme="primary" @click="modalVisible = false">
                {{ $t('demo.dialogs.confirm') }}
              </Button>
            </div>
          </template>
        </Dialog>
      </Card>

      <Card :title="$t('demo.sections.tooltip.title')">
        <p class="text-muted-foreground block text-xs leading-5">
          {{ $t('demo.sections.tooltip.desc') }}
        </p>
        <div class="mt-4">
          <Tooltip :content="$t('demo.tooltip.content')" placement="top">
            <Button variant="dashed">{{ $t('demo.tooltip.trigger') }}</Button>
          </Tooltip>
        </div>
      </Card>

      <Card :title="$t('demo.sections.dropdown.title')">
        <p class="text-muted-foreground block text-xs leading-5">
          {{ $t('demo.sections.dropdown.desc') }}
        </p>
        <div class="mt-4">
          <Dropdown
            :options="dropdownOptions"
            trigger="click"
            @click="handleDropdownClick"
          >
            <Button>
              {{ $t('demo.dropdown.trigger') }}
              <template #suffix>
                <QinIcon class="size-4" icon="lucide:chevron-down" />
              </template>
            </Button>
          </Dropdown>
          <p
            v-if="dropdownSelection"
            class="text-muted-foreground mt-3 block text-xs"
          >
            {{
              $t('demo.dropdown.selected', {
                action: $t(`demo.dropdown.${dropdownSelection}`),
              })
            }}
          </p>
        </div>
      </Card>
    </div>
  </section>
</template>
