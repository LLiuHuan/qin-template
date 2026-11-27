<script setup lang="ts">
import { ref } from 'vue';

import { notify, QinIcon } from '@/components/core/base';
import {
  DataPanel,
  DataTable,
  PaginationBar,
  StatusBadge,
} from '@/components/core/data-view';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

defineOptions({ name: 'DemoComponentsPage' });

interface SelectOption {
  label: string;
  value: string;
}

type BadgeTone = 'danger' | 'info' | 'muted' | 'success' | 'warning';

interface TagItem {
  label: string;
  tone: BadgeTone;
}

interface DemoTableRow {
  id: string;
  name: string;
  owner: string;
  status: string;
  tone: BadgeTone;
  updatedAt: string;
}

const selectOptions: SelectOption[] = [
  { label: '全部状态', value: 'all' },
  { label: '运行中', value: 'running' },
  { label: '已暂停', value: 'paused' },
  { label: '草稿', value: 'draft' },
];

const roleOptions: SelectOption[] = [
  { label: '管理员', value: 'admin' },
  { label: '编辑', value: 'editor' },
  { label: '访客', value: 'guest' },
];

const tagItems: TagItem[] = [
  { label: '默认', tone: 'muted' },
  { label: '进行中', tone: 'info' },
  { label: '已完成', tone: 'success' },
  { label: '待确认', tone: 'warning' },
  { label: '已失败', tone: 'danger' },
];

const tableRows: DemoTableRow[] = [
  {
    id: 'task-1',
    name: '登录页改版',
    owner: '王小明',
    status: '运行中',
    tone: 'success',
    updatedAt: '2026-11-24 10:24',
  },
  {
    id: 'task-2',
    name: '权限模块梳理',
    owner: '李思',
    status: '进行中',
    tone: 'info',
    updatedAt: '2026-11-24 09:58',
  },
  {
    id: 'task-3',
    name: '报表导出优化',
    owner: '张岚',
    status: '待确认',
    tone: 'warning',
    updatedAt: '2026-11-23 18:30',
  },
  {
    id: 'task-4',
    name: '旧版接口下线',
    owner: '陈默',
    status: '已失败',
    tone: 'danger',
    updatedAt: '2026-11-23 16:12',
  },
  {
    id: 'task-5',
    name: '组件文档补全',
    owner: '周航',
    status: '未开始',
    tone: 'muted',
    updatedAt: '2026-11-23 11:05',
  },
];

const inputValue = ref('');
const readonlyValue = ref('只读内容');
const keyword = ref('');
const remark = ref('');
const selectValue = ref('all');
const selectedRoles = ref<string[]>(['editor']);
const checkedSimple = ref(true);
const switchEnabled = ref(true);
const activeTab = ref('overview');
const dialogOpen = ref(false);
const alertDialogOpen = ref(false);
const dialogEmail = ref('');
const tablePage = ref(1);

function toggleRole(value: string, checked: boolean | 'indeterminate'): void {
  if (checked === true) {
    if (!selectedRoles.value.includes(value)) selectedRoles.value.push(value);
    return;
  }
  selectedRoles.value = selectedRoles.value.filter((item) => item !== value);
}

function handleDialogConfirm(): void {
  dialogOpen.value = false;
  notify(`演示环境已保存邮箱：${dialogEmail.value || '未填写'}`);
}

function handleDelete(): void {
  notify('演示环境已执行删除操作');
}

function handleRowAction(name: string): void {
  notify(`演示环境打开「${name}」详情（未接入接口）`);
}
</script>

<template>
  <section class="mx-auto max-w-7xl space-y-5">
    <div>
      <h1 class="text-3xl font-semibold tracking-tight">
        {{ $t('route.demo') }}
      </h1>
      <p class="text-muted-foreground mt-2 max-w-3xl text-sm leading-6">
        本页集中展示 shadcn-vue
        基础原语与模板自带的数据视图组件，所有数据均为静态示例。
      </p>
    </div>

    <div class="grid gap-4 xl:grid-cols-2">
      <DataPanel
        description="variant / size / disabled / loading 四种常见用法。"
        title="Button 按钮"
      >
        <div class="space-y-4">
          <div class="flex flex-wrap items-center gap-2">
            <Button>默认</Button>
            <Button variant="secondary">次要</Button>
            <Button variant="outline">描边</Button>
            <Button variant="ghost">幽灵</Button>
            <Button variant="destructive">危险</Button>
            <Button variant="link">链接</Button>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <Button size="xs">超小</Button>
            <Button size="sm">小</Button>
            <Button>默认</Button>
            <Button size="lg">大</Button>
            <Button aria-label="新增" size="icon" type="button">
              <QinIcon class="size-4" icon="lucide:plus" />
            </Button>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <Button disabled type="button">禁用状态</Button>
            <Button disabled type="button">
              <QinIcon
                class="size-4 animate-spin"
                icon="lucide:loader-circle"
              />
              加载中
            </Button>
          </div>
        </div>
      </DataPanel>

      <DataPanel
        description="包含占位符、禁用、只读与可清空输入。"
        title="Input 输入框"
      >
        <div class="space-y-3">
          <Input v-model="inputValue" placeholder="请输入内容" />
          <Input disabled placeholder="禁用状态" />
          <Input v-model="readonlyValue" readonly />
          <div class="relative">
            <Input
              id="demo-keyword"
              v-model="keyword"
              class="pr-9"
              placeholder="输入后右侧出现清空按钮"
            />
            <button
              v-if="keyword"
              aria-label="清空关键字"
              class="text-muted-foreground hover:text-foreground absolute top-1/2 right-2.5 -translate-y-1/2"
              type="button"
              @click="keyword = ''"
            >
              <QinIcon class="size-4" icon="lucide:x" />
            </button>
          </div>
        </div>
      </DataPanel>

      <DataPanel
        description="多行文本输入，样式与 Input 保持一致。"
        title="Textarea 文本域"
      >
        <textarea
          v-model="remark"
          class="border-input placeholder:text-muted-foreground focus-visible:border-ring w-full rounded-md border bg-transparent px-3 py-2 text-sm outline-none"
          placeholder="请输入备注信息"
          rows="4"
        />
      </DataPanel>

      <DataPanel
        description="单选使用 Select，多选用复选框列表模拟。"
        title="Select 选择器"
      >
        <div class="space-y-4">
          <Select v-model="selectValue">
            <SelectTrigger aria-label="任务状态" class="w-full">
              <SelectValue placeholder="请选择状态" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem
                v-for="option in selectOptions"
                :key="option.value"
                :value="option.value"
              >
                {{ option.label }}
              </SelectItem>
            </SelectContent>
          </Select>

          <div class="space-y-2">
            <p class="text-muted-foreground text-xs">可多选（复选框列表）</p>
            <label
              v-for="option in roleOptions"
              :key="option.value"
              class="flex cursor-pointer items-center gap-2"
            >
              <Checkbox
                :model-value="selectedRoles.includes(option.value)"
                @update:model-value="toggleRole(option.value, $event)"
              />
              <span class="text-sm">{{ option.label }}</span>
            </label>
            <p class="text-muted-foreground text-xs">
              已选：{{ selectedRoles.join('、') || '无' }}
            </p>
          </div>
        </div>
      </DataPanel>

      <DataPanel description="单个勾选与受控开关。" title="Checkbox 与 Switch">
        <div class="space-y-3">
          <label class="flex cursor-pointer items-center gap-2">
            <Checkbox v-model="checkedSimple" />
            <span class="text-sm">同意《服务条款》</span>
          </label>
          <div class="flex items-center gap-2">
            <Switch v-model="switchEnabled" aria-label="启用通知" />
            <span class="text-sm">
              {{ switchEnabled ? '已开启通知' : '已关闭通知' }}
            </span>
          </div>
        </div>
      </DataPanel>

      <DataPanel description="用标签切换不同内容区域。" title="Tabs 标签页">
        <Tabs v-model="activeTab" class="gap-3">
          <TabsList class="grid h-auto w-full grid-cols-3">
            <TabsTrigger value="overview">概览</TabsTrigger>
            <TabsTrigger value="config">配置</TabsTrigger>
            <TabsTrigger value="logs">日志</TabsTrigger>
          </TabsList>
          <TabsContent class="text-muted-foreground text-sm" value="overview">
            概览面板：展示关键指标与整体状态。
          </TabsContent>
          <TabsContent class="text-muted-foreground text-sm" value="config">
            配置面板：维护运行参数与开关。
          </TabsContent>
          <TabsContent class="text-muted-foreground text-sm" value="logs">
            日志面板：查看最近一次执行记录。
          </TabsContent>
        </Tabs>
      </DataPanel>

      <DataPanel description="状态标签使用统一色板。" title="Badge 与 Tag">
        <div class="space-y-3">
          <div class="flex flex-wrap items-center gap-2">
            <StatusBadge
              v-for="tag in tagItems"
              :key="tag.label"
              :tone="tag.tone"
            >
              {{ tag.label }}
            </StatusBadge>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <StatusBadge dot tone="success">在线</StatusBadge>
            <StatusBadge dot tone="warning">高负载</StatusBadge>
            <StatusBadge dot tone="danger">离线</StatusBadge>
          </div>
        </div>
      </DataPanel>

      <DataPanel
        description="对话框用于表单，二次确认用于破坏性操作。"
        title="Dialog 与 AlertDialog"
      >
        <div class="flex flex-wrap items-center gap-2">
          <Dialog v-model:open="dialogOpen">
            <DialogTrigger as-child>
              <Button type="button" variant="outline">打开 Dialog</Button>
            </DialogTrigger>
            <DialogContent class="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>邀请成员</DialogTitle>
                <DialogDescription>
                  填写邮箱后即可在演示环境中预览弹窗交互，不会发起真实请求。
                </DialogDescription>
              </DialogHeader>
              <Input v-model="dialogEmail" placeholder="请输入邮箱" />
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  @click="dialogOpen = false"
                >
                  取消
                </Button>
                <Button type="button" @click="handleDialogConfirm">确认</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <AlertDialog v-model:open="alertDialogOpen">
            <AlertDialogTrigger as-child>
              <Button type="button" variant="destructive"
                >打开 AlertDialog</Button
              >
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>确认删除这条任务？</AlertDialogTitle>
                <AlertDialogDescription>
                  删除后不可恢复，本示例只在本地展示确认流程。
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>取消</AlertDialogCancel>
                <AlertDialogAction @click="handleDelete"
                  >确认删除</AlertDialogAction
                >
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </DataPanel>

      <DataPanel description="鼠标悬停显示补充说明。" title="Tooltip 文字提示">
        <TooltipProvider :delay-duration="200">
          <div class="flex flex-wrap items-center gap-2">
            <Tooltip>
              <TooltipTrigger as-child>
                <Button type="button" variant="outline">悬停查看提示</Button>
              </TooltipTrigger>
              <TooltipContent>这是一个 Tooltip 提示</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger as-child>
                <Button
                  aria-label="帮助"
                  size="icon"
                  type="button"
                  variant="ghost"
                >
                  <QinIcon class="size-4" icon="lucide:circle-help" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">图标按钮也可以挂提示</TooltipContent>
            </Tooltip>
          </div>
        </TooltipProvider>
      </DataPanel>
    </div>

    <DataPanel
      description="静态五行数据，分页条由按钮拼装。"
      title="Table 表格"
    >
      <DataTable min-width="48rem">
        <template #header>
          <th class="px-4 py-2.5 font-medium">任务名称</th>
          <th class="px-4 py-2.5 font-medium">负责人</th>
          <th class="px-4 py-2.5 font-medium">状态</th>
          <th class="w-40 px-4 py-2.5 font-medium">更新时间</th>
          <th class="w-24 px-4 py-2.5 text-right font-medium">操作</th>
        </template>

        <tr
          v-for="row in tableRows"
          :key="row.id"
          class="border-border/60 hover:bg-muted/30 border-t transition-colors"
        >
          <td class="px-4 py-2.5">
            <span class="font-medium">{{ row.name }}</span>
          </td>
          <td class="px-4 py-2.5">{{ row.owner }}</td>
          <td class="px-4 py-2.5">
            <StatusBadge :tone="row.tone" dot>{{ row.status }}</StatusBadge>
          </td>
          <td class="text-muted-foreground px-4 py-2.5">{{ row.updatedAt }}</td>
          <td class="px-4 py-2.5 text-right">
            <Button
              size="sm"
              type="button"
              variant="ghost"
              @click="handleRowAction(row.name)"
            >
              查看
            </Button>
          </td>
        </tr>

        <template #footer>
          <PaginationBar
            :page="tablePage"
            :page-size="5"
            :total-count="23"
            summary="共 23 条记录"
            @update:page="tablePage = $event"
          />
        </template>
      </DataTable>
    </DataPanel>
  </section>
</template>
