# 架构设计：轻量多 UI 库后台框架

> 状态：**M0–M2.5 已落地**（契约层 14 项 + shadcn/naive 双 adapter 能力等值 + 45 个 view 迁移完成 + 双库 e2e 全绿）；M3（生成器）、M4（element）未开始。设计部分保留原文以便对照实测偏差。关联文档：`README.md`（使用者视角）、`AGENTS.md`（协作约束）。本文回答一个问题：如何在**不引入 monorepo**的前提下，让同一套框架层支持多种 UI 组件库，并把成本压在"简易版 Vben"这个量级。

---

## 0. 一页结论

| 维度 | 决策 |
| --- | --- |
| 产品定位 | 轻量后台模板：一套框架层（路由/权限/菜单/页签/布局/偏好）+ 可替换 UI 库 |
| 多库实现方式 | 单仓 + **生成时剪枝**，不使用运行时切换，不使用 monorepo |
| 抽象层级 | **高层复合组件**（14 项契约），不是 UI 库原语的再导出 |
| 换库范围 | **业务层（`src/views`）**：只剩 views 走 `@ui` 契约；平台外壳（`components/core`、`layouts`）固定 Tier-1 shadcn 直连，不参与换库（决策 7 / §10.7） |
| 切换机制 | **`src/ui/index.ts` 一行导出切换**（`pnpm ui:naive`）；`@ui` 在 tsconfig/vitest 里稳定指向 `src/ui/index.ts`，只需改一处 |
| 样式策略 | Tailwind + 框架自有设计 token 跨库保留；库控件观感随库，**不承诺视觉一致** |
| 表单 | 自研 `useForm` + 规则对象（约 150 行），不引第三方表单引擎 |
| 表格 | `DataTable` 保持原生实现，不进契约，不绑表格库 |
| 目标库数 | 3 个档位：shadcn-vue（默认）、naive-ui、element-plus |
| 工作量 | 单人 4–6 周（M0–M4），M1 为可行性门禁 |
| M1 门禁结论 | **通过（漏水率 0%）**：换库当时改 3 处路径（现在 1 处），`views`/`core` 0 行改动；naive 产物 e2e 与默认库完全一致（详见 §6.2.3） |
| M2 结论 | **完成**：views 直连 `@/components/ui` **0 处**（`pnpm lint` 0 warning），契约 13 → 14 项，bundle 533.8/576 KiB，e2e 38 passed / 5 个 `HEAD` 存量 failed，详见 §6.2.4 |

一句话：**框架层零 UI 依赖，业务层只认 14 个契约组件，UI 库实现放在可剪枝的适配器目录里，生成器只做"删目录 + 改一行路径 + 合并依赖"。**

---

## 1. 背景与取舍

### 1.1 现状盘点

当前工程是单应用（无 workspace、无 turbo、无发包），已完成框架层的主体建设：

| 层 | 规模 | 说明 |
| --- | --- | --- |
| `src/components/core` | 88 文件 / 9,112 行 | 布局、页签、设置面板、菜单、数据视图、基础组件 |
| `src/components/ui` | 28 目录 / 168 文件（140 个 `.vue`）/ 4,390 行 | shadcn-vue 生成的原语 |
| `src/views` | 45 文件 / 20,987 行 | 业务示例页面 |
| `src/{router,store,utils,composables,directives,api}` | 11,148 行 | 路由、权限、Store、请求、偏好 |
| `src/style.css` | 823 行 / 155 个变量 | Tailwind v4 `@theme` + 自有设计 token |
| 测试 | 16 个单测 / 12 个 e2e / 12 张截图基线（opt-in，人工比对） | 已有回归能力，但视觉层未接入自动断言 |

**关键发现：框架层已经泄漏了 UI 库依赖。**

| 目录             | 文件数 | 直接 `import '@/components/ui/*'` |
| ---------------- | ------ | --------------------------------- |
| `core/layouts`   | 61     | 27                                |
| `core/menu`      | 8      | 4                                 |
| `core/base`      | 14     | 3                                 |
| `core/data-view` | 5      | 1                                 |
| **合计**         | 88     | **35**                            |

`README.md` 第 62 行宣称"`components/core` 与组件库无关"，与现状不符。全项目除 `components/ui` 自身外，有 **75 个文件**直接依赖 shadcn 原语。

另一方面，`src/style.css` 的设计 token（`--primary: #006be6` 等 155 个变量）**已经是项目自有资产**，不是 shadcn 提供的。这意味着换库时不需要重建 token 层——这是本项目比 vben 更容易做多库的先天优势，vben 需要额外维护一层 design token 到各库变量的映射。

### 1.2 与 Vben Admin 的取舍

参考项目：`../vue-vben-admin` v5.7.0，`packages/@core/ui-kit` 下 layout-ui 1,857 行、menu-ui 2,241 行、popup-ui 3,435 行、tabs-ui 928 行、form-ui 5,311 行（合计约 13,700 行框架无关层），另有 shadcn-ui 190 个 `.vue`，每个 app（web-antd / web-ele / web-naive / web-tdesign）再实现各自的 `adapter/` 与整套 `views/_core`。

| Vben 的组成 | 本项目 | 理由 |
| --- | --- | --- |
| monorepo + turbo + 15 个包 | **不做** | 单应用一个 `package.json`，用户拿到的就是最终工程 |
| `@core/ui-kit` 五包分层 | **不做结构，保留思想** | 不拆包，只留一个 `src/ui/adapters/*` 目录 |
| 低层 shadcn 再导出（190 文件） | **反向做** | 改为高层复合组件，见 §3 |
| form-ui 5.3k 行表单引擎 | **不做** | 自研 150 行规则引擎 |
| vxe-table 表格引擎 | **不做** | `DataTable` 结构 + 插槽，允许业务直接用库表格 |
| 每库一套 app（views 复制 N 份） | **不做** | 一套 views，只换 adapter |
| 布局四模式 + tabbar + 偏好面板 | **保留** | 这是 vben 最值钱的部分，本项目已具备 |

**差异化定位**：vben 是"功能最全、分层最重"；本项目是"框架层完整 + 可换 UI 库 + 单应用零配置"。用户对标的痛点是"Vben 太重、装完不知道从哪改"，因此**本项目必须能在一分钟内看懂目录结构**，任何为多库服务而增加的抽象都必须能被一句 README 解释清楚。

### 1.3 非目标

明确写出来，避免开源后被反向需求拖垮：

1. **不承诺换库后视觉一致。** Element 与 shadcn 的设计哲学不同，这是库的差异，不是契约能抹平的。承诺的是：布局结构、交互语义、键盘可达性、能力集合一致。
2. **不做运行时切库。** 产物里只装一个 UI 库。不做"设置里切换皮肤"这类功能。
3. **不做 monorepo、不发包。** 框架层不发布为 npm 包，用户不承担版本矩阵。
4. **不做 SSR / 微前端 / 多主题包。**
5. **不抽象表格与表单校验 UI。** 表格只给结构，校验只给数据层。
6. **不覆盖 UI 库的全能力。** 契约只做交集，库独有能力通过"逃逸通道"使用（见 §3.6）。

---

## 2. 架构总览

### 2.1 目录结构

```text
src/
├── core/                        # 框架层：零 UI 库依赖
│   ├── router/                  # 动态路由、守卫、菜单生成
│   ├── store/                   # session / setting / tabbar / access
│   ├── layouts/                 # QinLayout、header、sidebar、tabbar、setting 面板
│   ├── menu/                    # 菜单渲染（无 UI 库依赖）
│   ├── data-view/               # DataTable / DataPanel / PaginationBar / StatusBadge（原生实现）
│   ├── base/                    # QinIcon / QinAvatar / AccessControl / QinToaster 挂载点
│   ├── composables/             # useForm、useAccess、useAppConfig、useWatermark
│   ├── directives/              # v-access
│   └── locales/ api/ utils/
│
├── ui/                          # ★ UI 契约层：全项目唯一的库依赖入口
│   ├── contract.ts              # 契约类型定义（唯一真相源）
│   ├── index.ts                 # export * from '@ui'（alias 指向当前 adapter）
│   ├── use-form.ts              # 库无关的表单逻辑
│   └── adapters/                # 生成时只保留一个
│       ├── shadcn/              # 默认库：包装现有 components/ui
│       │   ├── index.ts
│       │   ├── ui-root.vue      # <slot/> + ConfirmHost
│       │   ├── app-*.vue        # 14 个 app-* 组件
│       │   ├── confirm.ts       # confirm() 状态机
│       │   ├── confirm-host.vue # confirm() 的对话框宿主
│       │   ├── toast.ts         # notify() / dismissNotification()
│       │   ├── styles.css       # 全局修正
│       │   └── README.md        # 该 adapter 的实现说明与已知差异
│       ├── naive/
│       └── element/
│
├── components/ui/               # 仅 shadcn 产物保留：shadcn-vue CLI 的生成目标
│                                # 语义降级为"Tier 1 adapter 的实现目录"
├── views/                       # 业务页面：只依赖 core + @ui
└── style.css                    # Tailwind + 设计 token（跨库共用）
```

### 2.2 依赖方向

```text
views ─┐
layouts ─┼─→ core（纯逻辑） ─→ 无 UI
       └─→ @ui（契约） ─→ adapters/<lib> ─→ 具体 UI 库
                              │
                              └─→ components/ui（仅 shadcn adapter 使用）
```

**单向，不允许反向。** `core` 不得 import `@ui`（`AccessControl`、`QinIcon` 这类无库依赖的组件留在 core）；`adapters` 不得 import `views`。

### 2.3 硬规则与守卫

| # | 规则 | 守卫方式 |
| --- | --- | --- |
| R1 | **`src/views`** 不得 import `@/components/ui/*`、`@ui/adapters/*`、`reka-ui`、`vaul-vue`、`vue-sonner`、`naive-ui`、`element-plus`；平台外壳（`components/core`、`layouts`）豁免 `@/components/ui/*`，但仍不得直接依赖具体 UI 库 | `oxlint` 的 `no-restricted-imports`：R1-A（views，含 `@/components/ui` pattern）+ R1-B（其余代码，仅库名） |
| R2 | 契约组件统一 `App` 前缀，命令式 API 小写 | 命名审查 + 契约测试 |
| R3 | 契约组件不得暴露库特有 prop。新增能力须先进 `contract.ts`，且至少两个 adapter 实现 | PR 审查清单 |
| R4 | 样式只用 Tailwind utility + `style.css` 的设计 token；不得写库专属类名或变量 | stylelint 自定义规则（P2） |
| R5 | 图标统一 Iconify（`QinIcon`），不得使用库自带图标组件 | R1 同理纳入 `no-restricted-imports` |
| R6 | 允许逃逸，但必须显式标注并计数（见 §3.10 / §7.4） | 页面侧用 `// ui-native: <原因>` 标记，`pnpm ui:coverage` 出账；`--check` 在出现未登记逃逸时失败 |
| R7 | **契约能力必须等值，禁止静默降级**（见 §3.10）。库缺能力时由 adapter 补齐；补不动的必须在契约注释与 adapter README 里写清"不支持 + 原因 + 替代方案" | 契约测试断言 + adapter README 的「能力矩阵」；`warnOnce` 只能用于"调用方传了本库不支持的组合"，不能用于"这个能力我们没做" |

R1 在 M0 阶段以 `warn` 级别引入，views 清零后升级为 `error`。

**平台外壳是明确的豁免区（2026-11-19 决策，见 §10.7）。** `src/components/core/**` 与 `src/layouts/**` 是"平台底座"——布局、菜单、页签、设置面板、全局搜索、抽屉、锁屏等。它们固定使用 shadcn 实现，**不参与换库、不迁移到契约层**。所以 R1 只约束 `src/views`：外壳里直连 `@/components/ui/*` 是设计选择，不是欠债。代价是外壳观感在所有产物里都是 shadcn，且非默认库产物会同时装两个 UI 库（决策 7 / 决策 9）。

**R1 的确切边界（常被误解成"页面里什么都不能写"）。** `views` 里允许：

- 原生 HTML 元素 + Tailwind utility 类 + `style.css` 的设计 token；
- 业务自有组件（`views/system/user/components/*`、`core/data-view/DataTable`、`StatusBadge`、`Kbd` 等无库依赖件）；
- `@ui` 契约组件（`AppButton`、`AppInput`…）；
- `@iconify/vue` / `QinIcon` 图标。

`views` 里禁止：`@/components/ui/*`、`@ui/adapters/*`、`reka-ui`/`vue-sonner`/`naive-ui`/`element-plus` 等任何库的直接 import 与其自带图标组件。**换库时页面之所以零改动，靠的不是"全都用封装组件"，而是"控件走契约、布局走 Tailwind、图标走 Iconify"这三条线都不碰库。**

**契约缺项时怎么办（2026-11-19 补充，避免"缺了就降级"）。** 只有两条合法路径，没有第三条：

1. **按需封装**（默认）：在 `contract.ts` 增加一项、至少两个 adapter 实现、补契约测试。业务视图是契约需求最好的采样器——M2 的 `AppTextarea`、`items[].badge`、`modelModifiers`、`type: 'datetime-local'` 全是页面逼出来的。
2. **登记逃逸**（少数）：确实不值得封装的控件（富文本、图表、极端低频的原生控件），允许页面直连库，但必须在 import 上一行写 `// ui-native: <为什么不能走契约>`，并进入 `pnpm ui:coverage` 的台账。这类页面在"换库可移植性"上标记为**不保证**，CI 会在报告里列出。

明确不允许的做法：把 `warnOnce('未实现')` 当作结局。**降级是隐蔽的技术债**——M1 阶段就是因为把 naive 的若干缺失当"已知差异"记在 README 里，M2 全量迁移后才被 e2e 一次性打回 11 个失败。

---

## 3. UI 契约层设计

### 3.1 三个原则

**P1 扁平化。** 这是"轻"的主要来源。看现状：单页 `views/system/user/index.vue` 为了一个弹窗 + 一个下拉，导入 9 个模块、15 个子组件。

```
Dialog + DialogContent + DialogHeader + DialogFooter + DialogTitle           (5)
Select + SelectContent + SelectItem + SelectTrigger + SelectValue            (5)
AlertDialog + Action + Cancel + Content + Description + Footer + Header + Title (8)
```

全项目（不含 `components/ui` 自身）：**23 个文件使用 `<Dialog>`、26 个使用 `<Select>`、21 个使用 `<AlertDialog>`**。每个使用点都要手写 5–8 个子组件的嵌套结构，这是最大的样板成本。

若按 vben 的低层契约做抽象，每个 adapter 都要复刻 5–8 个子组件 × 3 个库，契约层自身就会膨胀成一个新的 4.4k 行项目——这正是要避免的。

契约必须收敛为"一个需求 = 一个组件"：

```vue
<!-- 改造前：15 个子组件 -->
<Dialog v-model:open="visible">
  <DialogContent>
    <DialogHeader><DialogTitle>{{ t('新增用户') }}</DialogTitle></DialogHeader>
    <Input v-model="form.name" />
    <DialogFooter>
      <Button variant="outline" @click="close">{{ t('取消') }}</Button>
      <Button :disabled="saving" @click="submit">{{ t('确定') }}</Button>
    </DialogFooter>
  </DialogContent>
</Dialog>

<!-- 改造后：1 个组件 -->
<AppDialog
  v-model:open="visible"
  :title="t('新增用户')"
  :loading="saving"
  :confirm-text="t('确定')"
  :cancel-text="t('取消')"
  @confirm="submit"
>
  <AppInput v-model="form.name" />
</AppDialog>
```

**P2 原生优先。** 能用原生 HTML + Tailwind 表达的，绝不进契约。`DataTable`、`DataPanel`、`PaginationBar`、`StatusBadge`、`Kbd`、`Breadcrumb`、`Separator`、`Avatar` 已经或可以直接用原生实现，换库时零成本。

**P3 只做交集。** 契约只覆盖三个库都能干净实现的能力。库独有能力走逃逸通道，不为了统一而做出"四不像"。

### 3.2 契约清单

14 项契约组件 + 2 个命令式 API + 1 个 composable。优先级按真实调用点排序。

| 契约 | 替换的 shadcn 模块 | 调用点文件数 | 优先级 |
| --- | --- | --- | --- |
| `UiRoot` | Toaster 挂载 / 库 Provider 包装 | — | P0 |
| `AppButton` | button, button-group, toggle, toggle-group | 55 | P0 |
| `AppInput` | input, number-field | 32 | P0 |
| `AppTextarea` | 原生 `<textarea>`（M2 补入契约） | 3 | P1 |
| `AppSelect` | select | 26 | P0 |
| `AppDialog` | dialog, sheet | 25 | P0 |
| `confirm()` | alert-dialog | 21 | P0 |
| `notify()` / `dismissNotification()` | sonner | 3 | P0 |
| `AppSwitch` | switch | 20 | P1 |
| `AppCheckbox` | checkbox | 8 | P1 |
| `AppTabs` | tabs | 7 | P1 |
| `AppTooltip` | tooltip, hover-card | 7 | P1 |
| `AppDropdown` | dropdown-menu, context-menu | 5 | P1 |
| `AppDrawer` | sheet / drawer | 2 | P1 |
| `useForm` | 无（新增） | — | P1 |
| `AppPopover` | popover | 1 | P2 |
| `AppCommand` | command（全局搜索） | 1 | P2 |

**不进契约、保持原生或丢弃**：

| 组件 | 处置 |
| --- | --- |
| `avatar` | 用平台外壳的 `QinAvatar`（M2 给它加了 `fallback` prop 以承接首字母），不进 adapter |
| `kbd` / `separator` / `breadcrumb` / `navigation-menu` | 原生 + Tailwind |
| `color-picker`（226 行） | 降级为原生 `<input type="color">`，需要拾色器时业务自行引入 |
| `number-field` | 原生 `<input type="number">` 封装进 `AppInput` 的 `type` |
| `focus-scope` | 丢弃。焦点管理交给各库浮层自身实现 |
| `sonner` | 只保留 `notify()` 语义，DOM 级交互细节降级（见 §9 风险 R3） |
| `DataTable` / `DataPanel` / `PaginationBar` / `StatusBadge` | 留在 `core/data-view`，原生实现，不进 adapter |

### 3.3 契约定义（草案）

```ts
// src/ui/contract.ts —— 唯一真相源

export type UiSize = 'sm' | 'md' | 'lg';
export type UiVariant = 'default' | 'outline' | 'ghost' | 'text';

/** 下拉/单选类统一选项结构。label 只允许字符串，富文本场景走插槽替代方案。 */
export interface UiOption<V extends string | number = string | number> {
  label: string;
  value: V;
  disabled?: boolean;
  icon?: string;
}

export interface UiCommandItem {
  key: string;
  label: string;
  icon?: string;
  danger?: boolean;
  disabled?: boolean;
  divider?: boolean;
}

export interface UiTabItem {
  key: string;
  label: string;
  icon?: string;
  disabled?: boolean;
}

export interface UiToastOptions {
  type?: 'success' | 'error' | 'warning' | 'info';
  description?: string;
  /** 毫秒；0 表示不自动关闭。 */
  duration?: number;
}

export interface UiConfirmOptions {
  title: string;
  content?: string;
  confirmText?: string;
  cancelText?: string;
  /** 危险操作使用 danger，确认按钮走 destructive 样式。 */
  tone?: 'primary' | 'danger';
}

/** 每个 adapter 必须实现的接口。 */
export interface UiAdapter {
  readonly name: 'shadcn' | 'naive' | 'element';
  readonly UiRoot: Component;
  readonly AppButton: Component;
  readonly AppInput: Component;
  readonly AppSelect: Component;
  readonly AppSwitch: Component;
  readonly AppCheckbox: Component;
  readonly AppTabs: Component;
  readonly AppTooltip: Component;
  readonly AppDropdown: Component;
  readonly AppDialog: Component;
  readonly AppDrawer: Component;
  readonly AppPopover: Component;
  readonly AppCommand: Component;
  notify(message: string, options?: UiToastOptions): string | number;
  dismissNotification(id: string | number): void;
  /** resolve(true) 表示用户确认。 */
  confirm(options: UiConfirmOptions): Promise<boolean>;
  /** 由 main.ts 调用：注册库插件、挂 Provider、同步 locale 与暗色模式、注入样式修正。 */
  install(app: App, context: UiContext): void;
}

export interface UiContext {
  /** 当前 vue-i18n 语言，adapter 负责映射到库内置 locale。 */
  locale: Ref<string>;
  /** 当前是否为暗色模式，adapter 负责同步给库的主题系统。 */
  isDark: Ref<boolean>;
}
```

组件 props 约定（代表性三个，其余同构）：

```ts
// AppButton
interface AppButtonProps {
  variant?: UiVariant; // 默认 'default'
  size?: UiSize; // 默认 'md'
  loading?: boolean;
  disabled?: boolean;
  block?: boolean; // 撑满父容器
  icon?: string; // Iconify 名
  iconOnly?: boolean; // 只有图标时用于方形容器与 aria-label
}
// emits: click(MouseEvent)

// AppSelect
interface AppSelectProps<V extends string | number = string | number> {
  modelValue: V | V[] | undefined;
  options: UiOption<V>[];
  placeholder?: string;
  multiple?: boolean;
  clearable?: boolean;
  disabled?: boolean;
  size?: UiSize;
}
// emits: update:modelValue, change

// AppDialog
interface AppDialogProps {
  open: boolean;
  title: string;
  description?: string;
  width?: string | number; // 默认 '32rem'
  loading?: boolean;
  maskClosable?: boolean; // 默认 false
  showFooter?: boolean; // 默认 true
  confirmText?: string;
  cancelText?: string;
}
// emits: update:open, confirm, cancel
// slots: default, header, footer
```

### 3.4 语义归一化表

这是 adapter 的实现规范，也是契约测试的断言依据。

| 语义 | shadcn (reka) | naive-ui | element-plus | 契约 |
| --- | --- | --- | --- | --- |
| 弹窗开关 | `v-model:open` | `v-model:show` | `v-model` | `v-model:open` |
| 值绑定 | `v-model` / `v-model:checked` | `v-model:value` | `v-model` | `v-model` |
| 选项数据 | `<SelectItem v-for>` 子组件 | `:options` 数组 | `<el-option>` 子组件 | `:options` 数组 |
| 确认弹窗 | 组件组合（8 子组件） | `useDialog()` | `ElMessageBox.confirm()` | `confirm()` 返回 `Promise<boolean>` |
| 消息提示 | `toast()` 函数 | `useMessage()` | `ElMessage()` | `notify()` 函数 |
| 暗色模式 | `html.dark` class | `darkTheme` + Provider | `html.dark` class + CSS 变量 | `install()` 内同步 |
| 语言 | 无内置 | `zhCN` / `enUS` | `zhCn` / `en` | `install()` 内按 `locale` 映射 |
| 加载态 | 手动 disabled | `loading` | `loading` | `loading` 期间禁止重复提交 |
| 层级 | portal 无固定 z-index | 2000 起步 | 2000 起步 | `--app-z-*` 层级表统一 |

**层级表**（写入 `style.css`，adapter 负责挂到库的 z-index 配置上）：

```css
:root {
  --app-z-dropdown: 1000;
  --app-z-sticky: 1100;
  --app-z-overlay: 2000;
  --app-z-modal: 2001;
  --app-z-popover: 2100;
  --app-z-toast: 3000;
}
```

### 3.5 样式与 token

**核心判断：设计 token 归框架所有，adapter 不负责映射 token，只负责让库控件融入。**

`src/style.css` 的 155 个变量（`--primary`、`--border`、`--sidebar-*`、`--radius` 等）本来就是项目自有资产，Tailwind 在所有产物里都存在。因此：

1. `core` / `views` 继续使用 `bg-primary`、`text-muted-foreground`、`border-border` 这类 Tailwind 类，**不需要改写**。它们消费的是 `style.css` 里的 token，与 UI 库无关。
2. `adapters/<lib>/styles.css` 负责两件事：
   - 修复库与 Tailwind preflight 的冲突（`box-sizing`、`line-height`、`button` 默认样式、列表 reset）。
   - 可选地把框架 token 映射到库的主题变量（`--el-color-primary: var(--primary)`），让控件主色跟框架一致。**建议做，但不作为契约要求。**
3. 布局 chrome（侧栏、头部、页签、内容区）的观感由 Tailwind 保证，三个库产物外观一致。控件观感随库。

这条决策显著降低了迁移成本：原先预估需要改写 `core` 里 35 个文件的 token 类名，实际**无需改写**。

### 3.6 允许逃逸

契约只做交集，必然有场景做不了。与其让用户绕过框架去改 adapter，不如提供显式的逃逸通道。

**M0 实测后的修订**：`useUiLib()` 这个形状对 shadcn 不成立——它没有"一个库入口"这种东西，13 个原语分属 28 个目录。所以 M0 采用的逃逸约定是"直接引当前库的实现 + 打标记"：

```ts
// ui-escape: 需要 shadcn 的 Combobox 分组交互，契约没有对应能力
import { Combobox } from '@/components/ui/combobox';
```

M1 接 naive-ui 时再决定是否补 `useUiLib<T>()`（naive 场景下它是有意义的：`import('naive-ui')` 就是一个完整入口），并对 element-plus 采用同样形状。届时两个入口并存，规则不变：

规则：逃逸调用点必须在文件头注释 `// ui-escape: <原因>`。CI 统计逃逸点数量，作为**契约缺陷指标**：数量上升说明契约有缺口，应评估是否补充能力，而不是放任。

### 3.7 表单：`useForm` + 规则对象

不引 zod，也不做 `form-ui` 那种字段声明式渲染。理由是模板用户要的不是"配置化表单"，而是"能看懂、能改的写法"。

```ts
// src/ui/use-form.ts（约 150 行，零依赖）
export interface UiRule<T> {
  required?: boolean;
  min?: number;
  max?: number;
  len?: number;
  pattern?: RegExp;
  message?: string;
  /** 自定义校验，返回 true 或错误信息。 */
  validator?: (
    value: unknown,
    values: T,
  ) => true | string | Promise<true | string>;
}

export function useForm<T extends Record<string, unknown>>(options: {
  initial: T;
  rules?: Partial<Record<keyof T, UiRule<T>[]>>;
  onSubmit?: (values: T) => void | Promise<void>;
}): {
  values: T;
  errors: Partial<Record<keyof T, string>>;
  submitting: Ref<boolean>;
  validate(): Promise<boolean>;
  validateField(key: keyof T): Promise<boolean>;
  reset(): void;
  handleSubmit(): Promise<void>;
};
```

错误信息由 `adapters` 之外的 `AppFormItem` 旁挂渲染（原生 DOM + Tailwind），不依赖库的 `FormItem`——这样校验逻辑和错误展示都跨库一致。

### 3.8 表格：`DataTable` 不做抽象

现有 `core/data-view/data-table.vue` 已是原生 `<table>` + Tailwind，`loading` / `empty` / `minWidth` 三个 prop + 具名插槽，换库零成本。保持现状。

需要库表格能力的页面（虚拟滚动、树形、合并单元格），通过逃逸通道直接用库表格，README 说明"该页面换库时需要改"。

### 3.9 Adapter 的实现成本（回答"是不是每个组件都要写一个 vue 文件"）

**不需要按库的组件数量写文件。** 文件数由**契约大小**决定，不由 UI 库大小决定：一个 adapter = 14 个实现文件（+ `index.ts` + `styles.css` + `README.md`），因为契约只有 14 项。库有 80 个组件也不影响这个数字——只有契约里那 14 项需要被包装。

**为什么是一组件一文件、且用 `.vue` 而不是全塞进一个 `components.ts`**：三个理由，都不是风格偏好。

1. **契约类型可以一行消费。** 每个契约接口都在 `contract.ts` 里，SFC 里写 `withDefaults(defineProps<UiButtonProps>(), { ... })`——Vue 3.3+ 能解析**外部导入的类型**并据此生成 runtime props 声明，于是契约接口就是唯一真相：类型、默认值、dev 期 prop 校验全出自这一处。换成纯 TS 的 `defineComponent`，就得手写一份 runtime props（`variant: String as PropType<...>`）再用 `satisfies` 去对齐接口——14 个组件合计约 70 个 prop 声明要维护两份。
2. **class/style 合并是自动的。** 页面写 `<AppButton class="w-full">` 时，SFC 单根节点会把父级 class 与模板里的 `:class` 合并；`h()` 版本得手动写 `class: [attrs.class, props.block && 'w-full']` 并操心 `attrs` 展开顺序，漏一处就是样式丢失。
3. **多插槽转发更清楚。** `AppDialog` 有 default/header/footer 三个插槽，模板里三个 `<slot>` 一眼看懂；`h(ElDialog, props, { header: …, footer: …, default: … })` 要读两遍。

至于"十四个文件"这件事：一组件一文件让 adapter 与契约保持 **1:1 可数**（CI 可断言 `ls adapters/*/app-*.vue | wc -l` 等于契约项数），PR 只动一个文件、blame 干净。代价只是目录里 14 个文件——产物里只保留一个 adapter，视觉上并不重。

**这个选择是可逆的**：文件拆分或合并属于纯内部重构，不影响 `contract.ts`、不影响页面、不影响生成器。M0 若想先看全局，用一个 `components.ts` 起步完全可以，之后再拆。

按 shadcn 现状反推的单库实现量（不含 `useForm`，它是跨库共用的 120–150 行）：

| 契约项 | 行数估算 | 说明 |
| --- | --- | --- |
| `UiRoot` | 30–50 | naive/element 要挂 Provider + 写模块级 ref 桥 |
| `AppButton` | 25–40 | prop 映射 + loading 禁点 |
| `AppInput` | 40–60 | v-model + clearable + 前后缀插槽 |
| `AppTextarea` | 15–30 | M2 补入；shadcn 无原语需自绘，naive 用 `NInput type="textarea"` |
| `AppSelect` | 90–130 | options 数组映射、单选/多选、搜索、清空 |
| `AppDialog` | 50–80 | 命令式 `confirm()` 另计 60–100 |
| `AppDrawer` | 40–60 | 与 Dialog 同构但方向/尺寸不同 |
| `AppSwitch` / `AppCheckbox` | 各 20–30 | 最便宜 |
| `AppTabs` | 50–70 | 头部渲染 + 受控切换 |
| `AppTooltip` | 20–30 | 库封装差异小 |
| `AppDropdown` | 60–90 | items 数组 + 分隔符 + 危险项 + 图标 |
| `AppPopover` | 25–40 | 触发器 + 内容插槽 |
| `AppCommand` | 100–140 | element/naive 无对应物，要拼 Dialog+Input+List |
| **合计** | **650–950 行/库** | 3 个库约 2,000–2,800 行 adapter 代码 |

这是"多 UI 库"的真实总价，也是 §7.3 里"单个 adapter ≤2,000 行"指标的来源。摊到三个库、按每库两天算，就是 6 个工作日——比框架层改造便宜得多，这是选"高层契约"而非"低层再导出"的直接收益。

### 3.10 能力等值：契约不降级（2026-11-19）

契约的价值等于"它能承诺的最小能力"。任意一处降级，页面就得为某个库写特例，换库也就是假的。所以定一条比"能渲染"更硬的标准：

> **同一个契约组件，在任意 adapter 上，props 的语义、事件的时序、无障碍角色（role/name）必须一致。**

按这条标准，M2 结束时的 7 处降级全部按"补齐"处理，而不是继续写在 README 里当差异：

| 降级项 | 之前的做法 | 补齐方式 |
| --- | --- | --- |
| `UiSelectProps.multiple` | shadcn 侧降级单选 + `warnOnce` | shadcn adapter 用 Popover + Command 组合出多选（reka 自身也提供 Combobox），触发器 `role="combobox"`、选项 `role="option"`，多选不自动关面板 |
| `UiInputProps.clearable` | shadcn 无清除按钮，忽略 | input 右侧内嵌清除按钮（`aria-hidden` + `tabindex="-1"`，不污染 `<label>` 的无障碍名称），点击清空并回焦 |
| `UiCheckboxProps.indeterminate` | 勾选后视觉不变 | reka `CheckboxRoot` 原生支持 `indeterminate`，插槽按 `slotProps.state === 'indeterminate'` 渲染横线图标 |
| `UiSwitchProps.size` | 忽略 | sm/md/lg → 尺寸类映射 |
| `UiOption.icon` / `UiTabItem.icon` | `warnOnce` 提示不支持 | adapter 内直接渲染 `@iconify/vue` 的 `<Icon>`（Iconify 是框架共用依赖，不算把库拖进契约） |
| `UiPopoverProps.trigger: 'hover'` | shadcn 降级为 click | 用 `components/ui/hover-card` 原语实现 hover 分支，click 分支保持 Popover |
| `UiDialogProps.width` | 忽略，只能靠 `contentClass` | 传了 `width` 才写 inline `max-width`/`width`；不传保持现状，保证 `contentClass` 的 `sm:max-w-*` 仍可用 |

反向的例子留档：**能力确实不存在**时由 adapter 自建补齐（naive 的 `useDialog()` 只能渲染 `role="dialog"`，`confirm()` 就改为自建 `role="alertdialog"` 宿主）；**真的补不动**的（某些库的 toast 位置只能由 Provider 全局决定），必须在契约注释里写明"该字段在某库是全局设置"，并给出替代方案，而不是静默忽略。

---

## 4. Adapter 规范

### 4.1 目录契约

```text
src/ui/adapters/<lib>/
├── index.ts          # 导出实现 UiAdapter 的对象（export const adapter，不导出库类型）
├── ui-root.vue       # Provider/Toaster 包装（shadcn: <slot/>；naive: n-config-provider…）
├── app-button.vue
├── app-input.vue
├── app-select.vue
├── app-switch.vue
├── app-checkbox.vue
├── app-tabs.vue
├── app-tooltip.vue
├── app-dropdown.vue
├── app-dialog.vue
├── app-drawer.vue
├── app-popover.vue
├── app-command.vue
├── confirm.ts        # confirm() 状态机（module 级 reactive）
├── confirm-host.vue  # confirm() 的对话框宿主，挂在 ui-root 里
├── toast.ts          # notify() / dismissNotification()
├── theme.ts          # 可选：库主题变量映射
├── styles.css        # preflight 修正、z-index 桥接
└── README.md         # 已知差异清单（必填）
```

`README.md` 必填，记录该 adapter 与契约的已知差异（例如"对话框无焦点陷阱回归"）。这是开源项目里最容易被忽视、最能减少 issue 的文档。

### 4.2 切换机制（一处开关）

`@ui` 在**所有工具里都稳定指向同一个入口** `src/ui/index.ts`：

```json
// tsconfig.app.json / tsconfig.json
{ "compilerOptions": { "paths": { "@ui": ["./src/ui/index.ts"] } } }
```

```ts
// vitest.config.ts（它不走 tsconfigPaths，所以显式写一条，同样指向 index.ts）
'@ui': fileURLToPath(new URL('./src/ui/index.ts', import.meta.url)),
```

切换库 = 改 `src/ui/index.ts` 的**一行导出**：

```ts
export * from './adapters/shadcn/index'; // 改成 ./adapters/naive/index 即换库
```

命令行等价物（脚本只做这一处文本替换 + 提示）：

```bash
pnpm ui:naive     # @ui -> adapters/naive
pnpm ui:shadcn    # @ui -> adapters/shadcn（默认产物）
```

这样 Vite（`resolve.tsconfigPaths` 读 tsconfig）、`vue-tsc`、`vitest`、Playwright（走 dev server）**四处同时跟着变**，不会出现"类型过了、单测解析不到"的半切换状态。三条纪律：

1. `src/ui/index.ts` 只放导出，不放实现——它是开关，不是门面。
2. 页面与 core **只准 import `@ui`**，不准 import `@ui/adapters/*`（oxlint R1 会拦）。
3. 切库后必须重启 dev server；非默认库记得先装依赖（`naive-ui` / `element-plus`）。

### 4.3 shadcn adapter（Tier 1，默认库）

- 实现方式：包装现有 `src/components/ui/*`，工作量最小。
- `components/ui` 保持原位（shadcn-vue CLI 的生成目标，`components.json` 不变），语义从"框架组件层"降级为"Tier 1 adapter 的实现目录"。
- `UiRoot` = `<slot />` + 现有 `QinToaster`。
- `notify()` 沿用现有 `core/base/qin-toaster/notification.ts`，但**签名归一化**：现有实现直接暴露 sonner 的 `ExternalToast` 类型，违反 R3，需改为 `UiToastOptions`。
- 已知代价：`qin-toaster/index.vue` 有 189 行针对 sonner DOM（`[data-sonner-toast]`）的指针交互定制（点击关闭、长按选中文本）。这些逻辑属于 Tier 1 特权，其他 adapter 不要求复刻（见 §9 R3）。

### 4.4 naive-ui adapter（Tier 2，M1 已实现）

已实现并有实测记录（见 §6.2.3），映射表与降级清单在 `src/ui/adapters/naive/README.md`。与 shadcn 的关键差异只有 4 条：

| 维度 | shadcn（默认） | naive |
| --- | --- | --- |
| 全局配置 | 各组件自带 Portal，无需 Provider | `NConfigProvider`（locale / `darkTheme` / `themeOverrides`）+ `NNotificationProvider` |
| 主题来源 | CSS 变量直接生效 | token 是 JS 对象 → `theme.ts` 运行时读 `src/style.css` 的变量映射成 `themeOverrides`（`oklch()` 退回兜底色） |
| 命令式 API | `notify` 直接调 `vue-sonner`；`confirm` 自造宿主 | `notify` 需 Provider 内的桥组件登记 `useNotification()`；`confirm` 同样自造宿主（naive 的 `useDialog()` 是 `role="dialog"`，语义不够） |
| 遮罩关闭 | 需 `@interact-outside` + `preventDefault()` | `:mask-closable="false"` 即可（naive 压根不关） |

`confirm()` 与 `AppCommand` 的实现成本见 §6.2.3 的偏差表：库里没有的组件（命令面板）比自己写要贵，269 行 vs 预估 120 行。

### 4.5 element-plus adapter（M4，Tier 2）

难点集中在全局样式：

1. **preflight 冲突。** element 的 `.el-button`、`.el-input__inner` 与 Tailwind reset 的 `box-sizing`/`line-height`/`background` 冲突，需 `styles.css` 定向覆盖。
2. **`ElConfigProvider`** 提供 locale + z-index，`UiRoot` 中包装。
3. **`ElMessageBox.confirm`** 返回 Promise，语义与 `confirm()` 接近，适配成本低。
4. **`el-select` 的 options** 支持数组，但 label 富文本受限，与契约一致。

M4 之前先做一次 2 小时的 spike：只装 element-plus + 一个 `AppButton` + 一个 `AppDialog`，确认 preflight 冲突可解再排期。

### 4.6 Adapter 准入清单

合并 PR 前逐项确认（写入 `docs/adapter-checklist.md`，M3 产出）：

- [ ] `src/ui/__tests__/contract.spec.ts` 全绿
- [ ] 暗色模式正确切换
- [ ] 语言随 vue-i18n 切换
- [ ] z-index 与 `--app-z-*` 对齐，弹窗叠弹窗层级正确
- [ ] preflight 冲突已修复，`AppButton` / `AppInput` / `AppSelect` 观感正常
- [ ] `pnpm typecheck` 无 `any`、无 `@ts-expect-error`
- [ ] 生产构建增量记录在 PR 描述里
- [ ] `README.md` 已知差异清单已更新
- [ ] e2e 子集（登录、用户 CRUD、菜单、权限）通过

### 4.7 实例：同一个 `AppButton` 在三个 adapter 里的样子

先看目录。两个 adapter **完全同构**——文件名一一对应，页面永远不该知道自己用的是哪个：

```text
src/ui/
├── contract.ts                      # 只有类型和接口，零实现、零 import
├── index.ts                         # export * from '@ui'（指向当前 adapter）
├── use-form.ts                      # 跨库共用，不进 adapter
└── adapters/
    ├── shadcn/
    │   ├── index.ts                 # 导出 14 个 App* + install()
    │   ├── app-button.vue           #  ≈28 行
    │   ├── app-input.vue            #  ≈50 行
    │   ├── app-select.vue           #  ≈70 行
    │   ├── app-dialog.vue           #  ≈60 行（拼 6 个 primitive）
    │   ├── ...                      #  共 14 个
    │   ├── styles.css               # 仅 shadcn 需要的 preflight 修正
    │   └── README.md                # 已知差异
    └── element/
        ├── index.ts                 # 同样的 14 个名字
        ├── app-button.vue           #  ≈35 行（el-button 有 loading，但要映射 type）
        ├── app-dialog.vue           #  ≈40 行（一个 el-dialog 就够）
        └── ...
```

**契约（`contract.ts`，唯一的"真相"）**：

```ts
export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'danger'
  | 'link';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface UiButtonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  block?: boolean; // 占满一行
}
```

**shadcn adapter**——注意它有两件事要做：翻译词表 + **自己补 `loading`**（shadcn 的 Button 没有这个能力）：

```vue
<script setup lang="ts">
import type { UiButtonProps } from '../../contract';
import { computed } from 'vue';
import { Button } from '@/components/ui/button';

const props = withDefaults(defineProps<UiButtonProps>(), {
  variant: 'primary',
  size: 'md',
});

const variantMap = {
  primary: 'default',
  secondary: 'secondary',
  outline: 'outline',
  ghost: 'ghost',
  danger: 'destructive',
  link: 'link',
} as const;
const sizeMap = { sm: 'sm', md: 'default', lg: 'lg', icon: 'icon' } as const;
</script>

<template>
  <Button
    :variant="variantMap[variant!]"
    :size="sizeMap[size!]"
    :class="block ? 'w-full' : ''"
    :disabled="disabled || loading"
  >
    <span
      v-if="loading"
      class="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
    />
    <slot />
  </Button>
</template>
```

**element-plus adapter**——同样的 props，内部完全不同：`el-button` 自带 `loading`（直接透传），但它没有 `outline/block`，得用 `plain` + class 拼：

```vue
<script setup lang="ts">
import type { UiButtonProps } from '../../contract';
import { ElButton } from 'element-plus';

const props = withDefaults(defineProps<UiButtonProps>(), {
  variant: 'primary',
  size: 'md',
});

const typeMap = {
  primary: 'primary',
  secondary: '',
  outline: '',
  ghost: '',
  danger: 'danger',
  link: 'primary',
} as const;
const sizeMap = {
  sm: 'small',
  md: 'default',
  lg: 'large',
  icon: 'default',
} as const;
</script>

<template>
  <ElButton
    :type="typeMap[variant!]"
    :size="sizeMap[size!]"
    :plain="variant === 'outline' || variant === 'ghost'"
    :link="variant === 'link'"
    :loading="loading"
    :disabled="disabled"
    :class="block ? 'w-full' : ''"
  >
    <slot />
  </ElButton>
</template>
```

页面里永远只写这一行，换库时它一个字都不改：

```vue
<AppButton variant="primary" :loading="saving" @click="submit">保存</AppButton>
```

**复杂项才看得出差别——`AppDialog`**。契约只有一个 `v-model:open` + 三个插槽，但 shadcn 要用 6 个子组件拼（`Dialog/Content/Header/Title/Footer` 等），element 一个 `<el-dialog>` 就完成，naive 要用 `n-modal` 且必须挂在 `n-modal-provider` 里：

| 库 | adapter 内部 | 行数 |
| --- | --- | --- |
| shadcn | `<Dialog>` 包 6 个子组件，`DialogContent` 里塞 header/footer 插槽 | ≈60 |
| element | `<ElDialog :model-value>` + `#header` / `#footer` 插槽 | ≈40 |
| naive | `<NModal>` + UiRoot 里注入的 `n-modal-provider` | ≈45 |

**这正是"单页样板量"被砍掉的地方**：改造前页面要写 5 个子组件嵌套，改造后 1 行。而 5 个子组件那套样板被搬进了 adapter——**只写一次，而不是在 23 个页面里各写一次**。

`index.ts` 里除了导出 14 个组件，还有 `install(app)`：把 `confirm()`/`notify()` 的宿主组件挂到全局，naive/element 在这里做 Provider 桥（把 `useMessage()` 实例写进模块级 ref）。`styles.css` 只放该库需要的冲突修正，不放设计 token（token 在 `src/style.css`，归框架）。

---

## 5. 生成器设计

### 5.1 三种形态的取舍

| 形态 | 产物干净度 | 维护者成本 | 社区贡献 | 结论 |
| --- | --- | --- | --- | --- |
| monorepo + 运行时多态 | 低（用户被迫吃 workspace/turbo） | 低 | 中 | 否，vben 的路，与"轻"冲突 |
| 多分支 `template-<lib>` | 高 | **高**（core 改动需 rebase N 个分支） | 低（无法 PR 加库） | 否 |
| **单仓 + 生成时剪枝** | 高 | 低（core 只写一次） | 高（加一个 adapter 目录即可） | **是** |

### 5.2 CLI 流程

```text
$ npm create qin-admin@latest

? 项目名称            my-admin
? UI 组件库            ❯ shadcn-vue (默认)
                       naive-ui
                       element-plus
? 需要哪些能力         ◉ 多页签  ◉ 权限指令  ◉ 国际化
                       ◯ 模拟数据  ◯ 水印  ◯ 示例业务页面
? 包管理器             pnpm / npm / yarn

✓ 模板版本 v1.2.0
✓ 已生成到 ./my-admin
  cd my-admin && pnpm install && pnpm dev
```

同时支持非交互模式（CI / 脚本）：

```bash
npm create qin-admin@latest my-admin -- --ui naive --no-mock --pm pnpm
```

### 5.3 剪枝步骤（生成器实现约束）

**只允许三类操作，不做 AST 改写**——这是控制生成器维护成本的关键：

1. **删目录**：删除未被选中的 `src/ui/adapters/*`；非 shadcn 产物删除 `src/components/ui/`、`components.json`。
2. **文本替换**：改写 `src/ui/index.ts` 的**一行 adapter 导出**（见 §4.2，tsconfig 与 vitest 均稳定指向该文件，无需跟着改）；改写 `package.json` 的 `name` / `description`。
3. **JSON 合并**：按 UI 库写入 `dependencies`；按能力选项裁剪 `src/views` 示例模块与 `locales` 语言包条目（以配置表驱动，不做代码分析）。

依赖注入规则。先区分"库专属"与"框架共用"：

| 归属 | 依赖 |
| --- | --- |
| shadcn 专属 | `reka-ui`、`vaul-vue`、`vue-sonner`、`class-variance-authority`、`@radix-icons/vue`、`@lucide/vue` |
| naive 专属 | `naive-ui` |
| element 专属 | `element-plus`、`@element-plus/icons-vue` |
| 三个产物共用 | `vue`、`vue-router`、`pinia`、`pinia-plugin-persistedstate`、`vue-i18n`、`@vueuse/core`、`@iconify/vue`、`morphicons`、`axios`、`alova`、`qs`、`json-bigint`、`localforage`、`nprogress`、`sortablejs`、`watermark-js-plus`、`clsx`、`tailwind-merge`、`tailwindcss`、`tw-animate-css` |

| 产物 | 写入该库专属依赖 | 移除 |
| --- | --- | --- |
| shadcn-vue | 上表 shadcn 专属全部 | naive / element 专属项 |
| naive-ui | `naive-ui` | shadcn / element 专属项 |
| element-plus | `element-plus`、`@element-plus/icons-vue` | shadcn / naive 专属项 |

Tailwind、Iconify、Vue 生态、请求层在三个产物中保留不变。

### 5.4 产物验收

生成器冒烟测试（M3 纳入 CI）：

```bash
for ui in shadcn naive element; do
  npm create qin-admin@latest smoke-$ui -- --ui $ui --yes
  cd smoke-$ui && pnpm install && pnpm typecheck && pnpm build
  # 断言：src/ui/adapters 下只有一个目录；dependencies 中只有一个 UI 库；无 workspace 文件
done
```

### 5.5 版本策略

- 模板 `1.x` 语义化版本；`create-qin-admin` 与模板**同版本号发布**，避免"模板分支漂移"。
- 生成的用户项目**不写入**模板版本依赖，不提供升级命令（升级 = 自己 diff）。这是轻量的代价，README 明确说明。
- adapter 不独立发版，随模板走。

---

## 6. 迁移计划

### 6.1 阶段划分

| 阶段 | 内容 | 工作量 | 门禁 |
| --- | --- | --- | --- |
| **M0** 契约试点 | 新增 `src/ui/`（contract + shadcn adapter 14 项）+ 改造 `system/user` 页面 + `@ui` 路径 | 3–5 天 | `pnpm check` 全绿、12 e2e 全绿、`system/user` 截图人工比对无差异（**已完成，实测见 §6.2.1**） |
| **M1** 异质验证 | 新增 naive adapter，同一页面跑通双库 | 3–5 天 | **go/no-go：契约漏水率 ≤15%**（**已完成：实测 0%，见 §6.2.3**） |
| **M2** 业务层迁移 | 把 **views 页面**全部迁到 `@ui`（45 个文件，含 UI 依赖的 38 个）；平台外壳不迁移（决策 7） | 1–1.5 周 | **已完成**：views 直连 0 处、R1 升 error 后 `lint` 0 warning（实测见 §6.2.4） |
| **M3** 生成器 | CLI、剪枝、CI 矩阵、文档 | 1 周 | 三产物 `build` 成功 |
| **M4** 第三库 | element-plus adapter | 1 周 | 准入清单全项 |

### 6.2 M0 具体改动

新增：

```text
src/ui/contract.ts
src/ui/index.ts
src/ui/use-form.ts                     # 可延后到 M2
src/ui/adapters/shadcn/index.ts
src/ui/adapters/shadcn/ui-root.vue
src/ui/adapters/shadcn/app-{button,input,select,switch,checkbox,tabs,tooltip,dropdown,dialog,drawer,popover,command}.vue
src/ui/adapters/shadcn/{toast,confirm}.ts   # 命令式 API
src/ui/adapters/shadcn/confirm-host.vue     # confirm() 的 AlertDialog 宿主
src/ui/adapters/shadcn/styles.css
src/ui/adapters/shadcn/README.md
```

修改：

```text
tsconfig.app.json          # 加 "@ui": ["./src/ui/index.ts"]
tsconfig.json              # 同上（Vite 的 tsconfigPaths 与 vue-tsc -b 都会读）
vitest.config.ts           # 加 '@ui' alias 指向 ./src/ui/index.ts（它不走 tsconfigPaths，见 §4.2）
src/ui/index.ts            # 唯一开关：一行导出指向 adapters/<lib>/index
scripts/switch-ui.mjs      # pnpm ui:shadcn / ui:naive / ui:element
src/main.ts                # 调用 adapter.install(app, ctx)；用 UiRoot 包 App
src/App.vue                # 包 <UiRoot>
src/views/system/user/index.vue   # 样板页改造（唯一改动的业务页面）
oxlint.config.ts           # R1 规则，先 warn
```

验收要求 `system/user` 页面**无视觉变化**：设 `QIN_ADMIN_E2E_VISUAL=1` 重新生成截图，与现有 `visual/user.png`、`visual/user-create-dialog.png` 人工比对（现状没有 `toHaveScreenshot` 断言，见 §7.2），这是 shadcn adapter 是否忠实包装的硬指标。

### 6.2.1 M0 实测记录（已完成）

`src/ui/` 22 个文件 / 1,642 行；其中 shadcn adapter 实现 **1,041 行**（审查修复后从 823 行增长，见 §6.2.2）（13 个 `app-*.vue`（M2 增加 `app-textarea.vue` 后为 14 个） + `toast.ts` + `confirm.ts` + `confirm-host.vue` + `ui-root.vue` + `index.ts` + `styles.css`），与 §3.9 预估的 650–950 行/库吻合。`src/ui/contract.ts` 311 行、`src/ui/use-form.ts` 176 行。

| 验收项 | 结果 |
| --- | --- |
| `pnpm fmt:check` / `pnpm lint` | ✅ 0 error / 212 warning（warning 全是 core 存量直连 `@/components/ui`，R1 先 warn） |
| `pnpm typecheck` | ✅ 通过 |
| `pnpm test` | ✅ 16 文件 / 103 用例 |
| `pnpm build` | ✅ 通过 |
| `pnpm test:e2e` | 36 passed / 6 failed / 22 skipped（5 个存量 + 1 个 flaky，单跑通过，见 §6.2.2）。**5 个失败全在 `e2e/app.smoke.spec.ts`（全局搜索、标签右键、移动端 ×2、Sonner 复制偏好），在 `HEAD` 上同样失败**，与 M0 无关；`e2e/system-user.spec.ts` 5/5 通过 |
| `pnpm bundle:check` | ❌ 539.1 KiB > 512 KiB；但 **`HEAD` 基线是 552.7 KiB，同样超标**，M0 反而降低 13.6 KiB（见 R10） |
| 直连 `@/components/ui` 的文件数 | 73（改造前 75；`views/system/user` 已出清） |

`src/views/system/user/index.vue`：933 → 862 行（-7.6%）。7 种原语（button/input/select/switch/checkbox/dialog/alert-dialog）全部换成 `@ui` 契约组件与 `confirm()`，页面里不再出现 `@/components/ui`。

实测暴露的 3 处设计偏差（已回写代码，M1/M2 复用）：

1. **`confirm()` 确认按钮不能用库的 "Action" 组件**。reka 的 `AlertDialogAction` 点击后自行关闭，`update:open(false)` 可能先于我们的 `@click` 结算，导致 `confirm()` 永远返回 `false`（症状：点"删除 → 确认"后没有任何请求）。现改为 `AlertDialogContent` + 原生 `<button>` + `buttonVariants`，由 adapter 唯一控制结算时机。**任何库的"点击即关闭"语义都不能直接当作 `confirm()` 的返回值来源。**
2. **用 `defineAsyncComponent` 拆 barrel 降体积无效**。把 6 个低频组件改成异步加载后总 gzip 仍为 538.9 KiB（修复后 539.1 KiB，差异来自守卫与 DEV 告警），说明 M0 的体积变化不来自静态 re-export，而是共享 chunk 归类（见 R10）。已回退成静态导入——异步只会多出首帧时序风险。
3. **不导出 `useUiLib()`**。shadcn 侧没有统一的库入口，M0 的逃逸约定改为"直接 `import '@/components/ui/<name>'` 并写 `// ui-escape: 原因`"；`useUiLib` 与 naive 的 Provider 桥一起在 M1 设计。

M0 遗留（进入 M2）：73 个 core/views 文件仍直连 `@/components/ui`（R1 212 条 warning）；`AppTabs` / `AppTooltip` / `AppDropdown` / `AppDrawer` / `AppPopover` / `AppCommand` 六个组件在 M0 没有真实调用点，要到 M2 迁移对应页面时才算被验证。

### 6.2.2 M0 收尾：独立审查与修复记录

M0 首轮验收后做了一次**只读审查**（独立 subagent，不改代码）：审计 `contract.ts` 与 `adapters/shadcn/**` 的语义一致性，产出 **6 条必修 + 17 条建议**。修复按文件域拆成 **3 个并行 agent**（互斥文件，避免互相覆盖）：

| agent | 文件域 | 主要修复 |
| --- | --- | --- |
| shell | `app-dialog` / `app-drawer` / `app-popover` / `ui-root` | `maskClosable` 默认 `false` 且只管遮罩；`Esc`/`×` 始终可关；四条用户主动关闭路径统一发 `cancel`；drawer 补 `interact-outside` 守卫；`width` 不可靠 → DEV 告警；popover 加 `contentClass`；ui-root `inheritAttrs:false` + `Teleport` container |
| controls | `app-select` / `app-input` / `app-switch` / `app-checkbox` / `app-tabs` | `Select` 全量转发 `$attrs`（原先 `id`/`name`/`aria-*` 全丢）；`multiple` 取首项；`lg` 用 `h-10!` 才压得过 `data-[size=default]:h-9`；`clearable`/`size`/`icon` 降级改为模块级只告警一次；`indeterminate` 显式不回写三态 |
| runtime | `toast.ts` / `confirm.ts` / `confirm-host.vue` / `app-command.vue` | `duration: 0` → `Infinity`（vue-sonner 用 `duration \|\| TOAST_LIFETIME`，0 会被当假值）；confirm state 挂 `globalThis` 防 HMR 分叉；宿主挂载登记 + 未挂载 DEV 告警；command 用 `key` 当唯一值、删掉覆盖 a11y 的 `description=""`、支持 `divider`、emits 改用 `UiCommandEmits` |

契约层随之补了 2 处：`UiPopoverProps.contentClass`、`UiCommandEmits`；以及 4 条 `@todo M2` 注释（`clearable` / `UiSwitchProps.size` / `UiOption.icon` / `UiTabItem.icon`）。

**教训（写进 M1 检查清单）**：审查发现的问题里，**没有一条是"选错库"造成的**，全部是"契约语义没落到实现"——`maskClosable` 默认值反了、`$attrs` 转发漏了、`0` 被当假值。跨库适配的成本主要在语义对齐，不在写第二套组件。

二次验收：`pnpm fmt` ✅、`pnpm check` EXIT=0（0 error / 212 warning）、`pnpm build` ✅、`pnpm bundle:check` 539.1 KiB（比修复前 +0.2，来自守卫与 DEV 告警）、`pnpm test:e2e` 36 passed / 6 failed / 22 skipped。6 个失败中 5 个与 `HEAD` 完全相同（`app.smoke` 的 `toHaveURL` 系列），第 6 个是 `e2e/app.smoke.spec.ts:86`（Morphicons 过渡），**单跑通过**（`--workers` 下并发 + 时序导致的 flaky），`e2e/system-user.spec.ts` 5/5 通过。

### 6.2.3 M1 实测记录（naive 第二库，go/no-go 已通过）

`src/ui/adapters/naive/` **23 个文件 / 1,826 行**（13 个 `app-*.vue`（M2 增加 `app-textarea.vue` 后为 14 个） + `ui-root.vue` + `confirm-host.vue` + `provider-bridge.vue` + `provider-api.ts` + `context.ts` + `theme.ts` + `toast.ts` + `confirm.ts` + `warn.ts` + `index.ts` + `styles.css` + `README.md`）。shadcn 目录同期是 1,051 行——差值来自 naive 要自己搭 Provider 桥、主题映射与命令面板，而 shadcn 侧复用的是项目已有的 `components/ui` 原语。

**切换成本 = 1 行，页面 0 行改动**（M2 收口后）：

```text
src/ui/index.ts     export * from './adapters/naive/index';   // 或 pnpm ui:naive
```

`tsconfig.app.json` / `tsconfig.json` / `vitest.config.ts` 的 `@ui` 全部稳定指向 `src/ui/index.ts`，切换时不需要碰它们；`views/` 与 `components/core/` 一行未改，`vite.config.ts` 也没动（`resolve.tsconfigPaths` 直接读 tsconfig）。

| 验收项 | naive 产物 | 对比 shadcn 默认产物 |
| --- | --- | --- |
| `pnpm typecheck` | ✅ 零错误 | ✅ 一致 |
| `pnpm build` | ✅ 通过（1.47s） | ✅ |
| `pnpm test:e2e` 全量 64 项 | **37 passed / 5 failed / 22 skipped** | 同样 37/5/22 |
| 5 个失败 | 全是 `e2e/app.smoke.spec.ts` 的 `toHaveURL` 系列（`:106`/`:115`/`:165`/`:251`/`:349`） | **与 default 完全相同**，与 UI 库无关（`HEAD` 上同样失败） |
| `e2e/system-user.spec.ts` | ✅ 5/5（含 `getByRole('alertdialog')`、`getByLabel('账号')`、按钮 disabled 断言、`span.rounded-md` 徽标） | ✅ 5/5 |
| `pnpm bundle:check` | ❌ 663.1 KiB / 576 KiB，`setting-*.js` **555.6 KiB raw**（naive-ui 体积） | ✅ 539.1 / 576 |
| 契约扩项需求 | **0**（图标字段 2 项 M0 已标 `@todo M2`） | — |

**go/no-go 结论：通过。漏水率实测 0%** —— 11 个业务页面 spec（user / menu / role / permission / message-log / file-center / cron / delete-flow / subject-permissions / access-mode / app.smoke）在 naive 产物上行为断言全绿，**没有任何一处需要绕开契约去直连 naive-ui 或改页面**。按 §6.1 的判据（≤15% 继续）应进入 M2。

#### 适配期发现的 4 处语义（只有 1 处是结构性的）

1. **Provider 是"组件树上的配置"**（唯一的结构性差异）：naive 的 locale / 暗色 / 通知位置都挂在 Provider 上，而 `install(app, ctx)` 是普通函数、拿不到组件实例 → `context.ts` 把 `UiContext` 引用登记到 `globalThis`，`toast.ts` 通过 `provider-bridge.vue`（Provider 内的不可见组件）取 `useNotification()` 实例。约 40 行，一次写对后不再影响任何页面。
2. **`confirm()` 不能用库的 dialog 服务**：`useDialog()` 渲染 `role="dialog"`，而删除确认应是 `role="alertdialog"`（e2e 依赖）。→ 与 shadcn 同构地自造 `ConfirmHost`（`NModal` + 自绘面板），结算时机由 adapter 唯一控制。**这与 M0 的教训同源：库的"点击即关闭"不能作为 confirm 的返回值来源。**
3. **`cancel` 只能挂一个出口**：naive 的 × 会先发 `@close` 再发 `update:show(false)`，两个都监听会发两次 `cancel`；只挂 `@update:show` 则 ×/Esc/遮罩各恰好一次，程序化关闭不发。
4. **`class` 的落点跨库不一致**：naive 的 `class` 多落在浮层或 wrapper 上（没有 `as-child`），shadcn 落在触发元素上；页面里给组件写布局类时要用 `size` / `contentClass`，不要指望 `class` 改控件内部尺寸。

#### 与 §4.4 原计划的 3 处偏差

| 原计划 | 实际 | 原因 |
| --- | --- | --- |
| `notify()` 用 `useMessage()` | `useNotification()` | 通知右上角定位、多行内容、可关闭，`message` 是单行轻提示，语义不够 |
| `confirm()` 用 `useDialog()` | 自造 `ConfirmHost` + `NModal` | `role="alertdialog"` 语义 + 结算时机可控 |
| `AppCommand` 约 120 行 | **269 行** | 键盘导航、筛选、空态、焦点管理、滚动入视口都要自己写；`estimates §3.9 的 100–140 行`对"库里没有"的组件偏低 |

#### 与 shadcn 侧降级清单的差异

两侧条数接近（shadcn 10 条 / naive 10 条）但**内容不同**：naive 少 5 条（`multiple` 单选降级、`popover trigger=hover` 降级、`switch size`、`checkbox indeterminate`、`input clearable` —— 这些 naive 原生就有），多出的是另一种性质（`notify` 位置由 Provider 决定、`class` 落点、`command` 手搭、`drawer` 厚度语义）。说明降级清单的规模主要由**契约超集**与**库的配置模型**决定，而不是由库的强弱决定。

### 6.2.4 M2 实测记录（业务层迁移完成，2026-11-19）

**范围按决策 7（H″）：只迁 `src/views/**`，平台外壳 35 个文件不动。\*\* 执行方式是 9 个 subagent 分三组并行（文件域互斥、禁止跑 pnpm/git），我负责契约扩项、lint 规则、门禁与收口。

| 项目 | 结果 |
| --- | --- |
| `src/views/**` 直连 `@/components/ui` | **0 个文件**（迁移前 38 个文件 / 73 处引用；全仓 75 处） |
| 平台外壳 `core/**` + `src/layouts/**` | 35 个文件，**豁免不动**（§6.5） |
| `src/ui/` | 48 文件 / **3,573 行**（含 README）；shadcn adapter **1,126 行**、naive adapter **1,902 行** |
| 契约项 | 13 → **14**（新增 `AppTextarea`） |
| `pnpm lint` | **0 error / 0 warning**（R1-A 已从 warn 升为 **error**） |
| `pnpm check` | ✅ fmt + lint + typecheck + test（16 文件 / **108** 用例） |
| `pnpm build` | ✅ |
| `pnpm bundle:check` | ✅ **533.8 KiB / 576**（M2 前 539.1，业务层迁移后**反而降了 5.3 KiB**） |
| `pnpm test:e2e` | **38 passed / 5 failed / 22 skipped**；5 个失败与 `HEAD` 完全相同的 `app.smoke` 存量 `toHaveURL` 系列 |

#### 契约在 M2 期间被迫扩的 4 项（都来自真实页面，不是猜的）

| 扩项 | 触发页面 | 形态 |
| --- | --- | --- |
| `AppTextarea`（第 14 个组件） | notice/manage-panel、tool/addons、serve-license ×2 | 新增契约组件；shadcn 无原语需自绘（15 行类名），naive 用 `NInput type="textarea"` |
| `UiTabItem.badge` | system/notice 收件箱未读角标（99+） | 字段，不是组件；shadcn 渲染进 `TabsTrigger`，naive 渲染进 `NTab` 默认插槽 |
| `UiTabsProps.listClass` | system/config 分组页签窄屏换行 | 字段；透传到 `TabsList` / `NTabs` |
| `UiInputProps.type` + `UiValueModifiers` | data-policy 到期时间（`datetime-local`）、多处 `v-model.number` | 前者补联合类型，后者让 adapter 显式消费 `modelModifiers`（否则 `modelmodifiers="[object Object]"` 漏到 DOM 且数字永不转换） |

另外给平台外壳的 `QinAvatar` 补了 `fallback` prop，让 online-user 的「头像 + 首字母」不必再 `ui-escape` 到 shadcn 的 Avatar——**这是外壳服务于业务层的正当改动（外壳仍然只依赖 shadcn）**。

#### M2 的 3 条教训

1. **业务视图是契约需求的最佳采样器。** M0/M1 只迁了 2 个页面，结论是"契约 13 项够用"；迁完 45 个 view 才发现还差 4 项能力。契约规模的正确测法是"漏一次补一次"，不是先验设计。
2. **`v-model.number` 在组件上不会自动生效。** Vue 只把修饰符以 `modelModifiers` prop 传给组件，转换必须由 adapter 做。不声明该 prop 的后果是双向的：数字不转换 + 脏属性漏到原生元素。
3. **`#footer` 移出 `<form>` 后必须显式接回。** 6 处表单用 `type="button" @click="submit"` 或 `form="<id>"` 保住原生 submit 链路；只改标签名会让回车提交/按钮提交二选一失效。

#### 仍然存在的降级（诚实记录，均为能力交集问题）

| 降级 | 位置 | 影响 |
| --- | --- | --- |
| 下拉分组标题丢失 | role 数据范围（原 `SelectGroup/SelectLabel`） | `UiOption` 无 `group` 概念，拍平成扁平列表；4 个选项都在，仅"按部门划分/按上下级关系划分"小标题不显示 |
| 下拉自身滚动高度无法传递 | permission-group 权限码（原 `SelectContent class="max-h-72"`） | `UiSelectProps` 无 `contentClass`；内容由浮层默认高度滚动 |
| 删除中禁用态丢失 | system/menu 删除确认（原 `:disabled="deleting"`） | `confirm()` 宿主没有 loading 语义；用户仍可重复点，业务侧靠接口幂等兜底 |
| 遮罩点击不再关闭弹窗 | 全仓 `AppDialog` 使用点 | 契约默认 `maskClosable: false`（与改造前一致的安全默认）；X / Esc 不受影响 |

**结论：M2 完成，"业务层只认契约、外壳固定 Tier-1"这条线已经用可验证的方式立住（`pnpm lint` 0 warning 就是证据）。**

### 6.2.5 M2 后的双库对等验证（naive adapter 全量 e2e，2026-11-19）

M2 只按默认库（shadcn）验证过。45 个 view 全部迁到契约之后，把 `@ui` 切到 naive 再跑一遍全量 e2e——这是"业务层只认契约"这个假设的真正压力测试，结果暴露了一类此前完全没想到的问题。

| 阶段 | naive 产物 e2e | 说明 |
| --- | --- | --- |
| M1（只迁了 2 个页面） | 37 passed / 5 failed / 22 skipped | 与默认库一致，因此当时判定"漏水率 0%" |
| M2 后首次跑（45 个页面） | **27 passed / 16 failed / 22 skipped** | 多出 11 个失败，全部是跨库**可达性**差异 |
| 补 `aria.ts` 后 | **38 passed / 5 failed / 22 skipped** | 与默认库**完全一致**；5 个失败仍是 `HEAD` 已有的 `app.smoke` `toHaveURL` 系列 |

#### 11 个失败的真实原因（不是业务逻辑，是 ARIA）

naive-ui 的控件在无障碍语义上是空的：

| 控件 | naive 的输出 | 页面/e2e 的依赖 | 表现 |
| --- | --- | --- | --- |
| `NSelect` | 没有 `combobox` / `listbox` / `option`（全仓 grep 不到 `combobox`） | `getByRole('combobox').click()` 打开、`getByRole('option', { name })` 选中 | 5 个 spec 直接超时 |
| `NTabs` | 没有 `tablist` / `tab` | `getByRole('tab', { name: '短信' })` 切页签 | message-log 3 个用例失败 |
| `NInput` | placeholder 渲染成组件内部的真实节点 | `getByLabel('新密码', { exact: true })` | 无障碍名称变成 **"新密码 请输入"**（label 文本被 placeholder 污染） |

修法是一层 90 行的 DOM 桥 `src/ui/adapters/naive/aria.ts`（`labelledText` / `applyLabelledName` / `applyRoles` / `observeRoles`）：

- **只加属性，不改事件、不改视觉**：`role` / `aria-selected` / `aria-disabled` / `aria-label`。
- 选择器绑定 naive 的类名（`.n-base-select-menu`、`.n-base-select-option`、`.n-tabs-tab`、`.n-tabs-nav`）——这是一层**显式的版本耦合**，已写进 README 的维护须知：naive 大版本升级时先跑 `e2e` 全量，类名变了这里会红。
- 菜单是 teleport 到 `body` 的，所以选择相关的桥用 `document` 级查询 + `MutationObserver`（过滤/异步选项会重渲染节点）；页签的桥挂在组件自己的根节点上。

#### 由此产生的契约责任（重要）

**ARIA 属于契约，不属于实现。** 页面写 `getByRole('combobox')` 之所以能跨库成立，是因为 adapter 承诺了"这个控件在无障碍树上就是 combobox"。所以：

1. 契约新增的每个组件，验收项里必须有"这个控件在无障碍树上的 role/name 是什么"（§7.1 的契约测试补齐这一条）。
2. 库不提供 ARIA 时，补齐是 adapter 的义务，不是页面的义务——页面不写 `role`，也不做 `ui-escape`。
3. 反过来说：**M1 的"漏水率 0%"是样本不足，不是契约完备**。M2 之后才真正验证了契约的语义宽度，这也是决策 7 的代价之一（外壳豁免让默认库的实现细节无法被非默认库"逼问"）。

#### 体积与预算（决策 9 落地的实测）

| 产物 | 总 gzip | 最大 JS 文件 | 预算（按库下发后） | 结论 |
| --- | --- | --- | --- | --- |
| shadcn（默认） | **533.8 KiB** | `index-*.js` | 总 576 / 单文件 360 | ✅ |
| naive | **650.2 KiB** | `setting-*.js` **592.9 KiB raw**（naive-ui 自身） | 总 720 / 单文件 640 | ✅（M1 时是 663.1，M2 后降 12.9） |

`scripts/bundle-size.mjs` 现在会**读 `src/ui/index.ts` 自动识别当前 adapter**，按 `BUDGETS` 取阈值（shadcn 576/360、naive 720/640、element 800/640 待 M4 校准），并在输出里打印命中的库与预算，避免"改了开关却还在用旧阈值"。

### 6.3 M2 分批顺序（实际执行记录）

原计划的 6 批（core/base → core/menu → core/layouts → views/system → views/tool → 收口）在决策 7（H″）后**只剩 views 部分**，实际按下表执行：

| 批次 | 范围 | 文件数 | 方式 |
| --- | --- | --- | --- |
| 2-1 | `views/exception/*`、`views/auth/*`、`views/dashboard`、`views/account/profile`、`core/data-view/pagination-bar.vue` | 9 | 3 个 subagent 并行 |
| 2-2 | `views/system/{menu,role,permission,permission-group}` | 4 | 1 个 subagent |
| 2-3 | `views/system/organization/*`、`dict`、`config`、`blacklist` | 5 | 1 个 subagent |
| 2-4 | `views/system/cron/*` | 4 | 1 个 subagent |
| 2-5 | `views/system/data-policy/*`、`notice/*` | 7 | 1 个 subagent |
| 2-6 | `views/system/{file-center,log-center,message-log,monitor,online-user,serve-license,verification-delivery}` | 7 | 1 个 subagent |
| 2-7 | `views/tool/{addons,codegen}` | 2 | 1 个 subagent |
| 2-8 | 契约扩项收口（`AppTextarea`/badge/listClass/modelModifiers）、R1 升 error、门禁与文档 | — | 我 |

每批的准入门禁一致：只改自己文件域、不动 `src/ui/**`、不跑 pnpm/playwright/git、保 e2e 选择器与可见文案、无等价物就保留并报告。

### 6.4 回滚策略

- M0–M1 只新增文件 + 改 1 个业务页面，`master` 功能不受影响，回滚 = 删除 `src/ui` + revert 2 个文件。
- M2 按批次合入，每批独立可 revert。
- 建议 M0/M1 在 `feat/ui-contract` 分支完成，M2 开始后按批次合入 `master`。

### 6.5 平台外壳豁免清单（决策 7）

`src/components/core/**` 与 `src/layouts/**` 共有 **35 个文件**直连 `@/components/ui/*`。它们**不迁移**，这是设计选择：外壳是平台底座，固定 Tier-1 shadcn 实现。

| 范围 | 文件数 | 直连的原语 | 说明 |
| --- | --- | --- | --- |
| `core/layouts/components/*` | 20 | button, dropdown-menu, sheet, popover, context-menu, avatar, input, dialog, command, tooltip, breadcrumb | 顶栏/侧栏/页签/移动抽屉/全局搜索等 |
| `core/layouts/qin-setting/*` | 10 | alert-dialog, button, sheet, tabs, input, switch, select, toggle-group, number-field, kbd, color-picker | 设置面板（`index.vue` 497 行 + 9 个子组件） |
| `core/layouts/qin-header`, `qin-avatar`, `qin-toaster` | 3 | button, avatar, sonner | 头部动作、头像、全局通知宿主 |
| `core/menu/*` | 4 | navigation-menu, hover-card, tooltip | 横向/纵向菜单（`NavigationMenu` 契约里没有等价物） |
| `src/layouts/basic`, `src/layouts/auth/components` | 2 | sheet 等 | 布局壳 |

**与 §6.5 早期版本的差异**：早期计划把上表 35 个文件逐个改成契约组件（约 2–3 天），以换取"产物只装一个 UI 库"。该计划**已撤销**（用户决策：菜单/布局/设置这类基础件不需要处理，只有 views 需要）。

**必须接受的三个后果**（写在这里，避免以后当成 bug）：

1. **非默认库产物同时装两个 UI 库** → naive 产物实测 663.1 KiB（shadcn 产物 539.1 KiB），体积预算必须按库下发（决策 9）。
2. **外壳观感恒为 shadcn**：选 naive/element 的用户拿到的是"shadcn 的壳 + naive 的内容区"。这是 H″ 方案的定位取舍，写在 README 里。
3. **`core` 里的组件（DataPanel/DataTable/StatusBadge/PaginationBar 等）继续可用 shadcn 原语**，所以它们天然是"外壳的一部分"，不承诺跟随内容区换库。

---

### 6.2.6 M2.5：「能力等值」改造（2026-11-19）

**起因。** 用户提出"缺的组件得封装进去，不能没有就降级"——审 M2 的产出发现，契约虽然被 45 个页面全覆盖（零泄漏），但 adapter 里还躺着 7 处"我知道没做，所以 DEV 告警"的降级。这正是换库会露馅的地方：页面代码没变，行为却变了。于是按 §3.10 的 R7 全部补齐。

| 项 | 改造前 | 改造后（shadcn adapter） |
| --- | --- | --- |
| `AppSelect multiple` | 降级单选 | `Popover` + `Command` 自建 listbox（`role=combobox`/`option`、选后不关面板、清空发 `[]`），并**拆成 `app-select-multiple.vue` 按需加载** |
| `AppInput clearable` | 未实现 | 仅 `clearable` 为真时包 `relative`（其余调用仍是单根 `<input>`，`<label>` 隐式关联不变），清除按钮 `aria-hidden`+`tabindex="-1"`，清空后回焦 |
| `AppCheckbox indeterminate` | 勾选后不回写三态 | 走 reka 的 `modelValue === 'indeterminate'`，渲染横线图标；另补 `size` 三档 |
| `AppSwitch size` | 忽略 | 尺寸类 + `[&>span]:` 覆盖 thumb 与位移，默认档逐像素不变 |
| `UiOption.icon` / `UiTabItem.icon` | 未渲染 | adapter 内渲染 `@iconify/vue`（naive 侧 `SelectRenderLabel` / `NTab` 插槽） |
| `AppPopover trigger="hover"` | 降级 click | 走 `ui/hover-card`；两分支统一 `isOpenControlled`（读 `getInstance().vnode.props`）——**不能写 `open === undefined`**：`open?: boolean` 会被 Vue cast 成 `false`，导致"不传 open 也受控在 false、点不开" |
| `AppDialog width` | 忽略 | 传了才写 inline `width`/`max-width`；文档注明会压掉响应式钳制，大宽度用 `min(48rem, calc(100vw - 2rem))` |

**顺带修掉的两处原因不明的问题。**

1. **e2e 的 5 个"HEAD 存量失败"其实可以直接修。** 之前一直把它们记成"存量、与本次无关"，实际根因是 `e2e/app.smoke.spec.ts` 的 mock 表漏了 `/api/auth/captcha`（登录页 `onMounted` 会取验证码配置，404 → `captchaError=true` → `handleSubmit` 直接 return，登录根本没发生）。补一行 mock 后这 5 个全过。**结论：把失败归因为"存量"之前，先确认它真的是环境问题而不是自己的 fixture 缺项。**
2. **e2e 里对库特有 DOM 的断言要按库门控。** `app.smoke` 里原本硬编码 `[data-sonner-toast]`/`data-x-position`/`user-select: text` 等 sonner 细节，这些不是契约能力。现在 `playwright.config.ts` 读 `src/ui/index.ts` 判定当前库并写进 `QIN_UI_LIBRARY`：契约层断言（提示文本出现）两库都跑，sonner 外观断言与那条专门测 Sonner 的用例只在默认库跑。naive 的登录提示会短暂盖住顶栏，用例里等它自动消失（3s）再继续。

**实测（shadcn 默认产物）**：`pnpm lint` 0 warning / 0 error；`pnpm check` EXIT=0（16 文件 / 108 用例，新增 `ui:coverage:check`）；`pnpm build` ✅；`bundle:check` **538.8 / 576 KiB**（最大单文件从 372.5 KiB 降到 **218.5 KiB**，`setting` chunk 的 gzip 从 109.8 → 63.1）；全量 e2e **43 passed / 0 failed / 22 skipped**（首次全绿）。naive 产物：typecheck 0 错误、`bundle:check` 650.2/720 ✅、e2e **42 passed / 0 failed / 23 skipped**（差的 1 个是被按库跳过的 Sonner 用例）。

> 体积下降里有一部分是**记账变化**而不是真的少下载：`defineAsyncComponent` 让 rolldown 把"急加载图 ∩ 新懒加载图"的共享模块提成新共享 chunk（`iconify-*.js` 141.9 KiB raw），它仍被 `setting-*.js` 静态 import 并在 `index.html` 的 modulepreload 里。真正离开首屏的是 Popover 原语（~10.7 KiB）与多选 SFC（~4 KiB）。要再降需要把 `adapters/*/index.ts` 里的 `AppCommand`/`AppPopover` 也改成按需导出——那是 M3 的事。

**契约覆盖率台账**（`pnpm ui:coverage`，已并入 `pnpm check`）：45 个页面里真正用到 9 个契约组件 + `confirm()`/`notify()`：`AppButton 34 文件`、`AppInput 29`、`AppSelect 25`、`AppDialog 22`、`AppSwitch 18`、`AppCheckbox 8`、`AppTabs 6`、`AppTextarea 3`、`AppTooltip 1`；`AppDrawer`/`AppDropdown`/`AppPopover`/`AppCommand` 为 0（按用户决策仍全量维护）。原生控件 14 处（树展开箭头、权限码 chip、file input、密码显隐、刷新按钮等定制外观），库直连逃逸 0。

## 7. 质量体系

### 7.1 契约测试（合并门禁）

```text
tests/ui/contract.spec.ts      // 对当前 adapter 逐项断言
  - AppButton: 渲染、loading 时禁止点击、iconOnly 有 aria-label
  - AppInput: v-model 双向、clearable、disabled
  - AppSelect: options 渲染、单选/多选、change 事件 payload
  - AppDialog: open 双向、confirm/cancel 事件、loading 时按钮禁用
  - notify/confirm: 返回 Promise / id 语义
  - UILabel: 每个契约组件都有可访问名称
```

需要新增开发依赖：`@vue/test-utils`、`happy-dom`。vitest 现状 `environment: 'node'`，UI 测试用文件级 `// @vitest-environment happy-dom` 隔离，不影响现有 16 个单测。

### 7.2 测试矩阵

| 产物 | `pnpm check` | 单测 | 契约测试 | e2e | 截图对比 |
| --- | --- | --- | --- | --- | --- |
| shadcn（默认） | 全量 | 全量 | 全量 | **12 个全量** | **12 张全量（人工）** |
| naive-ui | 全量 | 全量 | 全量 | 子集 5 个 | 不跑 |
| element-plus | 全量 | 全量 | 全量 | 子集 5 个 | 不跑 |

e2e 子集：`app.smoke`、`system-user`、`system-menu`、`subject-permissions`、`account-profile`。截图对比只对默认库跑，是明确的范围裁剪（见 §8）。

**视觉回归现状（重要，别高估）**：`e2e/visual-system-pages.spec.ts` 默认 `test.skip(env !== '1')`，且用的是 `page.screenshot()` 落文件、**没有 `toHaveScreenshot()` 断言**——它是给人看的本地对比工具，不是 CI 门禁。`visual/` 下现有 12 张有效基线（9 个列表页 + `user-create-dialog.png`、`permission-group-direct.png`、`login.png`），另有一张未被引用的遗留文件 `visual/tmp-login.png`（建议 M0 顺手删除）。

因此可选动作有两个，M0 时二选一：① 保持人工比对，成本为零，但回归靠人眼；② 给默认库补 `toHaveScreenshot()`，需先固定 viewport、locale、字体渲染，并接受"换库后截图必然不同"所以只对 shadcn 生效。建议 M0 先做 ①，M2 全量迁移完成后补 ②。

### 7.3 质量指标

| 指标 | M0 前 | **M2 实测（现状）** | M4 目标 |
| --- | --- | --- | --- |
| `components/ui` 直接引用点 | 75 | **0（views）/ 35 个外壳文件豁免** | 同 M2 |
| `core`/`layouts` 内 UI 依赖文件 | 35 | 35（豁免，不迁移） | 35（豁免） |
| 契约组件数 / 单项行数 | 0 | **14 / ≤269**（最大是 naive 的 `AppCommand`） | 14 / ≤270 |
| 单个 adapter 行数 | 4,390（shadcn 全景） | **shadcn 1,126 / naive 1,902** | ≤2,000 |
| 逃逸点数量 | — | **0（`grep ui-escape src/` 只剩 README 里的示例）** | 不增长 |
| 产物 runtime UI 库数量 | shadcn: 3（reka-ui, vaul-vue, vue-sonner） | shadcn 3 / naive 4（+naive-ui） | element 同理 |
| `pnpm lint` 的 R1 违规 | 75（无处告警） | **0 error / 0 warning** | 同 M2 |
| 生成 → `dev` 可访问 | — | — | ≤2 分钟 |

### 7.4 契约覆盖率台账（`pnpm ui:coverage`）

"要封装很多组件"这个担心是对的，但可以用数据管住：`scripts/ui-coverage.mjs` 扫描 `src/views`，输出四类信息——

1. **契约组件用量**（按 views 文件数）：哪些契约项真正被页面使用、哪些是 0。0 使用的项仍然维护（用户 2026-11-19 决策），但清单让"要不要加新契约项"有据可依：页面的真实需求是 9 个组件而不是 14 个。
2. **原生控件清单**：`<input>/<textarea>/<select>/<button>` 的位置。§2.3 允许原生 HTML + Tailwind，这份清单用于判断"是不是该封装成契约组件"（当前 14 处，多为树展开箭头、权限码 chip、密码显隐、file input 等定制外观按钮）。
3. **库直连逃逸**：带 `// ui-native:` 标记的 import，逐条列出原因。为 0 是当前状态。
4. **R1 违规**：直连库但没写逃逸原因 → `pnpm ui:coverage:check` 退出码 1。

典型输出：

```
契约组件用量（按 views 文件数）：
  AppButton        34
  AppSelect        25
  AppCommand        0  ← 页面未使用
…
汇总：契约组件 14 项 / 页面文件 45 个 / 原生控件 14 处 / 库直连逃逸 0 处 / 违规 0 条
```

---

## 8. 开源治理

### 8.1 支持等级

开源项目必须显式裁剪范围，否则 issue 会按"库数 × 版本"增长。

| 等级 | UI 库 | 承诺 |
| --- | --- | --- |
| **Tier 1（默认）** | shadcn-vue | 全量测试 + 截图比对 + 跟进 shadcn 上游变更 + 一周内响应 |
| **Tier 2（官方适配）** | naive-ui、element-plus | 契约测试 + e2e 子集 + 接受 PR；不承诺修复库本身的观感差异 |
| **Tier 3（社区）** | 其他（Ant Design Vue、TDesign…） | 提供 adapter 目录与清单，README 列出，不承诺响应时限 |

`README.md` 必须包含这段等级表，且"不支持"的东西要写清楚：不作承诺"换库视觉一致"、不承诺库的深色主题与框架完全协调。

### 8.2 贡献流程

新增一个 UI 库的 PR 必须包含：

1. `src/ui/adapters/<lib>/` 完整目录（含 `README.md` 已知差异）
2. 契约测试全绿截图或 CI 记录
3. 一份 `docs/adapters/<lib>.md`，说明映射表与坑
4. 在 `src/ui/adapters/README.md` 的索引里登记

Issue 模板增加 `ui: shadcn / naive / element / other` 标签，与框架层问题分开统计。

### 8.3 版本与破坏性变更

- 契约类型在 `1.x` 内保持向后兼容；新增能力走可选 prop。
- 破坏性变更（删除契约项、改 props 语义）必须升 `2.0`，并在 `CHANGELOG.md` 给出迁移指引。
- 框架层与 adapter 同步发版，不单独发 adapter。

---

## 9. 风险登记

| # | 风险 | 概率 | 影响 | 缓解 |
| --- | --- | --- | --- | --- |
| R1 | 契约漏水率 >30%，抽象不成立 | 中 | 方向失败 | **M1 设硬门禁**：统计需库特有 prop 的调用点占比，>30% 立即退回"单栈 + 多分支" |
| R2 | Provider 时序（naive/element 的 message/dialog 必须挂在 Provider 内）与现有 store 初始化顺序冲突 | 中 | M1 延期 2–3 天 | `UiRoot` 置于 `App.vue` 最外层，先于 `RouterView`；`install()` 在 `app.mount()` 前执行 |
| R3 | toast 交互逻辑跨库重写：现有 189 行 sonner DOM 定制（点击关闭、长按选中文本），其他库需重写 | 高 | 每个 adapter +150~300 行 | **契约降级**：其他库只保证点击关闭 + 自动消失，不保证长按选中文本。写入 adapter README |
| R4 | element-plus 全局样式与 Tailwind preflight 冲突难解 | 中 | M4 延期 | M4 前做 2 小时 spike；只装 `AppButton` + `AppDialog` 验证 |
| R5 | 用户期望"换库视觉一致"落空，产生 issue | 高 | 口碑 | README 与 §1.3 明确承诺边界；Tier 表前置 |
| R6 | 生成器剪枝逻辑脆弱（AST 改写失控） | 中 | 维护成本上升 | 只允许删目录/文本替换/JSON 合并三类操作，禁止 AST |
| R7 | adapter 静默漂移（契约测试缺失时） | 高 | 多库质量不均 | 契约测试为合并门禁；CI 矩阵强制 |
| R8 | 截图对比只在默认库做（且现状是人工比对），其他库出现布局回归无人发现 | 中 | 体验 | e2e 子集必含布局相关断言（侧栏折叠、页签拖拽、移动端抽屉），不依赖视觉层 |
| R9 | 模板用户量上来后，框架层改动需回归 3 个库 | 中 | 节奏变慢 | 契约测试 + e2e 矩阵自动化；框架层改动必须在三个产物上跑 CI |
| R10 | **`bundle:check` 预算是存量违约**：预算在 `a17b78f` 引入时总 gzip 476.0 KiB，`HEAD` 已涨到 552.7 KiB（+76.7 KiB，4 个提交的量），CI 的 `Check bundle size budget` 步骤在 master 上本来就是红的 | 已发生 | CI 红灯常态化，新改动无法用该步骤判断是否回归 | **M0 已把总gzip 降到 539.1 KiB（-13.6），并按 §10 决策 8 把预算调到 576 KiB + TODO(M2)** |
| R11 | **非默认库需要独立体积预算**：naive 产物 663.1 KiB、单 chunk `setting-*.js` 555.6 KiB raw（naive-ui 自身体积），直接套 576 KiB 总预算必红 | 已发生（M1 实测） | 生成器若对三产物用同一阈值，CI 矩阵必然假红 | **已处置（2026-11-19）**：`bundle-size.mjs` 按 `src/ui/index.ts` 自动识别 adapter 并套对应阈值（shadcn 576/360、naive 720/640、element 800/640 待 M4 校准）；实测 shadcn 533.8 / naive 650.2，见 §6.2.5 与 §10 决策 9 |

---

## 10. 待定决策

以下需要在 M0 之前或 M1 门禁时确定：

1. **`src/components/ui` 是否保留原位？** 建议保留（兼容 `pnpm dlx shadcn-vue add`，`components.json` 不变），语义降级为 Tier 1 adapter 的实现目录。若迁移到 `adapters/shadcn/primitives/`，shadcn CLI 需改 `components.json` 的别名，收益不足以抵消复杂度。
2. **`useForm` 是否引 zod？** 建议不引，自研 150 行规则对象。理由：模板用户不需要学两套 schema；零新增依赖符合"轻量"；`validator` 字段可塞入任意校验库。若社区强烈需求，可提供 `useZodForm` 作为可选封装。
3. **`AppTabs` 是否包含内容区？** 建议只做头部，内容由业务用 `v-if`/`v-show` 控制。理由：naive 的 `n-tabs` 与 reka 的 Tabs 内容挂载/卸载策略不同，强行统一会引入 `keepAlive` 语义分歧。
4. **是否提供 `useUiLib()` 逃逸 API？** shadcn 侧不提供（M0 已定，见 §3.6：它没有统一库入口，逃逸用"直接引原语 + `// ui-escape`"）；naive/element 侧在 M1/M4 提供并计数。没有逃逸通道的契约会逼用户改 adapter，反而破坏契约。
5. **element-plus 是否承诺为 Tier 2？** 建议承诺（覆盖国内最大人群），但在 README 里标注"M4 之后可用"。
6. **模板是否改名？** 建议保持 `qin-admin-template`，`create` 包另起名，避免破坏现有链接与生态。
7. **换库范围：全量（框架层 + 业务层）还是只换业务层（框架层永远 shadcn）？**（**2026-11-19 已决策：只换业务层，记为 H″**）

**结论**：`src/views` 走 `@ui` 契约、跟随库切换；`src/components/core/**` 与 `src/layouts/**` 固定 Tier-1 shadcn 直连，**不迁移、不参与换库**。理由与代价：

- 决策依据（用户指出）：菜单、布局、设置这类**平台底座**属于框架自带实现，不需要跟着业务换库；迁移它们只是机械替换，收益是"产物只装一个库"，成本是 35 个文件 + `qin-setting`(497 行)/`qin-toaster`(189 行) 的重写风险。既然目标用户是"想要个轻量后台"，外壳观感统一反而是优点。
- 收敛效果：M2 范围从"29 个 view + 35 个 core 文件"降到"只有 29 个 view"，工作量少约 2–3 天，也避免动到布局/菜单这种视觉基线最敏感的代码。
- **必须接受的代价**（详见 §6.5 末段）：非默认库产物同时装两个 UI 库（naive 实测 **663.1 KiB** → M2 后 **650.2 KiB**，shadcn 533.8 KiB）→ 体积预算按库下发（决策 9，已实施）；外壳观感恒为 shadcn，README 必须写明"换库 = 换内容区控件"；`core` 里的业务组件（DataPanel/DataTable/StatusBadge）天然属于外壳，不承诺跟换。
- 早期"全量换（F）"的分析保留在下方，作为背景：它证明全量换在技术上可行（M1 漏水率 0%），只是**不再选择**。

| 方案 | 产物里的 UI 库 | 迁移成本 | gzip 实测/估算 | 结论 |
| --- | --- | --- | --- | --- |
| H″：只换 views（**选定**） | shadcn（外壳）+ 业务库（views） | 省 2–3 天 | naive 实测 **663.1 KiB** | 用决策 9 的按库预算放行 |
| F：全量换 | 单库 | core 35 文件 ≈ 2–3 天 + `qin-setting`/`toaster` 重写 | shadcn 产物 538–539 KiB | 技术可行，但不再选 |
| H（早期草案，element 版本） | shadcn + element-plus | 同上 | 估算 670–750 KiB | 未采用（与 H″ 同类，只是库不同） |

历史事实（保留，供决策 9 参考）：`scripts/bundle-size.mjs` 的预算随 `a17b78f` 引入时产物 **476.0 KiB**，`HEAD` 涨到 **552.7 KiB**（R10），M0 之后 538.9 KiB、M2 当前 538.0 KiB。shadcn 预算已按决策 8 调到 576 KiB。

双库剩下的两个真实成本（H″ 也要认）：

1. **两套 overlay 系统共存**：shadcn 的层级由 `--app-z-*`（1000–3000）控制；若业务库自带 overlay（element 动态算 z-index、naive 走 NModal），跨层时要按 §3.5 的层级表手工对齐，焦点陷阱也是两套。
2. **视觉双风格**：外壳 shadcn、内容区业务库。这是 H″ 的定位取舍（好在业务库的观感正是用户选它的原因）。

3. **`bundle:check` 预算怎么处置？**（M0 收尾新增，**已决策：选 A，已实施**）现状：预算 512 KiB 是 `a17b78f` 设的（当时实测 476.0 KiB），`HEAD` 已 552.7 KiB，M0 之后 538.9 KiB。CI 的 `Check bundle size budget` 在 master 上已经是红灯，这条门禁目前没有约束力。

   | 选项 | 做法 | 优点 | 代价 |
   | --- | --- | --- | --- |
   | A | 把 `MAX_TOTAL_GZIP_BYTES` 调到 576 KiB，并留 TODO：M2 结束（直连 import 清零、chunk 重新收敛）后收回 512 | 立刻恢复门禁的报警能力，后续改动能被判断是否回归 | 暂时接受"比设计值胖 64 KiB" |
   | B | 现在先砍掉 40 KiB 存量 | 门禁立刻成立 | 与本方向无关的优化，会拖慢 M1；`setting` 共享 chunk（335.7 KiB raw / 102.8 KiB gz）需要单独定位 |
   | C | 不动 | 零成本 | CI 持续红，等于放弃体积门禁 |

   建议 **A**：先让门禁重新具备报警能力，把体积收敛列进 M2 批次 2-6（那时 `core` 不再直连原语，chunk 归属会重新洗牌，正好重估）；B 留作 M2 之后的独立任务。

   **执行记录（2026-11-19）**：`scripts/bundle-size.mjs` 的 `MAX_TOTAL_GZIP_BYTES` 已改为 `576 * 1024`，上方加了 `TODO(M2)` 注释说明"576 是迁移空间、不是目标线，M2 收敛后改回 512"。改后 `pnpm bundle:check` **EXIT=0**（539.1 KiB / 576 KiB，余量 36.9 KiB）。注意 `MAX_JS_ASSET_BYTES = 360 KiB` 与 `MAX_CSS_ASSET_BYTES = 160 KiB` 的单文件上限**没有动**，仍然有效。

4. **每个 UI 库的体积预算要不要分开？**（M1 实测新增；决策 7 定为 H″ 后**必须分开发**）**已决策：选 A 并已实施（2026-11-19，见下方执行记录与 §6.2.5）**。naive 产物 663.1 KiB、`setting-*.js` 单文件 555.6 KiB raw，而 shadcn 产物是 539.1 KiB / 无单文件超限。同一套阈值不可能同时约束两个库：

   | 选项 | 做法 | 评价 |
   | --- | --- | --- |
   | A | 生成器把阈值写进产物（shadcn 576 / naive 720 / element M4 实测后补），`bundle-size.mjs` 读配置 | **建议**：门禁对每个产物都有意义；代价是阈值要随库版本维护 |
   | B | 只对默认库跑 `bundle:check`，其它库不设门禁 | 简单，但非默认库的体积无人看管（与 R11 冲突） |
   | C | 统一压到一个值（例如 720） | shadcn 产物会失去"变胖"的报警能力，等于放弃 R10 的收敛目标 |

   附带发现：naive 的体积主要来自库自身（`naive-ui` 全量组件），而不是 adapter 代码（1,826 行 JS 经 gzip 后仅约 15 KiB）。如果将来要压 naive 产物，方向是**按需引入 `naive-ui/es/...` 的组件**，不是精简 adapter。

   **执行记录（2026-11-19）**：没有走"生成器把阈值写进产物"的路子，而是让 `scripts/bundle-size.mjs` **直接读 `src/ui/index.ts` 里的导出推断当前 adapter**：

   ```js
   const BUDGETS = {
     element: { jsAsset: 640 * 1024, total: 800 * 1024 }, // M4 实测后校准
     naive: { jsAsset: 640 * 1024, total: 720 * 1024 },
     shadcn: { jsAsset: 360 * 1024, total: 576 * 1024 },
   };
   ```

   `node scripts/bundle-size.mjs --check` 会打印 `UI library: naive（预算：…）`。实测两个产物均绿：shadcn **533.8 / 576 KiB**、naive **650.2 / 720 KiB**。这样即使临时 `pnpm ui:naive` 手动验证，也不必记得改预算；生成器剪枝时也无需再写阈值（决策 A 的"阈值随库维护"成本被消掉了）。

---

## 附录 A：M0 验收清单

- [x] `pnpm check` 全绿（fmt + lint 0 error / 212 warning + typecheck + 16 文件 103 用例）
- [ ] 12 个 e2e 全绿 —— **37 passed / 5 failed / 22 skipped**；5 个失败全部在 `e2e/app.smoke.spec.ts` 且在 `HEAD` 上同样失败（存量问题，非 M0 引入）；`system-user` 5/5 通过
- [ ] 12 张截图重生成后人工比对无差异（重点 `user.png`、`user-create-dialog.png`、`login.png`）—— 未做：该套件需要 `QIN_ADMIN_E2E_VISUAL=1` 手动开启，M0 阶段先以 e2e 行为断言 + 单元测试兜底
- [x] `src/views/system/user/index.vue` 中不再出现 `@/components/ui`
- [x] `pnpm build` 产物体积变化 <5% —— **-13.6 KiB（552.7 → 539.1）**，方向对；预算按决策 8 的 A 方案调到 576 KiB，`bundle:check` 恢复绿
- [x] `grep -r "@/components/ui" src/views src/core` 结果仅剩 M2 待处理清单（73 个文件）
- [x] `src/ui/adapters/shadcn/README.md` 完成，记录 13 组件映射、变体词表、能力降级、逃逸约定与样式归属

## 附录 B：术语

| 术语 | 含义 |
| --- | --- |
| 契约（contract） | `src/ui/contract.ts` 定义的组件 props/emits 与命令式 API 接口 |
| adapter | 某个 UI 库对契约的具体实现，位于 `src/ui/adapters/<lib>/` |
| 剪枝（prune） | 生成器在产出用户项目时删除无关 adapter 与依赖 |
| 逃逸（escape） | 业务页面绕过契约直接使用 UI 库能力的显式通道 |
| 漏水率 | 契约调用点中需要库特有 prop 才能满足的比例，M1 门禁指标 |
| Tier | 支持等级，决定测试覆盖与响应承诺 |
