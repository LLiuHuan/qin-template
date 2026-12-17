# 发布与版本策略

仓库对外发布两个包：

| 包 | 内容 | 用途 |
| --- | --- | --- |
| [`qin-admin-template`](package.json) | 模板仓库自身的完整树（`src/`、`templates/`、生成器、配置） | ① 生成器数据源；② 离线升级（`pnpm run upgrade --from-package`） |
| [`create-qin-admin`](packages/create-qin-admin/) | 几十行的 CLI 包装 | 提供 `npm create qin-admin@latest` 入口，把参数交给模板包里的生成器 |

## 版本策略

- 版本号跟 **模板** 走，与 git tag 一一对应：`v1.0.4` ↔ `package.json` 的 `version: 1.0.4`。
- 生成的项目会把自己是从哪一版生成的记在 `.qin-template.json`：包模式是 `qin-admin-template@1.0.4`，git 模式是 `master@<sha>`。
- 用户升级时对齐版本：`pnpm run upgrade --tag v1.0.4`（git）或 `pnpm add -D qin-admin-template@1.0.4 && pnpm run upgrade --from-package`（包）。
- SemVer 口径：
  - **major**：删/改模板文件路径、改契约（`templates/*/manifest.json` 的 `remove`/`replacements` 语义）、改 `.qin-template.json` 结构；
  - **minor**：新增页面/库/脚本能力（例如新增一个可选 UI 库、新增 `upgrade` 子命令）；
  - **patch**：修 bug、升级依赖、样式修正。
- 破坏性变更（删文件、改名）在产物侧会表现为 `modify/delete` 冲突，**必须写进发布说明**，并建议用户先用 `--check` 看清楚再升。

## 发布前检查

```bash
npm whoami                       # 确认已登录
npm view qin-admin-template version   # 名字是否被占（被占就换 scope，见下）
pnpm run release:check           # = pnpm check + pnpm minimal:check + pnpm products:check（六种产物各跑一遍门禁）
npm pack --dry-run               # 看包里到底带了什么（应为 600 KB 左右、650 文件上下）
npm pack --pack-destination /tmp/prepub && tar tzf /tmp/prepub/*.tgz | grep -E "scripts/create/pnpm-lock.yaml|templates/api/.+/docs/backend.md"
# ↑ 这两项必须命中：lockfile 决定产物依赖版本，backend.md 是 --api 层的产物文档；
#   .npmignore 的目录忽略规则会按 basename 匹配任意层级（`docs` 连 templates/api/*/files/docs 一起排除），
#   已用 `!templates/api/*/files/docs/**` 开例外，改动 .npmignore 后务必重跑上面这条检查。
```

`bin` 字段要用 `"./index.mjs"`（带 `./`）。npm 发布时会打印 `bin[...] script name index.mjs was invalid and removed` 并自动纠正，注册表里的最终值是 `./index.mjs`（已验证 `npx create-qin-admin` 可用），这条 warning 可以忽略；但如果看到产物里**没有** `bin`，说明包发坏了，必须升版本重发（npm 不允许覆盖已发布版本）。

`prepublishOnly` 已经绑了 `release:check`，所以 `npm publish` 会再挡一次；CI（`.github/workflows/quality.yml` + `products.yml`）也会在 PR 上跑同样的门禁。

发布目录会被沙箱/缓存权限影响时，加 `npm_config_cache=/tmp/npm-cache` 再执行（本机 `~/.npm` 常常不可写）。

账号开了 2FA 的话 `npm publish` 会报 `EOTP`：带一次性口令发 `npm publish --otp=123456`，或在 npm 账号里建 Automation token 写进 CI。

## 发布步骤

```bash
# 1. 升版本（会打 v1.0.4 tag 并提交）
npm version minor -m "chore(release): %s"

# 2. 发布模板包（含 src/ 与 templates/，离线升级靠它）
npm publish

# 3. 发布 create-qin-admin（仅当 CLI 自身逻辑变了才需要；纯模板改动跳过这步）
#    注意：CLI 用 `qin-admin-template: ^1.x` 且启动时会对齐 registry 上的 latest，
#    所以**只发模板包**也能让 CLI 用上新模板。
#    顺序不能反：先发模板、再发 CLI，否则新范围在 registry 上解析不到
#    （`pnpm run deps:check` 会断言"CLI 的依赖范围覆盖模板当前版本"，发之前就会红）。
cd packages/create-qin-admin
npm version patch -m "chore(release): create-qin-admin %s"
npm pkg set dependencies.qin-admin-template="^1.0.4"   # 与根 package.json 的 version 对齐
npm publish

# 4. 推代码与 tag
cd ../..
git push --follow-tags
```

## 已发布版本记录

| 版本 | 说明 |
| --- | --- |
| 1.0.0 | 首个可用版本（六库产物 + 版本化升级 + `npm create` 入口） |
| 1.0.1 | 修复产物工具链版本漂移：注入的 UI 库改为「先按模板 lockfile 装、再 `pnpm add`」，避免 pnpm 全量重解析把 `oxlint` 等工具升到最新；顺带修 `layout-breadcrumb.vue` 的本地类型与组件重名（新版 oxlint 的 `no-redeclare` 会报错） |
| 1.0.2 | 把模板 lockfile 预置进包内（npm 打包会剔除 lockfile，包模式生成时补回），彻底钉住产物依赖版本；`create-qin-admin@0.1.1` 启动前对齐 registry 上的最新模板，避免 npx 缓存用旧版生成 |
| 1.0.3（CLI 0.1.1 已发布，无需重发） | 产物改为「工作台 + 组件演示」：去掉系统管理与运营概览、页面不再调用真实接口（只有登录走真实 API）；新增 `--api go`（后端语言层，产物带 `docs/backend.md`）；修面包屑切换页面时文字纵向抖动（`skewX` 去掉）；产物不再带 `.github`/`AGENTS.md`/`RELEASING.md` 等仓库专属文件 |
| 1.0.4（CLI 需发 0.1.4） | 主题适配层改为跟随平台 token 实时变化（改主色/圆角/字号不再需要刷新，`--font-size-base` 从无到有、库字号与外壳统一）；修菜单上下文（菜单外页面不再清空第二列、父子同址子项可点）、路由遮罩闪烁、redirect 成环白屏、关页签后重新打开复用旧实例；面包屑支持 `meta.activePath` 与 `meta.breadcrumbUseActivePath`、最大化后 Esc 可还原；产物 `version` 改为中性起点 `0.1.0`（不再继承模板包版本）；生成器新增 `removeScripts` 指令并自动剔除产物里指向已剪枝文件的脚本；工程门禁新增 `deps:check`（lockfile 副本与 manifest 注入一致）、`minimal:check`（最小模板层产物断言）、`types:check`（`scripts/*.mjs` 的 JSDoc 类型检查），`oxlint` 启用 9 条 type-aware 规则。**CLI 0.1.4 同时修了「registry 下载的模板包不校验生成器入口」的问题**，并新增门禁断言「CLI 的模板依赖范围必须覆盖模板当前版本」 |
| 1.1.0（CLI 无需重发：`^1.0.4` 已覆盖本版） | **新增「schema 驱动的通用列表页」**：核心层 `src/components/core/data-view/schema/`（`ListSearchField` / `ListColumn` 类型、`useListSchema` 逻辑、`useColumnDrag` 拖拽）不依赖任何 UI 库，六个 UI 库各一份渲染层 `src/components/crud/list-page.vue` 与 `templates/<ui>/files/src/components/crud/list-page.vue`——检索区「重置 / 查询 / 展开·收起」动作组右置（文案可配、检索区可整体隐藏）、表头上方功能行（刷新 / 检索 / 布局密度 / 全屏 / 列设置 / 设置）、勾选列改用各库自带的并居中、表头排序与筛选（筛选面板底部分割线 + 清空）、分页部件顺序 / 每页条数 / 跳页可配且居中、列设置支持拖拽排序且固定列（`fixed:'right'` 或 `hideable:false`）锁定在最后不可拖动不可隐藏；新增示例页 `src/views/demo/list-page`（模板仓库开发期 `/demo-list-page`，产物为「组件演示 → 通用列表页」`/demo/list-page`）。同时修复：`Select` 打开时选中项闪底色（reka-ui 焦点在选中项与触发器之间来回争夺，`:focus` 底色被反复覆盖，改为选中项常驻 `data-[state=checked]:bg-accent`）、跳页文字在暗色下不是主题文字色、开「边框」时表格上下重复描边。另含布局 / 导航（页脚版权、返回顶部、锁屏状态、跨标签页同步、页面切换过渡与离开确认）、请求层与工具函数、`locales:check` 新门禁，以及配套单测与 e2e 用例 |
| 1.1.1（CLI 无需重发：`^1.0.4` 已覆盖本版） | **主题适配与图标形变**：新增 `--primary-text` / `--primary-text-on-dark` / `--primary-text-header` 可读主色文本体系（所有把主色当文字/图标处统一改用 `text-primary-text`，浅主色自动派生 ≥4.5:1 的深色变体，暗色/半深色顶栏与侧栏各取对应派生值；填充/描边保持原色）；`pickContrastForeground` 改为白字对比度 ≥2:1 优先白、极浅色落深灰，五库实心主色按钮文字（element `--el-button-*text-color` / antd 与 antdv-next `--ant-btn-text-color` / naive `Button` token / tdesign `.t-button--variant-base`）跟随 `--primary-foreground`；`QinMorphIcon` 改用 `morphicons/dom` + `simplifyMorphPath` 与 canonical 图标数据（排序三态、展开/收起、全屏、菜单箭头、树形展开、密码显隐全部形变，新增 `action-morph-icons` 与单测）；表头排序/筛选图标移到最右并默认灰、激活主色，整格可点击排序（含键盘）；shadcn 检索区控件与按钮统一 32px；element 设置弹层间距收紧；antd / antdv-next 移除未分层 `reset.css`（修复头部图标变黑、输入框字号 16px）并调整登录输入高度，antdv-next 演示页 Input/Card 改 flex 间距与修复 i18n key；修双列菜单移出回位与纯图标条目尺寸 |

> 模板包与 CLI 包的版本关系：`create-qin-admin` 用 `qin-admin-template: ^1.x`，所以**只发模板包**即可，CLI 包会自动用上新版；只有 CLI 自身逻辑变化时才需要重发 CLI。两个包的版本号**不要求对齐**（模板每次修 bug 都发，CLI 几个月才动一次），但发布顺序必须是**先模板、后 CLI**，否则 `^1.0.4` 在 registry 上解析不到。这条顺序由 `pnpm run deps:check` 兜底。

## 包名被占用怎么办

`qin-admin-template` / `create-qin-admin` 都是通用名，可能已被占。换 scope 时改两处：

1. 根 `package.json` 的 `name`（例如 `@your-scope/qin-admin-template`）；
2. `packages/create-qin-admin/index.mjs` 里 `require.resolve('qin-admin-template/package.json')` 与 `packages/create-qin-admin/package.json` 的 `dependencies` 同步改成同一个包名。

生成器本身不关心包名，产物里的 `ref` 用的是包名（包模式），改名后新旧产物的 `ref` 不同属正常。

## 首次发布后自测

```bash
cd /tmp && rm -rf smoke && npm create qin-admin@latest smoke -- --ui naive --no-install
cd smoke && git log --oneline -2 && pnpm install && pnpm run check
```
