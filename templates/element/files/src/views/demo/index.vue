<!--
  组件演示

  按类型罗列 element-plus 的常用控件，每个分区用 ElCard 包起来并配一句说明。
  页面不接后端：表格、标签、下拉菜单的数据都是写死的演示数据，交互只改本地状态。
  外观完全交给 element-plus，不覆盖 .el-* 内部类名。
-->
<script setup lang="ts">
import {
  ElButton,
  ElCard,
  ElCheckbox,
  ElDialog,
  ElDropdown,
  ElDropdownItem,
  ElDropdownMenu,
  ElEmpty,
  ElInput,
  ElMessage,
  ElMessageBox,
  ElOption,
  ElPagination,
  ElRadio,
  ElRadioGroup,
  ElSelect,
  ElSkeleton,
  ElSwitch,
  ElTabPane,
  ElTable,
  ElTableColumn,
  ElTag,
  ElTabs,
  ElTooltip,
} from 'element-plus';
import { computed, ref } from 'vue';

import { QinIcon } from '@/components/core/base';
import { $t } from '@/locales';

defineOptions({ name: 'DemoComponentsPage' });

type TagType = 'primary' | 'success' | 'info' | 'warning' | 'danger';

interface DemoRow {
  createdAt: string;
  id: number;
  name: string;
  role: string;
  status: 'disabled' | 'enabled';
}

interface TagItem {
  key: string;
  label: string;
  type: TagType;
}

/** 表格固定 5 行，分页只用于展示组件形态。 */
const rows: DemoRow[] = [
  {
    id: 1,
    name: '张伟',
    role: '超级管理员',
    status: 'enabled',
    createdAt: '2024-05-01 09:12',
  },
  {
    id: 2,
    name: '李雷',
    role: '运营',
    status: 'enabled',
    createdAt: '2024-05-03 14:26',
  },
  {
    id: 3,
    name: '韩梅梅',
    role: '财务',
    status: 'disabled',
    createdAt: '2024-05-08 10:05',
  },
  {
    id: 4,
    name: '王强',
    role: '访客',
    status: 'enabled',
    createdAt: '2024-05-12 18:40',
  },
  {
    id: 5,
    name: '赵敏',
    role: '审计',
    status: 'disabled',
    createdAt: '2024-05-20 08:33',
  },
];

const inputValue = ref('');
const disabledValue = ref('只读的演示内容');
const clearableValue = ref('');
const passwordValue = ref('');
const textareaValue = ref('');
const selectValue = ref('option-1');
const multiValues = ref<string[]>(['option-1', 'option-3']);
const checked = ref(true);
const switchValue = ref(true);
const radioValue = ref('a');
const activeTab = ref('overview');
const page = ref(1);
const pageSize = ref(5);
const dialogVisible = ref(false);
const skeletonLoading = ref(true);

const selectOptions = computed(() => [
  { label: $t('demo.select.option1'), value: 'option-1' },
  { label: $t('demo.select.option2'), value: 'option-2' },
  { label: $t('demo.select.option3'), value: 'option-3' },
  { label: $t('demo.select.option4'), value: 'option-4' },
]);

const tags = computed<TagItem[]>(() => [
  { key: 'primary', type: 'primary', label: $t('demo.tag.primary') },
  { key: 'success', type: 'success', label: $t('demo.tag.success') },
  { key: 'info', type: 'info', label: $t('demo.tag.info') },
  { key: 'warning', type: 'warning', label: $t('demo.tag.warning') },
  { key: 'danger', type: 'danger', label: $t('demo.tag.danger') },
]);

function statusLabel(status: DemoRow['status']): string {
  return status === 'enabled'
    ? $t('demo.table.enabled')
    : $t('demo.table.disabled');
}

function openDialog(): void {
  dialogVisible.value = true;
}

function confirmDialog(): void {
  dialogVisible.value = false;
  ElMessage.success($t('demo.dialog.confirmed'));
}

function handleEmptyAction(): void {
  ElMessage.info($t('demo.empty.actionDone'));
}

function handleDropdown(command: string | number | object): void {
  ElMessage.info($t('demo.dropdown.picked', { command: String(command) }));
}

async function confirmMessageBox(): Promise<void> {
  try {
    await ElMessageBox.confirm(
      $t('demo.messageBox.message'),
      $t('demo.messageBox.title'),
      {
        cancelButtonText: $t('common.cancel'),
        confirmButtonText: $t('common.confirm'),
        type: 'warning',
      },
    );
    ElMessage.success($t('demo.messageBox.confirmed'));
  } catch {
    ElMessage.info($t('demo.messageBox.canceled'));
  }
}
</script>

<template>
  <section class="mx-auto max-w-7xl space-y-5">
    <div class="space-y-2">
      <h1 class="text-3xl font-semibold tracking-tight">
        {{ $t('route.demo') }}
      </h1>
      <p class="text-muted-foreground mt-2 max-w-2xl text-sm leading-6">
        {{ $t('demo.subtitle') }}
      </p>
    </div>

    <!-- 按钮 -->
    <ElCard :header="$t('demo.sections.button.title')" shadow="never">
      <p class="text-muted-foreground text-xs">
        {{ $t('demo.sections.button.description') }}
      </p>
      <div class="mt-3 flex flex-wrap items-center gap-2">
        <ElButton type="primary">{{ $t('demo.button.primary') }}</ElButton>
        <ElButton type="success">{{ $t('demo.button.success') }}</ElButton>
        <ElButton type="warning">{{ $t('demo.button.warning') }}</ElButton>
        <ElButton type="danger">{{ $t('demo.button.danger') }}</ElButton>
        <ElButton type="info">{{ $t('demo.button.info') }}</ElButton>
      </div>
      <div class="mt-3 flex flex-wrap items-center gap-2">
        <ElButton plain type="primary">{{ $t('demo.button.plain') }}</ElButton>
        <ElButton round type="primary">{{ $t('demo.button.round') }}</ElButton>
        <ElButton type="primary">
          <template #icon>
            <QinIcon class="size-4" icon="lucide:plus" />
          </template>
          {{ $t('demo.button.withIcon') }}
        </ElButton>
        <ElTooltip :content="$t('demo.tooltip.content')" placement="top">
          <ElButton circle type="primary">
            <QinIcon class="size-4" icon="lucide:search" />
          </ElButton>
        </ElTooltip>
        <ElButton disabled type="primary">
          {{ $t('demo.button.disabled') }}
        </ElButton>
        <ElButton loading type="primary">
          {{ $t('demo.button.loading') }}
        </ElButton>
      </div>
    </ElCard>

    <!-- 输入框 -->
    <ElCard :header="$t('demo.sections.input.title')" shadow="never">
      <p class="text-muted-foreground text-xs">
        {{ $t('demo.sections.input.description') }}
      </p>
      <div class="mt-3 grid gap-3 sm:grid-cols-2">
        <ElInput
          v-model="inputValue"
          :placeholder="$t('demo.input.placeholder')"
        />
        <ElInput :model-value="disabledValue" disabled />
        <ElInput
          v-model="clearableValue"
          :placeholder="$t('demo.input.clearable')"
          clearable
        />
        <ElInput
          v-model="passwordValue"
          :placeholder="$t('demo.input.password')"
          show-password
          type="password"
        />
      </div>
      <ElInput
        v-model="textareaValue"
        :placeholder="$t('demo.input.textarea')"
        :rows="3"
        class="mt-3"
        type="textarea"
      />
    </ElCard>

    <!-- 选择器 -->
    <ElCard :header="$t('demo.sections.select.title')" shadow="never">
      <p class="text-muted-foreground text-xs">
        {{ $t('demo.sections.select.description') }}
      </p>
      <div class="mt-3 grid gap-3 sm:grid-cols-2">
        <ElSelect v-model="selectValue" :placeholder="$t('demo.select.single')">
          <ElOption
            v-for="option in selectOptions"
            :key="option.value"
            :label="option.label"
            :value="option.value"
          />
        </ElSelect>
        <ElSelect
          v-model="multiValues"
          :placeholder="$t('demo.select.multiple')"
          collapse-tags
          multiple
        >
          <ElOption
            v-for="option in selectOptions"
            :key="option.value"
            :label="option.label"
            :value="option.value"
          />
        </ElSelect>
      </div>
    </ElCard>

    <!-- 选择控件 -->
    <ElCard :header="$t('demo.sections.choice.title')" shadow="never">
      <p class="text-muted-foreground text-xs">
        {{ $t('demo.sections.choice.description') }}
      </p>
      <div class="mt-3 flex flex-wrap items-center gap-6">
        <ElCheckbox v-model="checked">
          {{ $t('demo.choice.checkbox') }}
        </ElCheckbox>
        <div class="flex items-center gap-2">
          <ElSwitch v-model="switchValue" />
          <span class="text-sm">{{ $t('demo.choice.switch') }}</span>
        </div>
        <ElRadioGroup v-model="radioValue">
          <ElRadio value="a">{{ $t('demo.choice.radioA') }}</ElRadio>
          <ElRadio value="b">{{ $t('demo.choice.radioB') }}</ElRadio>
        </ElRadioGroup>
      </div>
    </ElCard>

    <!-- 标签页 -->
    <ElCard :header="$t('demo.sections.tabs.title')" shadow="never">
      <p class="text-muted-foreground text-xs">
        {{ $t('demo.sections.tabs.description') }}
      </p>
      <ElTabs v-model="activeTab" class="mt-3">
        <ElTabPane :label="$t('demo.tabs.overview')" name="overview">
          <p class="text-muted-foreground text-sm leading-6">
            {{ $t('demo.tabs.overviewContent') }}
          </p>
        </ElTabPane>
        <ElTabPane :label="$t('demo.tabs.config')" name="config">
          <p class="text-muted-foreground text-sm leading-6">
            {{ $t('demo.tabs.configContent') }}
          </p>
        </ElTabPane>
        <ElTabPane :label="$t('demo.tabs.logs')" name="logs">
          <p class="text-muted-foreground text-sm leading-6">
            {{ $t('demo.tabs.logsContent') }}
          </p>
        </ElTabPane>
      </ElTabs>
    </ElCard>

    <!-- 表格 + 分页 -->
    <ElCard :header="$t('demo.sections.table.title')" shadow="never">
      <p class="text-muted-foreground text-xs">
        {{ $t('demo.sections.table.description') }}
      </p>
      <ElTable class="mt-3" :data="rows" stripe>
        <ElTableColumn :label="$t('demo.table.name')" min-width="120">
          <template #default="{ row }">
            <span class="font-medium">{{ row.name }}</span>
          </template>
        </ElTableColumn>
        <ElTableColumn :label="$t('demo.table.role')" min-width="140">
          <template #default="{ row }">
            <span class="text-muted-foreground">{{ row.role }}</span>
          </template>
        </ElTableColumn>
        <ElTableColumn :label="$t('demo.table.status')" min-width="100">
          <template #default="{ row }">
            <ElTag
              disable-transitions
              :type="row.status === 'enabled' ? 'success' : 'info'"
            >
              {{ statusLabel(row.status) }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn
          :label="$t('demo.table.createdAt')"
          prop="createdAt"
          min-width="180"
        />
      </ElTable>
      <div class="mt-4 flex justify-end">
        <ElPagination
          v-model:current-page="page"
          :page-size="pageSize"
          :total="rows.length"
          layout="prev, pager, next"
        />
      </div>
    </ElCard>

    <!-- 标签 -->
    <ElCard :header="$t('demo.sections.tag.title')" shadow="never">
      <p class="text-muted-foreground text-xs">
        {{ $t('demo.sections.tag.description') }}
      </p>
      <div class="mt-3 flex flex-wrap items-center gap-2">
        <ElTag
          v-for="item in tags"
          :key="item.key"
          disable-transitions
          :type="item.type"
        >
          {{ item.label }}
        </ElTag>
      </div>
    </ElCard>

    <!-- 卡片 -->
    <ElCard :header="$t('demo.sections.card.title')" shadow="never">
      <p class="text-muted-foreground text-xs">
        {{ $t('demo.sections.card.description') }}
      </p>
      <ElCard class="mt-3" shadow="never">
        <template #header>
          <span class="text-sm font-semibold">{{
            $t('demo.card.header')
          }}</span>
        </template>
        <p class="text-muted-foreground text-sm leading-6">
          {{ $t('demo.card.content') }}
        </p>
        <template #footer>
          <span class="text-muted-foreground text-xs">
            {{ $t('demo.card.footer') }}
          </span>
        </template>
      </ElCard>
    </ElCard>

    <!-- 空状态 -->
    <ElCard :header="$t('demo.sections.empty.title')" shadow="never">
      <p class="text-muted-foreground text-xs">
        {{ $t('demo.sections.empty.description') }}
      </p>
      <ElEmpty class="mt-3" :description="$t('demo.empty.description')">
        <ElButton type="primary" @click="handleEmptyAction">
          {{ $t('demo.empty.action') }}
        </ElButton>
      </ElEmpty>
    </ElCard>

    <!-- 骨架屏 -->
    <ElCard :header="$t('demo.sections.skeleton.title')" shadow="never">
      <p class="text-muted-foreground text-xs">
        {{ $t('demo.sections.skeleton.description') }}
      </p>
      <ElSkeleton class="mt-3" :loading="skeletonLoading" :rows="3" animated>
        <div class="space-y-2">
          <p class="text-sm leading-6">{{ $t('demo.skeleton.content') }}</p>
          <p class="text-muted-foreground text-xs">
            {{ $t('demo.skeleton.hint') }}
          </p>
        </div>
      </ElSkeleton>
      <div class="mt-4 flex items-center gap-2">
        <ElSwitch v-model="skeletonLoading" />
        <span class="text-muted-foreground text-xs">
          {{ $t('demo.skeleton.toggle') }}
        </span>
      </div>
    </ElCard>

    <!-- 对话框 -->
    <ElCard :header="$t('demo.sections.dialog.title')" shadow="never">
      <p class="text-muted-foreground text-xs">
        {{ $t('demo.sections.dialog.description') }}
      </p>
      <div class="mt-3 flex flex-wrap items-center gap-2">
        <ElButton type="primary" @click="openDialog">
          {{ $t('demo.dialog.open') }}
        </ElButton>
        <ElButton @click="confirmMessageBox">
          {{ $t('demo.dialog.confirm') }}
        </ElButton>
      </div>
      <ElDialog v-model="dialogVisible" :title="$t('demo.dialog.title')">
        <p class="text-sm leading-6">{{ $t('demo.dialog.content') }}</p>
        <template #footer>
          <ElButton @click="dialogVisible = false">
            {{ $t('common.cancel') }}
          </ElButton>
          <ElButton type="primary" @click="confirmDialog">
            {{ $t('common.confirm') }}
          </ElButton>
        </template>
      </ElDialog>
    </ElCard>

    <!-- 文字提示 -->
    <ElCard :header="$t('demo.sections.tooltip.title')" shadow="never">
      <p class="text-muted-foreground text-xs">
        {{ $t('demo.sections.tooltip.description') }}
      </p>
      <div class="mt-3 flex flex-wrap items-center gap-2">
        <ElTooltip :content="$t('demo.tooltip.content')" placement="top">
          <ElButton>{{ $t('demo.tooltip.trigger') }}</ElButton>
        </ElTooltip>
        <ElTooltip
          :content="$t('demo.tooltip.content')"
          effect="dark"
          placement="bottom"
        >
          <ElButton plain type="primary">
            {{ $t('demo.tooltip.trigger') }}
          </ElButton>
        </ElTooltip>
      </div>
    </ElCard>

    <!-- 下拉菜单 -->
    <ElCard :header="$t('demo.sections.dropdown.title')" shadow="never">
      <p class="text-muted-foreground text-xs">
        {{ $t('demo.sections.dropdown.description') }}
      </p>
      <ElDropdown class="mt-3" @command="handleDropdown">
        <ElButton>
          {{ $t('demo.dropdown.trigger') }}
          <template #icon>
            <QinIcon class="size-4" icon="lucide:chevron-down" />
          </template>
        </ElButton>
        <template #dropdown>
          <ElDropdownMenu>
            <ElDropdownItem command="edit">
              {{ $t('demo.dropdown.edit') }}
            </ElDropdownItem>
            <ElDropdownItem command="copy">
              {{ $t('demo.dropdown.copy') }}
            </ElDropdownItem>
            <ElDropdownItem command="delete" divided>
              {{ $t('demo.dropdown.delete') }}
            </ElDropdownItem>
          </ElDropdownMenu>
        </template>
      </ElDropdown>
    </ElCard>
  </section>
</template>
