# 生成器模板目录（`templates/`）

这里放的是**生成产物时叠加到模板仓库上的那层东西**，不是运行时依赖。目录本身不会被复制进产物（生成器的排除清单里有 `templates`），所以改这里不会影响 `pnpm dev`。

## 结构

```text
templates/
├── minimal/                 与 UI 库无关的最小示例基线
│   ├── manifest.json        剪枝清单 + 文本替换（accessMode、i18n、README）+ 升级脚本注册
│   └── files/               覆盖到产物里的文件（dashboard/demo 路由、async.ts、static.ts、最小 e2e、scripts/upgrade.mjs）
├── api/                     后端语言层（--api）
│   └── go/
│       ├── manifest.json    label / description（当前不带额外依赖与替换）
│       └── files/docs/backend.md   产物里的接口契约说明
├── shadcn/                  manifest.json（extends minimal，无额外依赖）
├── naive/                   extends minimal + naive-ui 依赖 + 8 个页面覆盖
├── element/                 extends minimal + element-plus 依赖 + 7 个页面覆盖 + CRUD 适配层
├── antd/                    ant-design-vue
├── antdv-next/              antdv-next
└── tdesign/                 tdesign-vue-next
```

三层叠加顺序：**minimal → UI 库层（`--ui`）→ 后端语言层（`--api`）**。UI 库层管页面与依赖；后端语言层管接口契约相关文档/覆盖，当前 `go` 只有 `docs/backend.md`。额外提醒：删页面时**仓库文件与 `templates/<lib>/files/` 里的副本要一起删**（应用顺序是先剪枝、后覆盖）。

生成时的应用顺序：`minimal` → `<ui>`（后应用的覆盖先应用的）。

## 清单字段

| 字段 | 作用 |
| --- | --- |
| `extends` | 继承另一份清单，父层先应用 |
| `remove` | 相对产物根目录的路径，删目录或删文件；不存在则跳过 |
| `replacements[]` | `{ file, exact, with }`，**锚点必须命中**，否则生成失败（防止模板演进后静默失效）；`with` 里可用 `{{projectName}}` / `{{uiLibrary}}` |
| `packageJsonPatch` | 合并进 `package.json`（`dependencies` / `devDependencies` / `scripts` 是各自合并，不整体替换）。`dependencies` 里的新库不会直接写进 `package.json`，而是生成器先按模板 lockfile 装完、再 `pnpm add` 注入，避免 lockfile 全量重解析导致工具版本漂移 |
| `files/` | 整目录覆盖到产物根目录，同名文件胜出 |

## 升级机制（`files/scripts/upgrade.mjs` + `minimal/manifest.json` 的 `packageJsonPatch.scripts`）

- 生成器会在产物里建立 git 历史（父提交 = 模板仓库的真实提交，子提交 = 剪枝后的项目），写 `.qin-template.json`（模板来源 / 基线 ref / ui / 剪枝清单），并把模板仓库配成 `upstream`。
- 产物里的 `pnpm run upgrade` 就是 `templates/minimal/files/scripts/upgrade.mjs`：`fetch upstream` → `git merge`；`pruned` 清单命中的 modify/delete 冲突会按"保持删除"自动解决，其余冲突留给人。
- `--from-package` 模式不依赖远端：读已安装的 `qin-admin-template` 包树，建成一个「父提交 = 上次基线」的提交再做三方合并。`overrides`（生成时记录的覆盖层文件）冲突保留本地，npm 不打包的 `.gitignore` 一类保留本地，`docs/`、`templates/` 等模板仓库路径合并后清理。改了本文件后记得让产物跑一次 `pnpm run upgrade --self-update`。
- **改清单时要记得**：`remove` 里的路径会被写进产物的 `.qin-template.json`，升级时用来识别"这个文件是生成时故意删掉的"，所以不要把"以后可能还要用"的文件放进 `remove`，那样升级会一直自动把它删掉。
- 删除或重命名模板文件属于**破坏性变更**：产物侧会表现为 modify/delete 冲突，建议在发布说明里标注，并让用户用 `pnpm run upgrade --tag <version>` 对齐版本。

体积阈值不在清单里：`scripts/bundle-size.mjs` 按产物 `package.json` 的依赖自动判断 UI 库，并从自己的 `BUDGETS` 取 `cssAsset` / `jsAsset` / `total` 三个阈值（见 ARCHITECTURE.md §5.4）。

## 新增一个 UI 库产物

1. 建 `templates/<lib>/manifest.json`，`extends: "minimal"`，写 `packageJsonPatch` 的依赖。
2. 在 `templates/<lib>/files/` 写该库需要覆盖的文件：`src/App.vue`（Provider 与主题注入）、 `src/views/**` 的最小示例页、必要的页面语言包。
3. 主题注入接 `src/theme/<lib>.ts`：默认库之外不要往 `src/style.css` 里加库专属变量。
4. 跑 `node scripts/create/index.mjs /tmp/smoke --ui <lib> --verify`，产物必须能 typecheck + build。
5. 写列表页适配层 `files/src/components/crud/{list-page.vue,index.ts}`（见下节），契约必须与基础产物一致。
6. 更新 `ARCHITECTURE.md` §5 的产物表与 `scripts/bundle-size.mjs` 的 `BUDGETS`。

## 列表页适配层（`src/components/crud/`）

列表页的 schema、查询清洗、分页、列设置持久化都在平台核心层（`src/components/core/data-view/schema/`，与 UI 无关）。仓库根目录的 `src/components/crud/` 是渲染层，**每个库产出一份同契约实现**：

- 基础产物（shadcn）：`src/components/crud/{list-page.vue,index.ts}`，直接放在仓库里。
- 其它库：`templates/<lib>/files/src/components/crud/{list-page.vue,index.ts}`，生成时覆盖基础产物的同名文件；`index.ts` 除了导出 `ListPage`，还要再导出 `ListColumn` / `ListSearchField` 等类型（页面从 `@/components/crud` 引入类型）。
- 页面统一 `import { ListPage } from '@/components/crud'`，换库不用改页面；契约（props / 插槽 / 事件）见 [`src/components/core/data-view/README.md`](../src/components/core/data-view/README.md)。
- element-plus 产物额外提供 `query-panel.vue`、`table-toolbar.vue` 的适配；其余库只需覆盖 `list-page.vue`，第二层组件继续用核心 shadcn 版。
- 该目录在 `oxlint.config.ts` 的 `no-restricted-imports` 里被豁免，允许直接 import 目标库与 `@/components/ui`。
- antd / antdv-next 的 `App.vue` **不要** import `ant-design-vue/dist/reset.css` / `antdv-next/dist/reset.css`：未分层 CSS 的 `button, input { color: inherit; font-size: inherit }` 会压过 Tailwind `@layer utilities`，导致头部图标变黑、输入框字号被重置成 16px。antd / antdv-next 组件自身的 `.ant-card { margin: 0 }` 等也是未分层样式，需要上下间距的容器请用 `flex flex-col gap-*` 而不是 `space-y-*`。
- 主色前景与主色文本：各库实心主色按钮默认把文字写死成白色（element `--el-button-*text-color: var(--el-color-white)`、antd `colorTextLightSolid`、antdv-next `--ant-btn-text-color`、naive `Button.textColorPrimary` 等、tdesign `--td-text-color-anti`），浅主色下白字看不清。适配层要在各自 `App.vue` 的 `<style>` 里把这类按钮文字接到外壳的 `--primary-foreground`（naive 走 `themeOverrides.Button` 的五个 `textColor*Primary`，见 `src/theme/naive.ts`）；**只覆盖实心主色按钮**，排除 ghost / plain / text / link / dangerous / 禁用态，并且不要改库的全局浅色文字 token（tooltip 等深底组件共用）。**所有把主色当文字/图标的地方**（菜单、标签栏页签、头像首字、标签/状态徽章、文本按钮与链接、排序/筛选激活图标、加载图标、通知/锁屏/更新对话框、异常页等）一律用 `text-primary-text`（`--primary-text`，按当前明暗背景派生到 ≥4.5:1），不要直接 `text-primary`；填充/描边仍用 `bg-primary` 等原色。详见 [`src/theme/README.md`](../src/theme/README.md) 的「主色前景与主色文本」。
- 所有适配层必须行为一致（用户切换产物时手感不能变）：检索区动作组（重置 / 查询 / 展开收起，查询无图标）跟在最后一行右侧；表格上方一行左侧是 `toolbar-left` 插槽、右侧是纯图标按钮（刷新 / 检索开关 / 行高 / 全屏 / 列设置含排序 / 外观设置）；勾选列用目标库自带的复选框组件，不要自己拼；分页用目标库自带的，按 `pagination.items` 的顺序渲染并居中；列设置弹层内部点击不关闭，只有点外部或 Esc 才关，列表列出全部列并可拖拽排序（用核心的 `useColumnDrag`，不要各库各写一套），固定列（`fixed: 'right'` 或 `hideable: false`，如「操作」）作为只读项锁在最后、不可拖动不可隐藏；检索区标签在控件左侧同一行、动作按钮与控件等高；开启边框时只画单元格内部线（右 + 下），最后一列 / 最后一行不画线；表头排序（升→降→无）与筛选（多选 + 底部「清空筛选」）把 `sort` / `filters` 交给 `fetch`；表头右侧放小图标组：筛选按钮在前、排序图标固定最右，未激活灰色（`text-muted-foreground`）、激活切 `text-primary-text`，整格表头可点切换排序且点筛选按钮不触发排序；排序三态、展开 / 收起、全屏等原地切换图标统一用 `QinMorphIcon` + `@/components/core/base` 的 canonical 常量（`sortMorphIcon`、`chevronUpIcon`、`maximizeIcon` 等）；表格不提供标题/说明（页面自己写）；`toolbar` 直接是 `ListToolbarAction[]`；列设置列表左右留 2px 内边距以免拖拽高亮被裁；每页条数选择器宽度随文案自适应；跳页用目标库的数字输入组件，跟随当前页、失焦或回车提交后保留值。
- 逻辑不要复制：适配层只从 `useListSchema` 取状态、渲染控件；写入 `localStorage`、页码夹回、清空条件、列顺序都在核心层。

## 各库的主题注入位置

| 库 | 注入方式 | 文件 |
| --- | --- | --- |
| shadcn（外壳固定库） | 直接用 `src/style.css` 的 CSS 变量，无需注入 | — |
| naive-ui | `NConfigProvider :theme-overrides`，读同一批 CSS 变量 | `src/theme/naive.ts` + `templates/naive/files/src/App.vue` |
| element-plus | 写回 `--el-*` CSS 变量到 `:root`；暗色用 `theme-chalk/dark/css-vars.css` + `html.dark` | `src/theme/element.ts` + `templates/element/files/src/App.vue` |
| ant-design-vue | `ConfigProvider :theme="{ algorithm, token }"`，token 由 CSS 变量算出；暗色用 `theme.darkAlgorithm` | `src/theme/antd.ts` + `templates/antd/files/src/App.vue` |
| antdv-next | 同 antd（共用 `createAntdThemeTokens()`），外层再套 `AntApp` | `src/theme/antd.ts` + `templates/antdv-next/files/src/App.vue` |
| tdesign-vue-next | 写回 `--td-brand-color` 等 CSS 变量到 `:root`；暗色切 `html` 的 `theme-mode="dark"` | `src/theme/tdesign.ts` + `templates/tdesign/files/src/App.vue` |

所有库的产物**外壳完全一致**（菜单/布局/标签页/设置面板都是 shadcn），差别只在业务页面用的控件与控件外观；业务页的配色/圆角跟随平台 token，不额外维护第二套色板。

字号不按绝对值对齐：各库默认正文 14px、外壳 16px，库侧只跟随框架的增减量（`fontSizeForLibrary()`：框架 16 → 库 14，框架 17 → 库 15），整套刻度一起平移，具体见 [`src/theme/README.md`](../src/theme/README.md) 的"字号跟随策略"。
