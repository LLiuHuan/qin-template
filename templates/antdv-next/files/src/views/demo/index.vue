<!--
  组件演示（antdv-next 版）

  这个页面是「组件用法速查」：每个 Card 只演示一类组件，说明文字写清关键 props，
  业务页可以整块复制后再替换数据。

  实现约束（与生成器的约定保持一致）：
  - 页面只使用 antdv-next 自己的组件，全部显式命名导入；没有 app.use() 全局注册，
    主题与语言由 App.vue 的 ConfigProvider 统一提供，这里不再包一层 ConfigProvider；
  - 不覆盖库的外观：没有 !important、没有 :deep()、不写 .ant-* 内部类选择器，
    布局与间距只作用于自己的容器（Tailwind utility）；
  - antdv-next 的 Button 默认 autoInsertSpace = true，两个汉字的文案会被拆出空格，
    因此按钮文案统一用 <span> 包裹；
  - Tabs 沿用 TabPane 声明式写法，antdv-next 也支持 items 数组；
  - Dropdown 用 `menu` prop 描述菜单项（不是 #overlay 插槽），点击结果从 @menu-click 取；
  - Form 会自己渲染 <form> 并接管提交事件，需要提交时用 @finish 而不是 @submit.prevent
    （本页未使用 Form，登录页是参考实现）。
-->
<script setup lang="ts">
import {
  App,
  Button,
  Card,
  Checkbox,
  CheckboxGroup,
  Dropdown,
  Empty,
  Input,
  Modal,
  Pagination,
  Popconfirm,
  Radio,
  RadioGroup,
  Select,
  Skeleton,
  Space,
  Switch,
  Table,
  TabPane,
  Tabs,
  Tag,
  Tooltip,
} from 'antdv-next';
import type { TableColumnsType } from 'antdv-next';
import { computed, ref } from 'vue';

import { $t } from '@/locales';

defineOptions({ name: 'DemoPage' });

/// message 必须通过 AntApp 上下文获取，静态导入的 message 拿不到页面主题。
const { message } = App.useApp();

const inputValue = ref('');
const passwordValue = ref('');
const textareaValue = ref('');
const clearableValue = ref<string>('');
const singleRole = ref<string>('editor');
const multiPermissions = ref<string[]>(['read', 'write']);
const checkedValues = ref<string[]>(['notice']);
const switchChecked = ref(true);
const radioValue = ref('daily');
const activeTab = ref('overview');
const tablePage = ref(1);
const loadingButton = ref(false);
const modalOpen = ref(false);
const tagVisible = ref(true);

/** Select 的选项文本跟随语言切换，value 保持稳定，提交时再映射业务值。 */
const roleOptions = computed(() => [
  { label: $t('demo.select.roleAdmin'), value: 'admin' },
  { label: $t('demo.select.roleEditor'), value: 'editor' },
  { label: $t('demo.select.roleViewer'), value: 'viewer' },
]);

const permissionOptions = computed(() => [
  { label: $t('demo.select.permRead'), value: 'read' },
  { label: $t('demo.select.permWrite'), value: 'write' },
  { label: $t('demo.select.permAudit'), value: 'audit' },
]);

interface DemoRow {
  createdAt: string;
  key: string;
  name: string;
  role: string;
  status: string;
}

/** 5 行静态数据：表格只演示列定义与渲染，不请求接口。 */
const tableRows = computed<DemoRow[]>(() => [
  {
    createdAt: '2025-03-02 09:12',
    key: '1',
    name: $t('demo.table.row1Name'),
    role: $t('demo.select.roleAdmin'),
    status: $t('demo.table.statusEnabled'),
  },
  {
    createdAt: '2025-03-05 14:30',
    key: '2',
    name: $t('demo.table.row2Name'),
    role: $t('demo.select.roleEditor'),
    status: $t('demo.table.statusEnabled'),
  },
  {
    createdAt: '2025-03-08 10:05',
    key: '3',
    name: $t('demo.table.row3Name'),
    role: $t('demo.select.roleViewer'),
    status: $t('demo.table.statusDisabled'),
  },
  {
    createdAt: '2025-03-11 16:48',
    key: '4',
    name: $t('demo.table.row4Name'),
    role: $t('demo.select.roleEditor'),
    status: $t('demo.table.statusEnabled'),
  },
  {
    createdAt: '2025-03-14 08:20',
    key: '5',
    name: $t('demo.table.row5Name'),
    role: $t('demo.select.roleViewer'),
    status: $t('demo.table.statusDisabled'),
  },
]);

/** 列定义放在 script 里，computed 让标题跟着语言切换。 */
const tableColumns = computed<TableColumnsType<DemoRow>>(() => [
  { dataIndex: 'name', key: 'name', title: $t('demo.table.name') },
  { dataIndex: 'role', key: 'role', title: $t('demo.table.role') },
  { dataIndex: 'status', key: 'status', title: $t('demo.table.status') },
  {
    dataIndex: 'createdAt',
    key: 'createdAt',
    title: $t('demo.table.createdAt'),
  },
]);

/**
 * Dropdown 的菜单用 menu prop 描述（antdv-next 没有 #overlay 插槽），
 * 点击结果统一从组件的 @menu-click 拿到，和 Menu 组件共用一个 info 结构。
 */
const dropdownMenu = computed(() => ({
  items: [
    { key: 'profile', label: $t('demo.dropdown.profile') },
    { key: 'settings', label: $t('demo.dropdown.settings') },
    { type: 'divider' as const },
    { key: 'logout', label: $t('demo.dropdown.logout') },
  ],
}));

/** loading 是受控的，演示「点击后请求 → 结束」的常见写法。 */
function handleLoadingButton(): void {
  loadingButton.value = true;
  setTimeout(() => {
    loadingButton.value = false;
  }, 1200);
}

function handleModalOk(): void {
  modalOpen.value = false;
  message.success($t('demo.modal.saved'));
}

function handleConfirmDelete(): void {
  message.success($t('demo.modal.deleted'));
}

function handleEmptyAction(): void {
  message.success($t('demo.empty.created'));
}

function handleMenuClick(info: { key: string | number }): void {
  message.info(
    $t('demo.dropdown.clicked', {
      item: $t(`demo.dropdown.${String(info.key)}`),
    }),
  );
}
</script>

<template>
  <div class="mx-auto max-w-7xl space-y-4">
    <div>
      <h1 class="text-2xl font-semibold tracking-tight">
        {{ $t('route.demo') }}
      </h1>
      <p class="text-muted-foreground mt-1 max-w-3xl text-sm leading-6">
        {{ $t('demo.intro') }}
      </p>
      <p class="text-muted-foreground mt-1 max-w-3xl text-xs leading-5">
        {{ $t('demo.note') }}
      </p>
    </div>

    <div class="grid gap-4 xl:grid-cols-2">
      <Card :title="$t('demo.button.title')">
        <p class="text-muted-foreground mb-4 text-xs leading-5">
          {{ $t('demo.button.description') }}
        </p>
        <Space wrap>
          <Button type="primary">
            <span>{{ $t('demo.button.primary') }}</span>
          </Button>
          <Button>
            <span>{{ $t('demo.button.default') }}</span>
          </Button>
          <Button type="dashed">
            <span>{{ $t('demo.button.dashed') }}</span>
          </Button>
          <Button type="text">
            <span>{{ $t('demo.button.text') }}</span>
          </Button>
          <Button type="link">
            <span>{{ $t('demo.button.link') }}</span>
          </Button>
        </Space>
        <p class="text-muted-foreground mt-3 mb-2 text-xs leading-5">
          {{ $t('demo.button.variantDescription') }}
        </p>
        <Space wrap>
          <Button color="primary" variant="outlined">
            <span>{{ $t('demo.button.variantOutlined') }}</span>
          </Button>
          <Button color="primary" variant="solid">
            <span>{{ $t('demo.button.variantSolid') }}</span>
          </Button>
          <Button color="primary" variant="filled">
            <span>{{ $t('demo.button.variantFilled') }}</span>
          </Button>
          <Button variant="dashed">
            <span>{{ $t('demo.button.variantDashed') }}</span>
          </Button>
          <Button variant="text">
            <span>{{ $t('demo.button.variantText') }}</span>
          </Button>
          <Button variant="link">
            <span>{{ $t('demo.button.variantLink') }}</span>
          </Button>
        </Space>
        <Space class="mt-3" wrap>
          <Button danger type="primary">
            <span>{{ $t('demo.button.danger') }}</span>
          </Button>
          <Button ghost type="primary">
            <span>{{ $t('demo.button.ghost') }}</span>
          </Button>
          <Button disabled>
            <span>{{ $t('demo.button.disabled') }}</span>
          </Button>
          <Button :loading="loadingButton" @click="handleLoadingButton">
            <span>{{ $t('demo.button.clickToLoad') }}</span>
          </Button>
        </Space>
        <div class="mt-3">
          <Button block type="primary">
            <span>{{ $t('demo.button.block') }}</span>
          </Button>
        </div>
      </Card>

      <Card :title="$t('demo.input.title')">
        <p class="text-muted-foreground mb-4 text-xs leading-5">
          {{ $t('demo.input.description') }}
        </p>
        <!--
          这里用 flex + gap 而不是 space-y-3：antdv-next 组件自身注入的样式未分层，且带 margin
          重置，优先级高于 Tailwind `@layer utilities` 里靠 margin 实现的 space-y-*，
          相邻输入框会被压成 0 间距；flex + gap 不依赖 margin，间距稳定为 12px。
        -->
        <div class="flex flex-col gap-3">
          <Input
            v-model:value="inputValue"
            :maxlength="64"
            :placeholder="$t('demo.input.placeholder')"
          />
          <Input :value="$t('demo.input.disabledValue')" disabled />
          <Input
            v-model:value="clearableValue"
            allow-clear
            :placeholder="$t('demo.input.clearablePlaceholder')"
          />
          <Input.Password
            v-model:value="passwordValue"
            :placeholder="$t('demo.input.passwordPlaceholder')"
          />
          <Input.TextArea
            v-model:value="textareaValue"
            :maxlength="200"
            :rows="3"
            show-count
            :placeholder="$t('demo.input.textareaPlaceholder')"
          />
        </div>
      </Card>

      <Card :title="$t('demo.select.title')">
        <p class="text-muted-foreground mb-4 text-xs leading-5">
          {{ $t('demo.select.description') }}
        </p>
        <div class="space-y-3">
          <div>
            <p class="text-muted-foreground mb-1 text-xs">
              {{ $t('demo.select.single') }}
            </p>
            <Select
              v-model:value="singleRole"
              allow-clear
              :options="roleOptions"
              :placeholder="$t('demo.select.singlePlaceholder')"
            />
          </div>
          <div>
            <p class="text-muted-foreground mb-1 text-xs">
              {{ $t('demo.select.multiple') }}
            </p>
            <Select
              v-model:value="multiPermissions"
              allow-clear
              mode="multiple"
              :options="permissionOptions"
              :placeholder="$t('demo.select.multiplePlaceholder')"
            />
          </div>
        </div>
      </Card>

      <Card :title="$t('demo.control.title')">
        <p class="text-muted-foreground mb-4 text-xs leading-5">
          {{ $t('demo.control.description') }}
        </p>
        <div class="space-y-4">
          <div>
            <p class="text-muted-foreground mb-1 text-xs">
              {{ $t('demo.control.checkbox') }}
            </p>
            <CheckboxGroup v-model:value="checkedValues">
              <Checkbox value="notice">
                {{ $t('demo.control.notice') }}
              </Checkbox>
              <Checkbox value="email">{{ $t('demo.control.email') }}</Checkbox>
              <Checkbox value="sms">{{ $t('demo.control.sms') }}</Checkbox>
            </CheckboxGroup>
          </div>
          <div>
            <p class="text-muted-foreground mb-1 text-xs">
              {{ $t('demo.control.switch') }}
            </p>
            <div class="flex items-center gap-3 text-sm">
              <Switch v-model:checked="switchChecked" />
              <span>{{ $t('demo.control.switchHint') }}</span>
            </div>
          </div>
          <div>
            <p class="text-muted-foreground mb-1 text-xs">
              {{ $t('demo.control.radio') }}
            </p>
            <RadioGroup v-model:value="radioValue">
              <Radio value="daily">{{ $t('demo.control.radioDaily') }}</Radio>
              <Radio value="weekly">
                {{ $t('demo.control.radioWeekly') }}
              </Radio>
              <Radio value="never">{{ $t('demo.control.radioNever') }}</Radio>
            </RadioGroup>
          </div>
        </div>
      </Card>

      <Card class="xl:col-span-2" :title="$t('demo.tabs.title')">
        <p class="text-muted-foreground mb-4 text-xs leading-5">
          {{ $t('demo.tabs.description') }}
        </p>
        <Tabs v-model:active-key="activeTab">
          <TabPane key="overview" :tab="$t('demo.tabs.overview')">
            <p class="text-sm leading-6">
              {{ $t('demo.tabs.overviewContent') }}
            </p>
          </TabPane>
          <TabPane key="settings" :tab="$t('demo.tabs.settings')">
            <p class="text-sm leading-6">
              {{ $t('demo.tabs.settingsContent') }}
            </p>
          </TabPane>
          <TabPane key="logs" :tab="$t('demo.tabs.logs')">
            <p class="text-sm leading-6">{{ $t('demo.tabs.logsContent') }}</p>
          </TabPane>
        </Tabs>
      </Card>

      <Card class="xl:col-span-2" :title="$t('demo.table.title')">
        <p class="text-muted-foreground mb-4 text-xs leading-5">
          {{ $t('demo.table.description') }}
        </p>
        <Table
          :columns="tableColumns"
          :data-source="tableRows"
          :pagination="false"
          row-key="key"
          size="middle"
        />
        <div class="mt-4 flex flex-wrap items-center justify-between gap-3">
          <span class="text-muted-foreground text-xs">
            {{ $t('demo.table.paginationHint', { size: 5, total: 24 }) }}
          </span>
          <Pagination v-model:current="tablePage" :page-size="5" :total="24" />
        </div>
      </Card>

      <Card :title="$t('demo.tag.title')">
        <p class="text-muted-foreground mb-4 text-xs leading-5">
          {{ $t('demo.tag.description') }}
        </p>
        <Space wrap>
          <Tag color="success">{{ $t('demo.tag.done') }}</Tag>
          <Tag color="processing">{{ $t('demo.tag.processing') }}</Tag>
          <Tag color="warning">{{ $t('demo.tag.pending') }}</Tag>
          <Tag color="error">{{ $t('demo.tag.failed') }}</Tag>
          <Tag>{{ $t('demo.tag.default') }}</Tag>
          <Tag :bordered="false" color="blue">
            {{ $t('demo.tag.default') }}
          </Tag>
        </Space>
        <div class="mt-3 flex items-center gap-3">
          <Tag v-if="tagVisible" closable @close="tagVisible = false">
            {{ $t('demo.tag.closable') }}
          </Tag>
          <Button size="small" type="link" @click="tagVisible = true">
            <span>{{ $t('demo.tag.reset') }}</span>
          </Button>
        </div>
      </Card>

      <Card :title="$t('demo.card.title')">
        <p class="text-muted-foreground mb-4 text-xs leading-5">
          {{ $t('demo.card.description') }}
        </p>
        <!-- 同上：antdv-next 的 Card 自身样式带 margin 重置，space-y-3（靠 margin 实现）失效，改用 flex + gap 保证 12px 间距。 -->
        <div class="flex flex-col gap-3">
          <Card size="small" :title="$t('demo.card.basic')">
            <p class="text-sm leading-6">{{ $t('demo.card.basicContent') }}</p>
          </Card>
          <Card hoverable size="small" :title="$t('demo.card.hoverable')">
            <p class="text-sm leading-6">
              {{ $t('demo.card.hoverableContent') }}
            </p>
          </Card>
          <Card size="small" :title="$t('demo.card.compact')">
            <template #extra>
              <Button size="small" type="link">
                <span>{{ $t('demo.card.extra') }}</span>
              </Button>
            </template>
            <p class="text-sm leading-6">
              {{ $t('demo.card.compactContent') }}
            </p>
          </Card>
        </div>
      </Card>

      <Card :title="$t('demo.empty.title')">
        <p class="text-muted-foreground mb-4 text-xs leading-5">
          {{ $t('demo.empty.description') }}
        </p>
        <Empty :description="$t('demo.empty.emptyDescription')">
          <Button type="primary" @click="handleEmptyAction">
            <span>{{ $t('demo.empty.action') }}</span>
          </Button>
        </Empty>
      </Card>

      <Card :title="$t('demo.skeleton.title')">
        <p class="text-muted-foreground mb-4 text-xs leading-5">
          {{ $t('demo.skeleton.description') }}
        </p>
        <Skeleton active avatar :paragraph="{ rows: 3 }" />
      </Card>

      <Card :title="$t('demo.modal.title')">
        <p class="text-muted-foreground mb-4 text-xs leading-5">
          {{ $t('demo.modal.description') }}
        </p>
        <Space wrap>
          <Button type="primary" @click="modalOpen = true">
            <span>{{ $t('demo.modal.open') }}</span>
          </Button>
          <Popconfirm
            :cancel-text="$t('demo.modal.confirmCancel')"
            :description="$t('demo.modal.confirmDescription')"
            :ok-text="$t('demo.modal.confirmOk')"
            :title="$t('demo.modal.confirmTitle')"
            @confirm="handleConfirmDelete"
          >
            <Button danger>
              <span>{{ $t('demo.modal.confirmOk') }}</span>
            </Button>
          </Popconfirm>
        </Space>
        <Modal
          v-model:open="modalOpen"
          :cancel-text="$t('demo.modal.dialogCancel')"
          :ok-text="$t('demo.modal.dialogOk')"
          :title="$t('demo.modal.dialogTitle')"
          @ok="handleModalOk"
        >
          <p class="text-sm leading-6">{{ $t('demo.modal.dialogContent') }}</p>
        </Modal>
      </Card>

      <Card :title="$t('demo.tooltip.title')">
        <p class="text-muted-foreground mb-4 text-xs leading-5">
          {{ $t('demo.tooltip.description') }}
        </p>
        <Space wrap>
          <Tooltip :title="$t('demo.tooltip.hint')">
            <Button>
              <span>{{ $t('demo.tooltip.trigger') }}</span>
            </Button>
          </Tooltip>
        </Space>
      </Card>

      <Card :title="$t('demo.dropdown.title')">
        <p class="text-muted-foreground mb-4 text-xs leading-5">
          {{ $t('demo.dropdown.description') }}
        </p>
        <Dropdown
          :menu="dropdownMenu"
          :trigger="['click']"
          @menu-click="handleMenuClick"
        >
          <Button>
            <span>{{ $t('demo.dropdown.trigger') }}</span>
          </Button>
        </Dropdown>
      </Card>
    </div>
  </div>
</template>
