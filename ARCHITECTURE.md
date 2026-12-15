# qin-admin-template 架构

> 状态：**M0–M5 已落地**（契约层试点并撤回、Vben 三层切分、生成器 + 六种产物跑通：shadcn / naive / element / antd / antdv-next / tdesign）。当前形态：内部设计系统固定 shadcn、平台外壳固定、业务页面直连目标库；`npm run create` 可生成六种最小示例项目，六种产物的生成 + 门禁矩阵已在 CI 跑（`.github/workflows/products.yml`）。生成器已发布为 `create-qin-admin`（版本记录见 `RELEASING.md`）。
>
> 演进过程与逐轮实测数据归档在 [`docs/architecture-evolution-2026-11-20.md`](docs/architecture-evolution-2026-11-20.md)。

## 0. 一页结论

- **目标**：开源的「简易版 Vben」——单应用、可读、默认就能当后台模板用，并且能生成使用不同 UI 库的项目。
- **换库不是全量替换**。Vben 的做法是三层切分：内部设计系统（shadcn）固定、平台外壳固定、业务页面直接用目标库；换库 = 换页面 + 把 token 注入该库主题。
- **外壳为什么固定**：菜单、布局、标签页、设置面板是框架自带 chrome，属于"平台的一部分"。Vben 的 5 个 app（antd / antdv / element / naive / tdesign）共用同一套 `packages/@core/ui-kit/`，外壳观感完全一致，只有表单控件走 per-app adapter——因为 Vben 页面是 schema 驱动的。
- **我们不做 schema 引擎**，页面是手写模板，所以直接使用库组件最省事：没有 adapter 这一层，也没有"能力降级"问题。
- **代价（必须接受）**：非 shadcn 产物同时装着 shadcn（外壳）与目标库（页面），体积预算按库下发；外壳观感恒为 shadcn。

## 1. 目标与非目标

### 目标

| # | 目标 | 落地方式 |
| --- | --- | --- |
| G1 | 开箱即用的中后台模板 | 布局四模式、标签页、偏好面板、权限、i18n、主题 |
| G2 | 支持生成不同 UI 库的项目 | `npm create` 时选库，页面与依赖按库替换 |
| G3 | 代码可读、可改 | 单应用结构，无 monorepo、无 turbo、无二次封装的表单引擎 |
| G4 | 品牌可配置 | 设计 token 集中在 `src/style.css`，库主题从 token 反推 |

### 非目标

- 不引入 monorepo / workspace 包拆分（Vben 的复杂度主要来自这里）。
- 不做运行时切库（同一份产物里同时渲染两套库）、不做 SSR。
- 不做 schema 驱动的表单/表格引擎（`VbenForm` / `VbenVxeTable` 那种）。
- 不承诺"控件外观跨库一致"——**换库就是要换外观**，只承诺布局骨架与交互语义一致。
- 不追求每库一套完整业务页；生成的模板只带最小示例页。

## 2. 三层架构

| 层 | 目录 | 跟 UI 库绑定？ | 换库时做什么 |
| --- | --- | --- | --- |
| 内部设计系统 | `src/components/ui/**` | 固定（shadcn + reka-ui） | 不动 |
| 平台外壳 | `src/components/core/**`、`src/layouts/**` | 固定（只用内部设计系统） | 不动 |
| 业务页面 | `src/views/**` | **跟随目标库** | 按目标库重写（生成时替换为最小示例） |
| 主题层 | `src/theme/**` | 按库提供映射 | 接上对应库的主题注入 |
| 业务逻辑 | `src/{api,store,router,utils,composables,directives}` | 不依赖 UI | 不动 |

```text
src/
├── components/
│   ├── ui/                 # 内部设计系统：shadcn-vue 原语（固定，Tier-1）
│   └── core/               # 平台外壳：布局、菜单、标签页、数据视图（固定）
├── layouts/                # 布局壳：basic / auth（固定）
├── views/                  # 业务页面：直接使用目标 UI 库
├── theme/                  # token → 各库主题（tokens / naive / element）
├── router/  store/  api/   # 与 UI 无关
├── composables/  utils/  directives/  locales/
└── style.css               # 设计 token 唯一来源
```

依赖方向（单向，靠 lint 保证）：

```text
views ──► 目标 UI 库（naive-ui / element-plus / @/components/ui）
  │
  └──► core（平台业务组件：DataTable/DataPanel/StatusBadge/QinIcon…）

core / layouts ──► @/components/ui/**（shadcn 原语）  ✗ 不允许直接依赖任何其它 UI 库
components/ui  ──► reka-ui / vue-sonner（原语与通知实现）
router / store / api / utils ──► ✗ 不允许依赖任何 UI 库
```

### 列表页 CRUD 封装（2026-12-08）

25 个系统页的「检索区 + 表格 + 分页」骨架高度重复，抽成三层（不引入 schema 引擎，页面仍是手写模板）：

| 层 | 位置 | 职责 |
| --- | --- | --- |
| 逻辑层 | `src/composables/use-list-page.ts` | 查询条件、分页、loading、错误、刷新、并发保护；与 UI 无关，任何库的产物都能直接复用 |
| 语义层 | `src/components/core/data-view/`（`QueryPanel` / `TableToolbar`） | 容器结构与默认按钮，筛选控件由页面插槽提供 |
| 适配层 | `templates/<ui>/files/src/components/crud/` | 同 props / slots / emits 契约的目标库实现（当前试点 element-plus），外观交给库自身默认样式 |

`src/views/system/blacklist/index.vue` 是迁移样例；后续页面按需迁移，详见 `src/components/core/data-view/README.md`。

### 滚动与弹层

- 滚动容器统一挂 `.qin-layout-scroller`（`scrollbar-gutter: stable`），任何时刻只有一个生效，避免「有滚动条/没滚动条」切换时内容横向跳动。
- 弹层（偏好设置、移动端抽屉、锁屏、全局搜索）用 `useLayoutScrollLock(openRef)` 计数式锁定：第一次锁快照内联 `overflow`/`padding-right`，全部释放才恢复，叠层不会互相解锁。
- 页面切换的离场动画用 `overflow: clip` 而不是 `hidden`——`hidden` 会把另一轴从 `visible` 提升为 `auto`，容器变成滚动容器，离场页更高时就会在动画中闪出滚动条。

### 焦点与键盘可达性

- 按产品要求**全局不显示焦点外框**：`src/style.css` 的无层规则 `:focus-visible { outline: none }` 同时覆盖自定义 outline 与浏览器默认 UA 焦点环，控件自身用边框/底色变化表达焦点。`e2e/a11y-focus-contrast.spec.ts` 断言「聚焦后 outline 为 none、box-shadow 与静止态一致」。
- 弹层（`Select`）默认 `bodyLock: false` + `disableOutsidePointerEvents: false`：下拉滚动由布局滚动容器负责，避免每次打开把 `body` 设成 `pointer-events: none` 触发整页重算（CDP 4× 降速下每次打开的长任务从 66–108ms 降到 0）。

### 返回顶部（弹弓按钮）

- 组件 `QinSlingButton` 在 `src/components/core/base/qin-sling-button/`，由 `LayoutBackTop` 使用；拖出 40px 算「上膛」，松手触发回调，轻点与键盘 Enter 直接触发，拖拽中 Esc 取消，`prefers-reduced-motion` 下跳过弹簧与粒子。
- 交互形态参考了 vue-bits 的 sling-button，但**代码是自研的**：react-bits / vue-bits 采用 MIT + Commons Clause，允许作为应用的一部分使用、禁止再分发组件本体，而本仓库以 npm 包形式分发模板，因此没有移植其代码，也没有引入 `motion` / `@hugeicons` 依赖。
- 配色全部取自主题（`--primary`、`--primary-foreground` 与橡皮筋的 `color-mix(...var(--background))`），随亮暗主题与品牌色变化；井口默认不画静止底色（只保留几何半径），需要凹槽视觉时传 `well-color`；`e2e/layout-back-top.spec.ts` 覆盖轻点、拖拽上膛、未上膛不触发与键盘回车四条路径。

### 关于"曾经存在的 `src/ui` 契约层"

M0–M2 期间实现过一套 `src/ui/` 契约层（14 个 `App*` 组件 + shadcn/naive 两套 adapter，3.5k 行，双库 e2e 全绿）。它解决的问题是"页面不写库代码"，但代价是**每个库都要把每个控件重新实现一遍**，而且遇到库能力差异就会出现降级（`multiple` 单选、`indeterminate` 不刷新、通知位置不可控、ARIA 全缺……）。

改用 Vben 模式后这条链路的消费方消失了：外壳固定、页面直连库，因此该层已移除（归档在 `docs/` 与 `/tmp/qin-src-ui-2026-11-20.tar.gz`）。

## 3. 硬规则（由 oxlint 保证）

| 规则 | 范围 | 内容 |
| --- | --- | --- |
| R1-A | `src/components/core/**`、`src/layouts/**` | 只允许 `@/components/ui/**`；**禁止**直接 import `naive-ui` / `element-plus` / `reka-ui` / `vue-sonner` |
| R1-B | `src/**`（排除 ui / core / layouts / views） | 禁止依赖任何 UI 库与 `@/components/ui` |
| — | `src/views/**` | 允许直接使用当前 UI 库（Vben 模式），不设限制 |

三条经验（踩过坑，写下来避免重复）：

1. **oxlint 的 override 是"整体替换"**：同一个规则被后匹配的 override 命中时，前一条的配置会被完全覆盖。所以 R1-B 必须显式 `excludeFiles` 掉外壳与页面，否则它们的配置会被 R1-B 顶掉，表现为"规则看起来没生效"。
2. 必须用 `pnpm lint` 验证，`pnpm exec oxlint src` 不加载项目配置（256 rules vs 179 rules），会看到一堆假 error。
3. `oxfmt --check` 也会检查 Markdown（本文档），改完文档要 `pnpm fmt`。

## 4. 主题注入

设计 token 的唯一来源是 [`src/style.css`](src/style.css) 的 `:root` / `.dark` 变量（主色、圆角、字号、危险色等）。内部设计系统直接吃这些变量，所以**外壳不需要额外注入**；只有"页面用目标库" 的产物需要把 token 翻译成该库的主题格式。

| 文件 | 作用 | 使用方 |
| --- | --- | --- |
| `src/theme/tokens.ts` | 运行时读 CSS 变量，算 hover/pressed 变体 | 所有产物 |
| `src/theme/naive.ts` | `useNaiveThemeOverrides()` → naive `themeOverrides` | naive 产物 |
| `src/theme/element.ts` | `applyElementTheme()` → 写 `--el-*` 变量 | element 产物 |

细节与接法见 [`src/theme/README.md`](src/theme/README.md)。三条约束：

- token 只从 `style.css` 读，不在 TS 里维护第二份色值。
- 库不认的颜色格式（`oklch()` / `color-mix()`）由 `readCssColor` 统一兜底。
- **字号不做绝对值对齐**：各库默认正文都是 14px，外壳是 16px，库侧只跟随 `fontSizeForLibrary()` 算出的"库默认值 + 框架增减量"（框架 16 → element 14，框架 17 → element 15），否则换库后业务页会整体大一号。

## 5. 生成器（M3，已实现）

```bash
npm create qin-admin@latest my-admin -- --ui naive --pm pnpm
# 本仓库内等价入口（不发包也能用）
node scripts/create/index.mjs my-admin --ui naive
```

三类操作，**禁止 AST 改写**（可预测、可审查）：删路径 / 文本替换 / JSON 合并。

### 5.1 模板分层（`templates/`）

```text
templates/
├── minimal/                 与 UI 库无关的最小示例基线
│   ├── manifest.json        剪枝清单 + 文本替换（accessMode、i18n、README）
│   └── files/               路由模块（dashboard + demo）、async.ts、static.ts、最小 e2e
├── api/                     后端语言层（--api，当前只有 go）
│   └── go/                  清单 + files/docs/backend.md（接口契约与环境变量说明）
├── shadcn/manifest.json     extends minimal，无额外依赖（页面直接用仓库视图）
├── naive/                   extends minimal + 注入 naive-ui + 8 个页面覆盖
├── element/                 extends minimal + 注入 element-plus + 7 个页面覆盖 + CRUD 适配层
├── antd/                    ant-design-vue
├── antdv-next/              antdv-next
└── tdesign/                 tdesign-vue-next
```

三层叠加：**minimal（共性）→ UI 库层（`--ui`）→ 后端语言层（`--api`）**。后两层只声明差异：UI 库层管页面与依赖，后端层管接口契约相关（当前 go 只带一份 `docs/backend.md`，说明"只有登录是真的"）。

清单字段：`extends`（父层先应用）、`remove[]`、`replacements[{file,exact,with}]`、`packageJsonPatch`、`files/`（整目录覆盖，同名胜出）。

两条硬规则：

- **文本替换必须命中**：锚点失配直接报错退出，避免模板演进后生成器静默失效（这是上一版设计里最大的脆弱点）。
- **`files/` 只放"该库需要替换的文件"**：共用的最小路由放在 `minimal/files/`，否则每加一个库都要复制一遍。
- **要删的页面必须从 `templates/<lib>/files/` 里一起删**：应用顺序是 `removePaths` → `copyOverrides`，只删仓库文件会被覆盖层加回来。

### 5.2 产物形态（实测）

| 项 | 内容 |
| --- | --- |
| 保留页面 | `App.vue` + 8 个视图：`dashboard`（静态工作台）、`demo`（当前 UI 库的组件演示）、`auth/login`（唯一真实接口）、`exception/{403,404,500}`、`account/profile`、`shared/iframe`（路由生成器里是静态 import，必须留） |
| 路由 | `src/router/modules/{dashboard,demo,index}.ts` + `async.ts` 只挂「工作台 + 组件演示」 |
| 数据来源 | 只有登录走真实接口；工作台/演示页/个人中心全静态；菜单来自前端路由（`accessMode: 'frontend'`，不请求 `/menu/all`） |
| 后端语言 | `--api go`（默认）：`templates/api/go` 注入接口契约说明；新增语言只加目录 |
| i18n | 补 `route.demo`（组件演示）、`route.demoComponents`（基础组件）、`common.save` |
| 剪掉的 | 系统管理全部页面（`src/views/system`）、注册/忘记密码页、模板自带的 35 个业务页、`router/modules/{examples,operation}.ts`、依赖它们的单测与 22 个 e2e spec |
| e2e | 只留 `app.smoke` 的最小示例版 3 条：游客跳登录、登录进工作台（含登录成功提示）、侧栏进「组件演示 → 基础组件」；其余 spec（含只针对后端菜单的 `access-dashboard-index`）都在 `remove` 里剪掉 |
| 端口 | `playwright.config.ts` 支持 `PLAYWRIGHT_PORT` 覆盖（默认 5455）；否则多个生成项目同时跑 e2e 会 `reuseExistingServer` 连到别人的 dev server |

### 5.3 主题注入

| 产物 | 额外依赖 | `App.vue` | 主题 |
| --- | --- | --- | --- |
| shadcn（默认） | — | 原样 | `src/style.css` 的 token 即设计系统本身 |
| naive | `naive-ui ^2.45.3` | `NConfigProvider(theme/themeOverrides/locale)` + `NNotificationProvider` + `NDialogProvider` | `src/theme/naive.ts`：读 CSS 变量映射主色/圆角，暗色走 `darkTheme` |
| element | `element-plus` ^2.14.8 | `ElConfigProvider` + `app.use(ElLoading)`（v-loading 指令必须全局注册） | `src/theme/element.ts`：写 `--el-*` 变量到 `:root`；暗色用 `theme-chalk/dark/css-vars.css` + `html.dark` |
| antd | `ant-design-vue` ^4.2.6 | `ConfigProvider(theme/locale)` + `AntApp`（提供 message/notification 上下文） | `src/theme/antd.ts`：`theme.token` 由 CSS 变量算出；暗色用 `theme.darkAlgorithm` |
| antdv-next | `antdv-next` ^1.4.5 | 同 antd（共用 `createAntdThemeTokens()`） | 同 antd |
| tdesign | `tdesign-vue-next` ^1.20.3 | `ConfigProvider(globalConfig)` + `watch(isDark)` 写 `html[theme-mode]` | `src/theme/tdesign.ts`：写 `--td-brand-color` 等变量到 `:root` |

`src/theme/**` 与 `App.vue` 是组合根/主题适配层，R1-B 对它们豁免（否则非默认库产物一生成就 lint 红）。

### 5.4 产物矩阵（2026-11-20 实测快照；当前 JSON 口径见 §6）

| 产物 | views | typecheck | build | test | lint | e2e | `bundle:check` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 完整模板（默认 shadcn） | 45 | ✅ | ✅ | ✅ 108 用例（当时） | ✅ | ✅ 43 passed | 567.1 / 576 KiB |
| 生成 shadcn 最小示例 | 8 | ✅ | ✅ | ✅ | ✅ | ✅ 6/6 | **393.3 / 576 KiB** |
| 生成 naive 最小示例 | 8 | ✅ | ✅ | ✅ | ✅ | ✅ 6/6（`--repeat-each=2` 12/12） | **562.4 / 720 KiB** |
| 生成 element 最小示例 | 8 | ✅ | ✅ | ✅ 73 | ✅ | ✅ 6/6 | **556.1 / 640 KiB**（单 CSS 465.6 / 560） |
| 生成 antd 最小示例 | 8 | ✅ | ✅ | ✅ 73 | ✅ | ✅ 6/6 | **631.7 / 730 KiB** |
| 生成 antdv-next 最小示例 | 8 | ✅ | ✅ | ✅ 73 | ✅ | ✅ 6/6 | **697.2 / 800 KiB** |
| 生成 tdesign 最小示例 | 8 | ✅ | ✅ | ✅ 73 | ✅ | ✅ 6/6 | **578.8 / 670 KiB** |

预算按库下发（`scripts/bundle-size.mjs` 读 `package.json` 依赖自动识别）：每个库有 `cssAsset` / `jsAsset` / `total` 三个阈值。element-plus 是整包引入样式（单个 css 约 466 KiB），所以它的 `cssAsset` 单独放到 560 KiB；其余库 CSS 在 180 KiB 以内。

验证方式就是生成器自己：`node scripts/create/index.mjs /tmp/smoke --ui naive --verify`（`--verify` 会跑 typecheck + build）。

### 5.5 已知取舍

- 生成项目里**没有** `tests/router/access-route-generator.spec.ts`（夹具依赖被剪掉的 `examples/operation` 路由模块）。
- e2e 只留最小示例版的 `app.smoke.spec.ts`（3 条）；其余 20 个 spec（含 `account-profile`、`access-dashboard-index`、`system-*`）都在 `templates/minimal/manifest.json` 的 `remove` 里剪掉，`check-minimal.mjs` 会断言产物 e2e 只剩这一个文件。
- 回归到后端菜单需要手工：`accessMode` 改回 `mixed` + 恢复 `router/modules` 的业务模块。
- 六个库的产物（shadcn / naive / element / antd / antdv-next / tdesign）都验证过 typecheck / build / test / lint / e2e / `bundle:check`；`--ui` 缺清单时**明确失败**（不会生成半成品）。
- 能力差异随库而变，逐库记录在各自页面文件头注释里：element 无 `v-loading` 之外的表格遮罩、`ElTree` 的 `default-checked-keys` 只增不减；antd 的 2 汉字按钮会自动插空格（`autoInsertSpace`）、弹层 role 固定 `tooltip`；tdesign 无 `Result` 组件、`t-input` 的 `$attrs` 落在包裹层。

### 5.5.1 产物依赖锁定：先装、再注入

生成的产物必须和模板**跑同一套工具版本**，否则会出现「模板绿、产物红」这类幽灵问题。历史上真实踩过一次：产物里 `oxlint` 是 1.95（模板是 1.68），新规则 `no-redeclare` 把模板里一个重名 `interface` 判成错误，产物 `pnpm check` 直接失败。

原因不在代码，在**安装顺序**：`templates/<lib>/manifest.json` 要往产物 `package.json` 里注入该 UI 库（如 `naive-ui: ^2.45.3`），而模板的 `pnpm-lock.yaml` 里没有这个包。改了 `package.json` 再 `pnpm install`，pnpm 认为 lockfile 与 `package.json` 不匹配，于是把所有 `^` 依赖**一起重新解析到最新**——`oxlint`、`tailwindcss`、`eslint-plugin-better-tailwindcss` 全部漂移。

现在的做法是两阶段：

1. 先拷模板的 `package.json` + `pnpm-lock.yaml`，**不含**注入依赖，执行 `pnpm install` → 按 lockfile 装出与模板一致的版本树；
2. 再 `pnpm add <lib>@<spec>` 只动新增依赖（加工后的 lock 只多出这一个包及其依赖），最后 `git add -A && git commit --amend` 折回初始化提交，产物历史仍是一条干净提交。

还有一层坑：**npm 打包会剔除所有 lockfile**（`pnpm-lock.yaml` 不在 tarball 里）。所以包模式（`--template-dir` 指向解包目录）默认拿不到锁，产物照样全量重解析。现在 `prepack`（[scripts/prepare-package.mjs](scripts/prepare-package.mjs)）会把根目录的 lock 预置成 `scripts/create/pnpm-lock.yaml` 一起发出去，生成器在包模式下把它补回项目根目录——真相源仍然只有根 `pnpm-lock.yaml` 一份。

`--no-install` 时给不出匹配的 lock，生成器会**删掉**拷进来的 lockfile（而不是留一个会触发全量重解析的旧锁），让用户第一次 `pnpm install` 生成自洽的锁。`scripts/check-products.mjs` 因此也改为让生成器负责安装，而不是先 `--no-install` 再自己 install。

### 5.6 升级机制：生成之后怎么跟进模板更新

生成出来的项目不是"死拷贝"：生成时会顺手建立一份**可三方合并的 git 历史**，之后模板的修复与改进能合进来。

```text
生成产物/
├── .git/                    commit A = 模板仓库的那个提交（真实 sha，离线从本地仓库 fetch 得到）
│                            commit B = 剪枝/替换后的项目（"初始化 <name>"）
└── .qin-template.json       模板来源 / 基线 ref / ui 库 / 剪枝清单 / 文本替换清单
```

```bash
git remote -v          # upstream → 模板仓库
git log --oneline -3   # 第一条 = 项目初始化，其父提交 = 模板快照

pnpm run upgrade --check   # 只看模板有哪些新提交（不动工作区）
pnpm run upgrade           # fetch upstream + git merge，冲突走 git 原生三方合并
pnpm run upgrade --tag v1.2.0   # 升级到指定版本（推荐，可控）
pnpm run upgrade --branch main  # 或跟随某个分支
```

几条设计取舍：

- **为什么用 git 而不是"文件哈希 + 覆盖"**：哈希方案只能判断"文件是否被改过"，改过的文件就没法自动合并；git 的三方合并能同时保留"模板的改动"和"你的改动"。这也正是 fork 的工作方式。
- **剪枝过的路径会自动"保持删除"**：模板后续改到某个生成时被剪掉的页面/测试，git 会报 modify/delete 冲突；`upgrade` 会用 `.qin-template.json` 里的 `pruned` 清单识别这类冲突，自动执行 `git rm` 保留删除，只把真正的冲突留给人。
- **不猜"你的改动"**：其余冲突一律停下、打印冲突文件与 `git merge --abort` / `--continue` 的操作提示，不做自动取舍。
- **升级后基线要提交**：`upgrade` 会更新 `.qin-template.json` 的 `ref`（如 `master@3629b6f` → `v1.2.0@abc1234`），提示你随合并提交一起提交，下次就能算清"从哪一版开始"。
- **依赖变化会提示**：合并后若 `package.json` / lockfile 有改动，脚本会打印对应的 `pnpm install` 与 `pnpm run check`。

**已生成的老项目**（生成器支持升级之前创建的）用 `--adopt` 补基线：

```bash
node scripts/create/index.mjs ./my-admin --adopt        # 需要指定模板仓库的 tag/分支时加 --ref v1.0.0
```

它会：备份到 `./my-admin.before-adopt` → 把模板快照检出成父提交 → 用现有文件重建第二个提交 → 写 `.qin-template.json` + 配 `upstream`。之后同样用 `pnpm run upgrade`。

`--no-git` 可以关掉 git 初始化（例如你要把产物放进已有仓库），代价是失去升级通道。

**已验证（2026-11-20 实跑）**：

| 场景 | 结果 |
| --- | --- |
| 生成（带 git） | 产物历史 = `模板提交 3629b6f` → `初始化 <name>`，`git status` 干净；`upstream` 指向模板仓库 |
| 生成（`--no-git`） | 无历史，其余一致；产物 `pnpm check` 仍 exit 0 |
| 合并模板更新 | 用本地临时分支模拟"改一处外壳文件 + 改一处已剪枝页面"：外壳文件三方合并成功，剪枝页面自动 `git rm` 保持删除，合并提交干净 |
| 老项目 `--adopt` | 备份 → 快照父提交 → 现有文件重建提交；`ui` 从依赖自动识别（naive/tdesign 都验证过）；随后 `upgrade --check` 正常 |
| 真实远端 | `upgrade --check` 对 `github.com/LLiuHuan/qin-template` fetch 成功，报告"没有新提交" |
| 产物门禁 | 生成的 shadcn 产物 `pnpm check` = fmt + lint 0/0 + typecheck + 73 用例，exit 0（生成器现在会按 oxfmt 的字母序写 `package.json`，否则生成后 `fmt:check` 直接红） |

### 5.7 版本化升级：不依赖 GitHub 的 `--from-package`

`upstream` 那套要求项目能访问模板仓库。**没有网络、或想钉住某个版本**时走包方式：

```bash
pnpm add -D qin-admin-template@1.2.0     # 装模板包（版本 = 模板版本，就是"升级到哪个版本"）
pnpm run upgrade --from-package           # 用包里的模板树做三方合并
pnpm run upgrade --from-package --package-dir ../other/node_modules/qin-admin-template
pnpm run upgrade --self-update            # 只换 scripts/upgrade.mjs 自己（它无法通过合并自我更新）
```

原理：包里装着**完整的模板树**（`src/`、`templates/`、配置文件……）。`upgrade` 用 `git read-tree`/`write-tree` 把这棵树的快照做成一个「只有 tree 的提交」，**父提交写成上次的模板基线**（`.qin-template.json` 的 `templateCommit`），于是它和项目里的模板基线有共同祖先，git 照样能做三方合并——不需要远端仓库。

三条确定性规则（否则每次升级都要人肉点冲突）：

| 冲突类型 | 处理 | 依据 |
| --- | --- | --- |
| 模板 `files/` 覆盖层生成的文件 | **保留本地**（`git checkout --ours`） | `.qin-template.json` 的 `overrides` 清单，生成时记录 |
| 生成时剪掉的路径 | **保持删除**（`git rm`） | `pruned` 清单 |
| npm 不打包的文件（`.gitignore` 等） | **保留本地** | 目标提交里没有该路径但本地有 |

合并完成后还会清理「只属于模板仓库」的路径（`docs/`、`templates/`、`scripts/create/`、`.github/`、`ARCHITECTURE.md` 等），避免模板自身文件漏进业务项目；基线元数据会自动提交，升级完工作区是干净的。

**依赖不参与自动合并**：`package.json` / lockfile 在模板树上会被替换成项目当前的内容（避免每次冲突），模板新增的依赖由脚本打印成清单让人确认。

发布动作（模板仓库这边）：

```bash
npm publish        # 需要先把 package.json 的 private 改成 false（或发布到自己的 scope）
```

`.npmignore` 排除了 `dist/`、`docs/`、`ARCHITECTURE.md`、`.github/`、`e2e/`… 但**保留** `src/`、`templates/`、`scripts/create/`、配置文件和 `tests/`+`e2e/`（后两者故意进包：项目里保留的用例要能跟着模板修）。

**已验证（2026-11-20 实跑，连续三轮）**：

| 场景 | 结果 |
| --- | --- |
| `npm pack` | 554 KB / 592 文件（含 `src/` 与 `templates/`） |
| 第一轮 1.0.0 → 1.1.0 | 模板改动合入、覆盖层文件保留本地、剪枝测试保持删除、`.gitignore` 保留、`docs/`+`templates/` 被清理 |
| 第二轮 1.1.0 → 1.2.0 | 以第一轮的模板提交为父，链式合并成功 |
| 第三轮 1.2.0 → 1.3.0 | 合并 + 基线自动提交，`git status` 干净 |
| `--self-update` | 从包内 `templates/minimal/files/scripts/upgrade.mjs` 覆盖项目里的升级脚本 |

**限制**：离线升级仍要求项目有 git 基线（`--no-git` 生成的没有）；`--adopt` 需要模板仓库的 git 历史，离线不可用。

**没有做的更激进版本**：把外壳（`src/components/core`、`src/layouts`、`src/router`、`src/store`）抽成运行时依赖 `@qin-admin/shell`、升级等同 `pnpm update`。它需要 monorepo 分层 + 依赖注入改造（`access-route-generator` 的 `import.meta.glob('../../views/**')`、`api`/`store`/`i18n` 反向依赖），与 D1「轻量、单应用、不引 monorepo」直接冲突，收益（版本号 UI）已被 A + `--from-package` 覆盖。

### 5.8 发布与 `npm create` 入口

对外发两个包（详细步骤见 [`RELEASING.md`](RELEASING.md)）：

| 包 | 内容 | 版本来源 |
| --- | --- | --- |
| `qin-admin-template` | 模板仓库完整树（`src/`、`templates/`、生成器、配置） | 仓库 `package.json` 的 `version`，与 git tag `vX.Y.Z` 对应 |
| `create-qin-admin` | 几十行 CLI（`packages/create-qin-admin/index.mjs`） | 独立 `version`，依赖范围指向模板包 |

```bash
npm create qin-admin@latest my-admin -- --ui naive
# create-qin-admin：require.resolve('qin-admin-template') → 把参数转给它自带的生成器
# 生成器收到 --template-dir <包路径>，于是从"包"而不是"仓库"复制模板
```

包模式与仓库模式的差别只有一个：包里没有 `.git`。这时生成器用 `git add -A -f .` + `write-tree` + `commit-tree` **合成一个基线提交**（不依赖模板自身的 git），产物历史仍然是「模板基线 → 项目」，`.qin-template.json` 的 `templateCommit` 记这个合成提交，后续 `upgrade --from-package` 照常三方合并（已实测：包模式生成 → 1.0.1 包升级 → 合并成功、基线自动提交）。

`prepublishOnly` = `pnpm run release:check`（`check` + 六产物 `products:check`），发布时再挡一次门禁。

## 6. 质量门禁

| 命令 | 内容 |
| --- | --- |
| `pnpm fmt` / `fmt:check` | oxfmt（含 Markdown 与 Tailwind 类名排序） |
| `pnpm lint` | oxlint（256 rules，含上面的 R1-A/R1-B） |
| `pnpm typecheck` | `vue-tsc -b` |
| `pnpm types:check` | `tsc -p tsconfig.scripts.json`（scripts / 生成器代码） |
| `pnpm test` | vitest，36 文件 / 407 用例 |
| `pnpm build` | `vue-tsc -b && vite build` |
| `pnpm bundle:check` | 按产物库套预算 |
| `pnpm test:e2e` | Playwright，23 个 spec / 86 条 `test()`；当前基线 72 passed / 22 skipped |
| `pnpm deps:check` | `scripts/check-deps.mjs`：lockfile、templates import 与 manifest 依赖交叉校验 |
| `pnpm locales:check` | `scripts/check-locale-usage.mjs`：`$t/$te` 字面量 key 与全部语言包对齐（zh/en key 数量未对齐也报错） |
| `pnpm check` | 以上七项串联（`fmt:check` → `lint` → `typecheck` → `types:check` → `test` → `deps:check` → `locales:check`） |

当前实测（默认产物）：lint 0 warning 0 error（414 文件 / 256 规则）、typecheck 0 error、407 用例全过、build ✅、bundle 567.1 / 576 KiB（存量债务线，见下）、e2e 72 passed / 0 failed / 22 skipped、语言 key 引用一致（112 个语言包文件 / 3083 处引用）。

`bundle:check` 的 576 KiB 是**存量债务的临时线**：预算在 `a17b78f` 引入时产物 476 KiB，之后 4 个提交涨到 552.7 KiB，CI 在 master 上本来就是红的。收敛到 512 以下后应改回。

## 7. 关键实测数据（归档）

| 主题 | 结论 |
| --- | --- |
| 外壳依赖面 | `src/components/core` + `src/layouts` 共 40 个文件用到控件原语（23 种），全部固定为 shadcn |
| 页面依赖面 | `src/views` 45 个 `.vue`、38 个直接使用 `@/components/ui/*`（换库时随库重写） |
| Vben 对照 | 5 个 app 共用 ui-kit；adapter/component 273–787 行、16–27 个表单控件；`web-antd` 的 views 里只有 2 个文件直接 import antd |
| bundle 曲线 | `a17b78f` 476.0 → HEAD 552.7 → 加契约层 538.9 → 移除后 552.9 → 三轮增强后 567.1 KiB（余量 8.9 KiB，98.5%） |
| naive 实测 | 页面与外壳都用 naive 时 650.2 KiB；`NSelect`/`NTabs` **完全没有** role/aria，需要 DOM 桥才能过 `getByRole` 断言 |
| 访问控制 | 后端 `v0052` 种子把 `DashboardHome.route_path` 写成 `/dashboard`（与父目录同路径）→ 首次登录 500；前端已做 index 子路由容错，后端补 `v0089` 迁移修正 |
| e2e 存量 | `app.smoke` 的 5 个失败根因是 fixture 漏 mock `/api/auth/captcha`（登录页 onMounted 取验证码配置），已修，现全绿 |

## 8. 演进记录（为什么变成这样）

1. **M0**：按"页面只认契约"实现 `src/ui/`（14 个组件 + shadcn adapter），system/user 页试点通过。
2. **M1**：加 naive adapter 验证跨库可行性，只用用户管理一页，e2e 与默认库一致（当时判定"漏水率 0%"）。
3. **M2**：把 29 个业务页 + 6 组 agent 并行迁移到契约层；期间被迫扩契约（`AppTextarea`、`tab badge`、 `modelModifiers` 等），并发现 naive 的 ARIA 缺口，补 DOM 桥后双库 e2e 齐平。
4. **用户反馈**（决定性）：
   - "缺失的组件要封装进去，不可能没有就降级" → 契约必须能力等值，成本 ×库数；
   - "菜单、布局、设置这种基础的不用处理，只有 views 要处理"；
   - "我都用 UI 库了，不就是想用对应库的样式效果吗"；
   - **"还是按 vben 那种来实现吧：只封装外层用到的组件，切换 UI 时外层对应切换，views 里直接用组件库，主题色圆角按平台 token 注入"**；
   - 最后确认：外壳固定不换（完全照 Vben）、`src/ui` 移除、主题注入换个地方。
5. **结果**：业务页回退到直连 `@/components/ui`，外壳零改动，`src/ui/` 归档，token→库主题迁到 `src/theme/`。

## 9. 决策记录

| # | 决策 | 理由 |
| --- | --- | --- |
| D1 | 单应用，不做 monorepo | 目标人群要"轻"，Vben 的复杂度主要来自包拆分 |
| D2 | 不做运行时切库 | 两套库同存会破预算、两套 overlay 抢 z-index、视觉双风格 |
| D3 | 内部设计系统固定 shadcn | 等价于 `@vben-core/shadcn-ui`，是外壳的地基 |
| D4 | 外壳固定不跟库 | Vben 5 个 app 的外壳完全一致；外壳是"平台"不是"控件" |
| D5 | 页面直连目标库 | 没有 adapter 就没有能力降级；页面本来就要按库重写 |
| D6 | 不做 schema 表单引擎 | 手写模板更易读；schema 是 Vben 重量的主要来源之一 |
| D7 | ~~契约层覆盖页面~~（已撤销） | 见 §2 末尾：成本 ×库数、降级不可避免、ARIA 缺口要逐库补 |
| D8 | 生成时只留最小示例页 | 业务页按库维护 ×N 不现实；模板定位是"骨架 + 参考实现" |
| D9 | 体积预算按产物库下发 | 非 shadcn 产物必然双库共存，同一阈值只会一直红 |
| D10 | 主题注入走 `src/theme/` | token 单一来源，库只是翻译目标；与外壳解耦 |
| D11 | 升级：git 三方合并（A）+ 版本化模板包（B′）；外壳运行时包化（B″）暂不做 | A：生成即两提交 + `upstream`，`pnpm run upgrade` = fetch + merge，零额外基础设施；B′（§5.7）：发布 `qin-admin-template` 包，离线时 `--from-package` 仍走三方合并，版本号 = 模板版本，不动 D1；B″ 需 monorepo + 依赖注入改造，与 D1 冲突且收益已被 A/B′ 覆盖 |

## 10. 待办与风险

| 类型 | 内容 |
| --- | --- |
| 待办 | 生成器 `create-qin-admin` 已发布（0.1.4），CI 的产物矩阵已覆盖六种 UI（`scripts/check-products.mjs --ui <lib>`）+ minimal job，剩余的是真实后端与视觉基线两套 e2e 的覆盖策略 |
| 风险 | 非 shadcn 产物的包体（element 实测 556.1 KiB，预算 640 KiB；antdv-next 697.2 / 800；naive 562.4 / 720）；生成器剪枝清单随页面变动漂移 |
| 风险 | 双库共存时暗色态需要两套变量同步；`style.css` token 变更要同时验证各库主题映射 |
| 债务 | `bundle:check` 的 576 KiB 临时线需要收敛回 512；当前已用 567.1 KiB（98.5%，余量 8.9 KiB），下一轮增强前应先拆 chunk（`basic` 路由与 locales 懒加载） |
| 债务 | 真实后端（`QIN_ADMIN_E2E_REAL_BACKEND=1`）与视觉基线（`QIN_ADMIN_E2E_VISUAL=1`）两套 e2e 在 CI 中永不执行，共 5 处 `test.skip`；可用 nightly + docker-compose 补上，或明确写清只做本地验证 |

## 附录 A 术语

| 术语         | 含义                                                        |
| ------------ | ----------------------------------------------------------- |
| 内部设计系统 | `src/components/ui/**`，shadcn-vue 原语，外壳的唯一控件来源 |
| 平台外壳     | `src/components/core/**` + `src/layouts/**`，固定不随库变化 |
| 业务页面     | `src/views/**`，直接使用目标库，换库时重写/替换             |
| 最小示例页   | 生成产物里保留的登录/仪表盘/CRUD 示例，用来展示该库的写法   |
