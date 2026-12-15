# 与 vben 近半年更新的对比（2026-11-26）

对比基线：vben `v5.7.0`（`63a38dce4`，2026-05-21）→ `origin/main` `bf512713d`（2026-11-25），共 **332 个提交**（fix 144 / feat 48 / chore 30 / docs 20 / refactor 15 / 其余为 test/build/style/perf/ci/merge）。

方法：按目录热度（`packages/@core/ui-kit` 573 次、`packages/effects/layouts` 105、`packages/@core/base` 74、`internal/lint-configs` 56）挑出与已复刻区域相交的提交，逐条 `git show` 读 diff，再到本仓取证（读文件 + 跑探针/仿真），最后按「是否命中 / 是否值得做」分类。

> **本版修订**：初稿里有 2 条被 subagent 报为"确认命中"的结论，经仿真复验判定为**误报**（页签拖拽偏移、500 页重试假死），已从"命中"移到 §2.1「误报」并写明反证。另有 2 条（redirect 环、菜单外页面）在验证后**收窄了触发条件**。

---

## 0. 一页结论

| 分类 | 数量 | 说明 |
| --- | --- | --- |
| **确认命中（功能/正确性）** | 9 | P0-1 ~ P0-5（P0-5 由用户反馈倒推）、P1-1 ~ P1-4 |
| **确认命中（工程质量）** | 5 | `check-deps.mjs`、minimal 进 CI、oxc 配对、运行时配置 hash、`scripts` 类型检查 |
| **已等价实现**（vben 修了，我们本来就没这问题） | 18 | 请求刷新竞态、权限初始化竞态、偏好存储、页签 `%XX`、双列宽度等 |
| **误报**（初判命中，实测不成立） | 2 | 页签拖拽偏移、500 页重试假死 |
| **不适用**（架构不同，前提不成立） | 13 | 级联层、turbo/workspace、eslint 桥接、双 OS matrix 等 |
| **未实现但价值低** | 1 | `dvh` 回退（滚动锁已于 2026-12-08 实现，最大化 Escape 已修） |

**最值得先做的两条**（都是 5 个产物共有的"用户改了不生效"）——**均已修复，见各自小节「状态」行**：

1. ✅ **改主色/圆角后库组件颜色不变** —— 5 个产物的 `App.vue` 里，主题适配层只依赖 `isDark`；改主色后要切一次明暗才"顺带"刷新。改 10~20 行。
2. ✅ **字号设置对库完全无效** —— `--font-size-base` 全仓从未定义，`src/theme/tokens.ts:84` 永远取 fallback `14`，而外壳根字号默认 16px。改 2 行（另外发现 naive/tdesign 的字号是**成套刻度变量**，只改一个基准不生效，已一并修）。

---

## 1. 确认命中（按优先级）

### P0-1 五套产物的主题适配层不响应主色/圆角/字号

| 项 | 内容 |
| --- | --- |
| vben 对应提交 | `50f4ede30` `fix(@vben/preferences): 同步插入样式标签` (#8420) |
| 关系 | **同一症状，不同根因**。vben 是重复 `<style>` 标签导致读到旧值；我们是**依赖收集不足**导致根本不重算 |
| 我方机制 | 全仓无 `updateCSSVariables`/`createStyleTag`/`createElement('style')`（一律 `root.style.setProperty`，天然同步幂等）。主色写入点两个：`src/components/core/layouts/qin-setting/components/appearance-settings.vue:161/191-196/198-205` → `src/store/modules/setting.ts:236-247` 的 watch → `:312-332 applyStaticAppearance()`（只写 `--primary`/`--sidebar-primary`/`--ring`/`--radius`/`root.style.fontSize`） |
| 缺陷 | 5 个产物的 `App.vue` 里主题适配层**只订阅 `isDark`**：<br>• `templates/element/files/src/App.vue:29` setup 顶层**只调一次** `applyElementTheme()`（`src/theme/element.ts:49`），无 watch<br>• `templates/tdesign/files/src/App.vue:29-40` 只 `watch(isDark)`<br>• `templates/{naive,antd,antdv-next}/files/src/App.vue` 的 `themeOverrides`/`themeConfig` 是 `computed`，但只读 `isDark`（`src/theme/naive.ts:30` 的 `void toValue(isDark)` 是**唯一**依赖）<br>→ `--primary` 变了但 computed 不失效，`readDesignTokens()` 不会重跑 |
| 现象 | 设置面板改主色 → 外壳（Tailwind token）立刻变色，库组件（element/naive/antd/tdesign）保持旧色；**切一次明暗才生效**，刷新也生效（但没人想刷新） |
| 改法 | element：`watch(() => [prefs.theme.primaryColor, prefs.theme.radius, prefs.theme.fontSize, isDark.value], applyElementTheme, { immediate: true, flush: 'post' })`；tdesign：watch 源补 `primaryColor/radius/fontSize`；naive/antd/antdv-next：computed 里显式读 `prefs.theme.primaryColor`/`radius`/`fontSize` 建立依赖（`void` 或进 token 参数均可） |
| 成本 | 0.25d（10~20 行 + 6 产物肉眼验证） |
| **状态（2026-11-26 已修）** | 没有让 `src/theme/*` 反向 import store（`src/theme` 是产物侧模块，仓库自身不装库，不能引入耦合）。改为新增 **`src/theme/appearance.ts`**：`useAppearanceVersion()` 用 `MutationObserver` 观察 `document.documentElement` 的 `class`/`style`，`queueMicrotask` 合并同一次外观变更的多次写入 → 一个"外观变了"的版本号 ref。5 个产物 `App.vue` 改为 `watch([appearance, isDark], …)`（element/tdesign）或 `computed` 里 `void appearance.value`（naive/antd/antdv-next）。**实测**（`/tmp/t1-fs2.mjs`）：改 `--primary: #ff0000` 后 element/naive/tdesign 按钮底色均变 `rgb(255, 0, 0)`；改 `--radius: 1.2rem` 后圆角 8px → 19px。 |

### P0-2 `--font-size-base` 从未定义 → 字号设置对库完全无效

| 项 | 内容 |
| --- | --- |
| 证据（一行可证） | `grep -rn -- "--font-size-base" src/ templates/` 只命中 `src/theme/tokens.ts:72`（注释）与 `:84`（读取），**没有任何地方定义**。于是 `readCssVar('--font-size-base', '14')` 永远返回 fallback `14` |
| 消费点 | `src/theme/antd.ts:24` `fontSize: tokens.fontSize`、`src/theme/element.ts:44` `--el-font-size-base`、`src/theme/naive.ts:39` `common.fontSize`、`src/theme/tdesign.ts:18` `--td-font-size-base` |
| 症状 | `ThemeDefaults.fontSize = 16`（`src/utils/preference/theme.ts:37`）只经 `root.style.fontSize = '16px'` 影响 **rem 工具类**；库组件拿到的是 14px。即①默认就不一致（外壳 16 / 库 14）；②用户把字号调到 15~22 时库侧毫无变化 |
| 改法 | `src/style.css` 的 `:root` 加 `--font-size-base: 16px`；`applyStaticAppearance()` 里同步 `root.style.setProperty('--font-size-base', \`${preferences.theme.fontSize}px\`)`；`tokens.ts:84` 保留 fallback 兜底 |
| 成本 | 0.25d（含 6 产物验证） |
| **状态（2026-11-26 已修，且发现两个库的刻度问题）** | 变量与写入点已按上述改法落地（`tokens.ts` fallback 也改成 `16`，与外壳默认一致），新增 `tests/utils/theme-tokens.spec.ts` 锁住"库侧兜底 = 外壳默认 16"。**但实测只有 element 立即生效**：<br>• element：`--el-font-size-base` 是单一基准（库内 52 处引用），改 1 个变量即全局生效 ✅<br>• naive：`common` 是**整套固定刻度**（`fontSizeMini/Tiny 12`、`Small/Medium 14`、`Large 15`、`Huge 16`、`borderRadius 3`、`borderRadiusSmall 2`），按钮读 `fontSizeMedium`，只写 `fontSize` 无效 → 已改为以 `tokens.fontSize`/`tokens.radiusPx` 为基准**按比例展开整段刻度**<br>• tdesign：**根本没有 `--td-font-size-base` 这个变量**（库内 0 命中），组件消费 `--td-font-size-body-{large,medium,small}`（49/44/12 处）、`--td-font-size-title-large`（7 处）、`--td-font-size-headline-medium`（1 处），圆角消费 `--td-radius-{small,default,medium,large}`（111/30/17/4 处） → 已改为按比例写这整套变量<br>**修后实测**：默认 16px 基线下 naive 按钮 17.1px / tdesign 18.3px；把 `--font-size-base` 改 20px 后分别变 21.4px / 22.9px（等比跟随，不再是写死的 15/16px）。<br>⚠️ 这一步是**等比缩放**，会让库组件比库默认大一圈，已被 P0-5 改成"平移增减量"；此处数字仅作当时记录。 |

### P0-3 菜单父子同 path → 子菜单项点击无反应

| 项 | 内容 |
| --- | --- |
| vben 提交 | `533e24646` `fix(@vben/layouts): 默认子路由 path 为空时二级菜单不渲染` (#8432) |
| vben 问题 | `path: ''` 时父子菜单同 path，前序遍历先命中无 `parents` 的父节点 → 二级面板空白 |
| 我方症状 | **不是空白，是"点不动"**：命中父目录后 `return`，子项点击无任何反应也无报错 |
| 证据 | `src/utils/router/menu.ts:50-58` `resolveRoutePath` 空子路径返回父路径 → 父子同 path；`src/components/core/layouts/hooks/layout-menu.ts:16-25` `findMenuByPath` 前序遍历、命中即返回（父在前）；`src/components/core/layouts/hooks/use-layout-navigation.ts:196-201`<br>`const menu = findMenuByPath(...)`<br>`if (!menu) return;`<br>`if (menu.children?.length && !activateChild) return;` |
| 触发条件（已收窄） | 需**后端下发"目录与其首页同 path"**。`src/router/core/access-route-generator.ts:55` 的注释承认这种数据存在，`:79-86` 还会自动补指向自身的 redirect。当前仓库 `src` 全仓无 `path: ''`、且 `/dashboard` 已由后端 v0089 修成 `overview`，所以**现状不复现**；但 backend/mixed 模式接第三方后端时可达 |
| 改法 | `layout-menu.ts` 新增 `findDeepestMenuByPath()`（命中节点若有同 path 子项则继续下探）；`use-layout-navigation.ts:196,222` 换用它。若判定"同 path"本身是脏数据，另一条路是生成期收敛（已部分做：同 path 子路由会改写为 index 子路由） |
| 成本 | 0.5d（含单测） |
| **状态（2026-11-27 已修）** | 最终没有新增 `findDeepestMenuByPath`，而是把 `findMenuByPath` 本身改成**先查子级再查自身**（注释写明"返回最具体的那个节点"），语义更直接、所有调用点一次性受益；`findTopMenuByPath` 保持"返回一级菜单"（`handleTopMenuSelect` 需要它的 `children` 决定第二列）。新增 `tests/components/layout-menu.spec.ts`（14 用例）覆盖父子同地址、深层路径、未命中、排序过滤、上下文解析。**e2e 反证**：`e2e/layout-menu-context.spec.ts` 在回退这两份文件后 2 条全红、恢复后 2 条全绿。 |

### P0-4 菜单外页面 → 双列布局第二列消失 / 显示错误分组

| 项 | 内容 |
| --- | --- | --- | --- |
| vben 提交 | `ddc2bdd14` `fix(@vben/layouts): keep the side menu on pages outside the menu tree` (#8486) |
| 我方症状（分布局不同） | `header-mixed`（`MixTopLeftDual`）：第二列**整体不渲染**；`left-dual`（`LeftDual`）：渲染**第一个一级菜单**的子级（错误分组） |
| 证据 | `/account/profile` 真实存在但不进菜单树（`src/router/routes/static.ts:22-31` `isHide: true`；`src/utils/router/menu.ts:14` 转换前 `.filter(route => !route.meta?.isHide)`）<br>→ `use-layout-navigation.ts:352-359` watch 里**无条件回落**：`activeTopMenuPath.value = topMenu?.path ?? resolvedMenus.value[0]?.path ?? ''`<br>→ `:74-77` `currentTopMenu` 用 `activeTopMenuPath |  | resolvedMenus[0]?.path`兜底 → 命中第一个一级菜单<br>→`:122-124`header-mixed 的`sidebarMenus = currentRailMenu?.children ?? []`；`:83-85` `currentRailMenu`由`activeRailMenuPath`（`:369`置`railMenu?.path ?? ''`）查找，空串找不到 → `[]`<br>→ `:129-135` `shouldRenderSidebar = hasSidebar && (mobile \|\| (!isMixedNav && !hasRail) \|\| sidebarMenus.length > 0)`。header-mixed 下 `isMixedNav=false`、`hasRail=true`（`use-layout-mode.ts:47-49`），只剩 `sidebarMenus.length > 0` → **false** |
| 附带 | ~~我们**完全没有** `hideInMenu` 语义~~ → **2026-12-08 已补**：`RouteMeta.hideInMenu` 已实现于 `src/utils/router/menu.ts` 的 `routesToMenus`。语义：路由照常注册、可访问，只从菜单隐藏自身；有子路由时子项按原顺序提升到父级位置（可递归，子项 path 先用 `resolveRoutePath` 解析成完整绝对路径），无子路由则整条从菜单丢弃。`isHide` 仍是整棵子树从菜单移除，两者同时设置时 `isHide` 优先。单测 `tests/utils/router-menu.spec.ts`（8 用例） |
| 改法 | `:358` 改 `if (topMenu) activeTopMenuPath.value = topMenu.path;`（否则保留上一次，`:352` 已有 `lastActiveMenuByTop` 可复用）；`:369` 同样 `if (!railMenu) return;`；`restoreActiveMenuContext():176-190` 去掉 `?? resolvedMenus[0]?.path` 兜底 |
| 成本 | 0.5d（含 e2e：在 `/account/profile` 下断言侧栏仍在） |
| **状态（2026-11-27 已修）** | 把这段判断从 hook 里抽成纯函数 `resolveActiveMenuContext(menus, activePath, currentTopPath, currentRailPath, useRail)` 放进 `layout-menu.ts`（可单测），规则：命中就更新、未命中**保留上一次**、只有上次的分组已不存在（权限变化导致菜单重建）才回落到第一个。hook 的 watch 与 `restoreActiveMenuContext` 统一走它。**e2e**：`布局菜单上下文 e2e` 的「双列布局下打开菜单外页面，第二列仍保留上一分组」修复前失败、修复后通过。 |

### P0-5 库侧字号按绝对值跟随 → 换库后业务页整体大一号

| 项 | 内容 |
| --- | --- |
| 来源 | 用户反馈（不是 vben 对比项）：P0-2 修好后库侧字号变成直接套框架值，用户指出"文字太大了，原本默认的就挺好"。 |
| 症状（用户反馈） | 平台外壳默认根字号 16px，而 element / naive / antd / tdesign 的默认正文都是 14px。P0-2 修好后库侧改成直接采用 `tokens.fontSize`，于是框架 16px 时库组件被拉到 16/17/18px，"比库原本的默认大一圈"；把框架调到 22px 时 element 正文直接变 22px。 |
| 期望 | 框架 16（默认）时各库保持自己的 14；框架 +1 → 库 +1；框架 -1 → 库 -1。 |
| 改法 | `src/theme/tokens.ts` 新增 `fontSizeForLibrary(libraryBase, frameworkFontSize)`：`库默认值 + 框架字号 - ThemeDefaults.fontSize`，并带 10px 下限。各库整套刻度**平移**而不是等比缩放：naive 的 6 档、element 的 `--el-font-size-{extra-small,small,base,medium,large,extra-large}`（12/13/14/16/18/20）、tdesign 的 7 档 body/title/headline、antd 的 `token.fontSize`（基准 14）。 |
| 实测（playwright 探针，改项目 `src/preferences.json` 的 `theme.fontSize` 后重载） | element：框架 16 → `--el-font-size-base` 14px；17 → 15px；15 → 13px；22 → 20px。naive：框架 16 → `fontSizeMedium` 14px；17 → 15px；15 → 13px；22 → 20px（登录页 `NInput size="large"` 16 → 17px）。外壳仍按 rem 缩放（html 16→22px）。 |
| 已知边界 | ① element 的 `ElInput size="large"/"small"` 在库 CSS 里写死 `font-size:14px/12px`（`.el-input--large{font-size:14px}`），不读 `--el-font-size-*`，所以大号输入框在框架 16/17 时都停在 14px；要跟随需在 `templates/element/files/src/App.vue` 之外再加一层覆盖，本次未做。② 外壳里用 Tailwind 任意值写死的字（如登录品牌面板 `text-[36px]`、`text-[14px]`）不随偏好变化，这是外壳设计稿的固定排版。③ `ElTag size="small"` 同理停在 12px。 |

### P1-1 路由 loading 缺最短展示 + 不跳过已加载页

| 项 | 内容 |
| --- | --- |
| vben 提交 | `384ab7000` `fix: 延迟显示路由 loading` (#8325)：`SHOW_DELAY=200` + `MIN_SHOW_TIME=500` + `navSeq` 防陈旧定时器 + `to.meta.loaded`/iframe 跳过 |
| 我方命中 | **部分**：有延迟，缺最短展示与已加载跳过 |
| 证据 | `src/components/core/layouts/components/layout-content-view.vue:39-61` 仅 `setTimeout(..., 120)`，`!pending` 立即 `showLoading=false`（无最短展示）；`src/router/core/navigation-state.ts:8-17` 只有布尔、无序列号；`src/router/guards/before-each.ts:27-29` 虽算出 `to.meta.loaded = hasLoadedPath(to.path)`，紧接着仍**无条件** `startNavigationLoading()` |
| 症状 | 慢页面遮罩可能只闪 100~300ms（闪烁感）；缓存命中的页面也会走一遍 120ms 延迟遮罩 |
| 改法 | `navigation-state.ts` 内实现 `navSeq`/`startTime`/200-500ms 窗口；`before-each.ts:29` 改 `if (!to.meta.loaded && preferences.transition.loading)` |
| 成本 | 0.5d |
| **状态（2026-11-27 已修）** | `navigation-state.ts` 增加 `navigationLoadingStartedAt`（只记时间戳，定时器归布局层管，避免状态模块持有 timer）；`layout-content-view.vue` 改为 `LOADING_DELAY = 120` + `LOADING_MIN_VISIBLE = 320`：延迟从"导航开始时刻"算起（慢请求不会二次等待），遮罩一旦出现至少停留 320ms，`onBeforeUnmount` 统一清理两个 timer。`before-each.ts` 改为 `if (!to.meta.loaded && preferences.transition.loading)`，缓存命中的页面不再闪遮罩。 |

### P1-2 redirect 链成环 → 导航抛 `RangeError` 白屏

| 项 | 内容 |
| --- | --- |
| 探针复现 | 用 vue-router 5.1.0 + memory history 实跑：`A(redirect:/b)` + `B(redirect:/a)` → `router.push('/a')` 抛 **`RangeError: Maximum call stack size exceeded`**（无 warning）。而 `resolve('/a')` 不抛——所以只有在真实导航时炸，表现为页面白屏 |
| 我方缺口 | `src/router/core/access-route-generator.ts:67-89` `normalizeRouteRedirects` 只做**一跳**绝对化，`normalizeBackendRedirect`（`:209-223`）只校验格式/协议/`//`/unsafe，**都不检查是否成环** |
| 触发条件（已收窄） | 需"两个以上目录互相 redirect"（backend/mixed 模式脏数据）。**单条目录 redirect 指向自身是安全的**：我构造了 `Dashboard(path:/dashboard, redirect:/dashboard, children:[{path:''}, {path:'overview'}])`，`push('/dashboard')` 正常落在 `/dashboard`（index 子路由提供了渲染目标）——这正是后端 v0052 脏数据被前端容错后的形态，已实测无害 |
| 改法 | 生成期做环检测：给 `redirect` 解析结果建图，若存在环则丢弃该 redirect（保留首个可用子路由）并记一条 error；配单测 |
| 成本 | 0.5d |
| **状态（2026-11-27 已修）** | 实际改法比"丢弃 redirect"更严格：`access-route-generator.ts` 新增 `assertRedirectChainsAreAcyclic()`，在 `generateAccessibleRoutes()` 的三条返回路径上统一执行，发现环直接 `throw new Error('Redirect cycle detected: A -> B -> A')`，由守卫捕获后落到 `/exception/500`（可重试），而不是白屏 `RangeError`。**自引用不算环**（`redirect === routePath` 交给 index 子路由渲染），与后端 v0052 容错形态一致。单测覆盖"两目录互指抛错"与"目录 redirect 指向自身正常"两条。 |

### P1-3 页签关闭不释放 KeepAlive 缓存 / 刷新计数只增不减

| 项 | 内容 |
| --- | --- |
| vben 提交 | `f38b4bd8c` `match tabbar actions by tab key` (#8487)（**页签动作部分我们不命中**——已全按 key 匹配；**缓存驱逐部分命中**） |
| 证据 | `src/components/core/layouts/components/layout-content-view.vue:97,111` `<KeepAlive v-if="keepAlive" :max="20">`，**无 `:include`** → 关页签不释放缓存，只靠 LRU 20 兜底；`src/components/core/layouts/qin-layout/index.vue:115` `contentRefreshKeys = ref<Record<string, number>>({})`、`:222-223` 只自增、**从不删除** → 长会话下 Map 无限增长 |
| 影响 | 关闭的页面仍占内存（最多 20 个）；`contentRefreshKeys` 无上界 |
| 改法 | ① `closeTab` 时 `delete contentRefreshKeys[key]`（该 ref 现在在 `qin-layout/index.vue` 局部，需上提为 `hooks/use-layout-content-refresh.ts` 供两处共用）；② 若要真正按页签驱逐，`:max` 换 `:include="cachedTabKeys"`（需组件名与路由名一致的约定） |
| 成本 | ① 0.5d；② 1d |
| **状态（2026-11-27 已修，未采用 ②）** | 没有用 `:include`：读 Vue 3.5.35 源码确认 `watch(() => [props.include, props.exclude])` 只按**组件名** prune，而同名组件可对应多个地址，按名字驱逐会误伤。最终新增 `hooks/use-content-cache.ts`，把缓存键从 `路径:刷新版本` 扩展为 **`路径:关闭代次:刷新版本`**：`collectRetiredPaths(上一轮, 这一轮)` 找出"上一轮还在、这一轮没了"的地址并递增代次（仍在打开的页签不动代次，否则当前页会瞬间重挂载；首次渲染不产生代次）。`qin-layout/index.vue` 的 `contentRefreshKeys` 整体删除，改为 `useContentCache({ openPaths: computed(() => tabs.map(t => t.key)) })`；残留旧条目由 `KeepAlive :max` 兜底回收，不重写渲染方式（不影响过渡动画、iframe 常驻、滚动恢复）。测试：`tests/components/use-content-cache.spec.ts` 10 用例 + `e2e/content-cache.spec.ts`（用户管理页筛选框填「残留标记」→ 关闭页签 → 重新进入 → 输入框为空）。 |

### P1-4 hash 锚点在内部滚动容器里不生效

| 项 | 内容 |
| --- | --- |
| vben 提交 | `b9c6d56f7` + `6d5ccc7ac` |
| 证据 | `src/router/core/scroll-behavior.ts:17-24` 返回 `{ behavior: 'smooth', el: target }`；但 vue-router 5 的 `scrollToPosition` 对 `el` 的处理是 `getElementPosition(el, position)` 后**一律 `window.scrollTo(...)`**（`node_modules/vue-router/dist/devtools-*.js:321-370`，已读源码确认），不会对元素本身 `scrollIntoView`。而我们的页面滚动容器是内部 div（`qin-layout/index.vue:232` `h-dvh overflow-auto`、`:344/:519` `overflow-auto`）→ 锚点滚不动；`hooks/use-layout-scroll.ts:90-98` 每次导航还把 `scrollTop` 复位 |
| 触发面 | 仅带 `#hash` 的链接（当前页面基本没用） |
| 改法 | `scroll-behavior` 不返回 `el`，改在 `use-layout-scroll` 的导航 watch 里 `if (hash) target.scrollIntoView()` 否则 `scrollTop = saved ?? 0`。成本 0.5d |

### P2 工程质量五条（来自 cmp-tooling）

| 项 | vben 提交 | 我方现状 | 改法 | 成本 |
| --- | --- | --- | --- | --- |
| 注入依赖 + lockfile 副本无断言 | `53b47f8ce`（knip，思想） | 有两次事故记录（`scripts/prepare-package.mjs` docblock、`scripts/create/index.mjs:916-918`）；`scripts/create/pnpm-lock.yaml` 被 `.gitignore:38` 忽略，只在 `prepublishOnly` 才发现过期；`templates/**` 47 处库 import（naive-ui 10、ant-design-vue 9、antdv-next 9、element-plus 9、tdesign-vue-next 10）与 manifest 注入无交叉校验 | 新增 `scripts/check-deps.mjs`（468 行、零新依赖，现 7 类断言）：①两份 lockfile 逐字节相同；②templates bare import ⊆ manifest `packageJsonPatch.dependencies`；③manifest 的 `^range` 在根 lockfile 有满足版本。挂进 `check` | 0.5d |
| `templates/minimal` 完全不进 CI | — | `scripts/check-products.mjs:32` 显式跳过 `'minimal'`，而它是所有产物的 `extends` 基线（39 项 remove + 8 条 replacement + `scripts/upgrade.mjs`） | 给 minimal 加产物生成 + 最小门禁（typecheck + build） | 0.5d |
| oxc 版本配对 | `0b863783e` | `oxfmt ^0.53.0`/`oxlint ^1.68.0` 各自浮动；`--type-aware` 实测直接崩（`Cannot find module oxlint-tsgolint@7.0.2001`）；`oxlint.config.ts` 14 条 type-aware 规则写死 off | ①0.5h 锁配对 + 清 `node_modules` 残留双版本；②1–2d 装 `oxlint-tsgolint` 分 3–5 批开 14 条 | 0.5h / 1–2d |
| 运行时配置 hash 化 + CI 三改 | `1d6842fa6` | `vite/plugins/extra-app-config.ts` 100% 是改前形态（`:7 _app.config.js`、`:40` 用 `?v=` query） | `_app-config-{version}-{hash}.js`（1-2h）+ `ci-ok` 聚合 job / 抽 setup action / 加 `.node-version`（1h） | 2.5h |
| 运行时配置 hash 化（状态） | 同上 | 已改为 `_app.config-<version>-<hash>.js`：`GLOBAL_CONFIG_FILE_NAME = '_app.config'`、新增 `createRuntimeConfigFileName()`、`generateBundle` 用 `assetFileName`（原先 emit 的是无 hash 固定名，与入口页引用不一致） | ✔ `pnpm build` 产物 `dist/_app.config-1.0.0-3ad67357.js`，`dist/index.html` 引用同名；`README.md:254` 与 `src/composables/use-app-config.ts` 注释同步改名 |
| `scripts/*.mjs` 无类型检查 | `26706d65c`（思想） | `tsc --allowJs --checkJs` 实测 4 条真错：`scripts/create/index.mjs(431,52) TS2339: Property 'env' does not exist on type '{ allowFailure?: boolean; }'` + `(592,59)(593,62)(597,7) TS2353`，根因 `gitRun(args, cwd, { allowFailure = false, env } = {})` 的 `env` 没进类型 | 新增 `tsconfig.scripts.json`（`allowJs+checkJs`、`target es2023`、`types ["node"]`、`include ["scripts/**/*.mjs"]`），先修这 4 处 | 0.5d |

**第 3 批落地记录（2026-11-27）**

| 项 | 落地产物 | 实测 |
| --- | --- | --- |
| 依赖/lockfile 断言 | 新增 `scripts/check-deps.mjs`（6 类断言，零新依赖），挂进 `pnpm check` 的 `deps:check` | ✔ 正向通过；反向注入 `some-undeclared-lib` 与给包内 lockfile 追加一行都能被拦下（都已验证并回滚） |
| minimal 进 CI | 新增 `scripts/check-minimal.mjs`：生成最小产物后做 5 类静态断言（该删的真删、该改的真改、无悬空引用、无仓库专属文件、后端文档进了产物） | ✔ 首次跑就抓到两个真 bug（见下方"顺带修掉"） |
| 顺带修掉的真 bug | ① `ALWAYS_EXCLUDE` 漏 `scripts/check-products.mjs`，产物里留着一个引用不存在脚本的 `products:check` 命令；② 新增 `e2e/layout-menu-context.spec.ts` 没进 minimal 的 `remove`，产物带着一条依赖后端菜单树的用例 | ✔ 修法是 `ALWAYS_EXCLUDE` 补两项 + manifest 加 `removeScripts`（新增的"删指定 script"指令，与 `scripts` 合并分开，避免子层脚本被父层抹掉） |
| oxc 版本锁定 | `oxlint` / `oxfmt` 从 `^` 改为精确版本（`1.68.0` / `0.53.0`），`check-deps.mjs` 断言"必须是精确版本" | ✔ 报出 `oxc 各版本间规则集不兼容，浮动会让 lint/fmt 对不上`；`pnpm-lock.yaml` 同步后 `--frozen-lockfile` 可用 |
| CI 三改 | ① 抽 `.github/actions/setup-node/action.yml`（`node-version-file: .node-version` + `cache: pnpm`），两个 workflow 复用；② 新增 `.node-version`（22.21.1）；③ products 矩阵新增 `minimal` job 与 `products-ok` 聚合 job（`if: always()` + `contains(join(needs.*.result, ','), 'failure')`） | ✔ 三个 YAML 均通过解析校验；分支保护从此只需勾 `products-ok` 一个必需检查 |

**第 3 批验收**：`pnpm check` EXIT=0（`Found 0 warnings and 0 errors`、18 文件 127 用例、`deps:check` 通过）、`pnpm build` ✅、`bundle:check` **553.4 / 576 KiB**、`minimal:check` ✅、`check-products.mjs --ui shadcn` ✅（六库全量在 CI 跑）。

**第 4 批落地记录（2026-11-27，type-aware 与 scripts 类型检查）**

| 项 | 落地方式 | 实测 |
| --- | --- | --- |
| `oxlint-tsgolint` 装机 | `pnpm add -D oxlint-tsgolint@7.0.2001`（与 `oxlint 1.68.0` 成对锁定，版本纪律由 `check-deps.mjs` 第 6 类断言守着） | `oxlint --type-aware src tests e2e scripts` 1.0–1.2s / 375 文件 / 256 rules，成本可接受 |
| type-aware 规则选择 | 14 条全开会报 106 条，**只转正 9 条能真抓 bug 且不引风格争论的**：`await-thenable`、`no-misused-spread`、`no-redundant-type-constituents`、`unbound-method`、`no-base-to-string`、`restrict-template-expressions`、`require-array-sort-compare`、`no-unnecessary-type-conversion`、`consistent-return` | ✔ 全仓 0 warning / 0 error；`no-unsafe-type-assertion`（47 处，多为合理的 `as X`）等噪声大的保持 `off`，理由写在 `oxlint.config.ts` 注释里 |
| 跨文件类型解析 | — | ✔ 已用探针验证：`src/__probe-caller2.ts` 引用另一文件的 `later()`，只 lint 调用方即报 `no-floating-promises` |
| 真 bug 修复（9 条规则抓出来的） | ① `cross-tab-sync.ts` 用 `Reflect.apply(postMessage, channel, ...)` 绕 this，改直接调用；② `api/core/auth.ts` 解构 `AuthAPI` 的两个方法会丢 this，改箭头函数包一层；③ 错误信息 `String(obj)` 会输出 `[object Object]`，新增 `describeValue()` 统一序列化；④ `request/axios/types.ts` 的 `unknown \| Promise<unknown>` 冗余；⑤ `uploader.ts` 展开 `AxiosHeaders`（Iterable）而非普通对象 | ✔ 都是真实行为问题，不是风格问题 |
| `scripts/*.mjs` 类型检查 | 新增 `tsconfig.scripts.json`（`allowJs+checkJs`、`target ES2023`、`types ["node"]`、`noImplicitAny: false`）+ `pnpm run types:check`，挂进 `pnpm check` | ✔ 从 85 条（含隐式 any 噪声）收敛到 **0**；修的是 `gitRun` 的 options 缺 `env` 类型、`new Promise` 的 resolve 参数、`installCommand` 的元组类型 |

**第 4 批验收**：`pnpm check` EXIT=0（`Found 0 warnings and 0 errors`、18 文件 127 用例、`types:check` 与 `deps:check` 均通过）、`pnpm build` ✅、`bundle:check` **553.4 / 576 KiB**、全量 e2e **44 passed / 1 failed / 22 skipped**（失败项 `subject-permissions.spec.ts:124` 单跑通过，判定为历史并发 flake）。

**第 4 批收尾记录（2026-11-27，剩余两项）**

| 项 | 落地方式 | 实测 |
| --- | --- | --- |
| 运行时配置文件名 hash 化（vben `1d6842fa6`） | `vite/plugins/extra-app-config.ts`：`GLOBAL_CONFIG_FILE_NAME` 去 `.js`；新增 `createRuntimeConfigFileName(version, source)` 产出 `_app.config-<version>-<hash>.js`；`generateBundle` 的 `emitFile` 改用 `assetFileName`（此前 emit 固定名、入口页却引用带 query 的版本，两者并不一致）。理由：部分 CDN 的缓存键忽略 query-string，`?v=` 无法失效旧配置 | ✔ 产物 `dist/_app.config-1.0.0-3ad67357.js`，`dist/index.html` 引用同名文件；`README.md` 与 `src/composables/use-app-config.ts` 注释同步 |
| P1-3 缓存驱逐 | 新增 `src/components/core/layouts/hooks/use-content-cache.ts`（`buildContentCacheKey` / `collectRetiredPaths` / `useContentCache`），缓存键改为 `路径:关闭代次:刷新版本`；`qin-layout/index.vue` 删掉只增不减的 `contentRefreshKeys` | ✔ 单测 10 条（`tests/components/use-content-cache.spec.ts`）；e2e 1 条（`e2e/content-cache.spec.ts`：筛选框残留标记 → 关页签 → 重进 → 输入框为空）；残留条目靠 `KeepAlive :max` 回收，不改渲染方式 |
| 门禁再次拦下的真问题 | 新写的 `e2e/content-cache.spec.ts` 依赖后端菜单数据，但没进 `templates/minimal/manifest.json` 的 `remove` → 产物会带一条必然失败的用例 | ✔ `pnpm run minimal:check` 直接报「产物 e2e 应只剩 app.smoke.spec.ts，实际：app.smoke.spec.ts, content-cache.spec.ts」；补进 `remove` 后通过。这是第 3 批新建门禁第二次拦下同类遗漏 |

**第 4 批验收（含收尾两项）**：`pnpm check` EXIT=0（19 文件 **137** 用例）、`pnpm build` ✅、`bundle:check` **553.6 / 576 KiB**、全量 e2e **46 passed / 22 skipped / 0 failed**（59.6s）、`minimal:check` ✅。

**第 4 批已全部完成**。P3 低优先项经用户确认后逐条处理：四条已修（2026-11-28），级联层不做完整方案但修掉了唯一真冲突，`dvh` 回退经查证不需要。ICP 备案、顶栏按钮位置、小部件拖拽排序已于 **2026-12-08 按用户要求补做完毕**（见下一小节）；`hideInMenu` 语义同日实现（`meta.hideInMenu` 只隐藏当前路由自身、路由仍可访问，有子路由时子项提升到父级位置；`isHide` 仍是整棵子树移除且优先），详见 P0-4 的「附带」行。

### P3 追加（2026-12-08 用户反馈批次：ICP 备案 + 顶栏小部件）

| 项 | vben 提交 / 语义 | 改前我方现状 | 结果 |
| --- | --- | --- | --- |
| **ICP 备案** | 版权偏好 `copyright = { companyName, companySiteLink, date, enable, icp, icpLink, settingShow }`（`packages/@core/preferences/src/types.ts`），footer 版权组件把公司名与备案号渲染成链接 | `CopyrightDefaults` 只有 `companyName/date/enable/settingShow`；`use-basic-layout.ts` 把版权拼成一段纯文本传给页脚，没有链接、没有备案字段 | ✔ **已实现**：`CopyrightDefaults` 增 `companySiteLink/icp/icpLink`；页脚逻辑收敛成纯函数 `src/components/core/layouts/qin-footer/types.ts` 的 `buildFooterCopyright` / `resolveIcpHref`（留空回退 `https://beian.miit.gov.cn/`）/ `resolveSafeHref`（渲染期只放行 http(s)，挡住 `javascript:`），页脚渲染「公司名 · 备案号」两个 `target="_blank"` 链接；偏好设置「布局 → 版权」新增 5 个输入并加长度/URL 校验。单测 `tests/utils/footer-copyright.spec.ts` 8 条 + `tests/utils/preferences.spec.ts` 校验用例；e2e `e2e/footer-copyright.spec.ts` 走真实设置面板改值后断言页脚文本与两个链接 |
| **顶栏按钮位置** | `WidgetPreferences` 每个部件 = 布尔开关 + `xxxButtonPosition: 'header' \| 'user-dropdown' \| 'none'` | 只有 9 个布尔开关；`layout-header-actions.vue` 的渲染顺序写死，无法把按钮挪进用户下拉菜单 | ✔ **已实现**：偏好新增 `widget.order`（默认 8 个 key：搜索/刷新/全屏/语言/时区/通知/偏好设置/主题）与 `widget.userMenu`（可转移 5 个：搜索/刷新/全屏/主题/偏好设置；通知需弹层、语言与时区需二级菜单，本轮不支持）；`widget-layout.ts` 做归一化（过滤未知 key、去重、按默认顺序补齐）；`widget-order-list.vue` 提供拖拽手柄与上移/下移按钮 +「顶栏 / 用户菜单」切换；后台仍以布尔开关控制启用 |
| **小部件拖拽排序** | 偏好面板 `draggable-list`（`blocks/draggable-list.vue`）拖动调整顶部小部件顺序，偏好比较对数组顺序敏感（PR #8179） | 无排序概念 | ✔ **同上**：`widget.order` 即渲染顺序，设置面板可拖拽或上移/下移；顺序变化立即反映到顶栏 |

**验收（2026-12-08）**：`pnpm check` EXIT=0（24 文件 **193** 用例，oxlint 0 warning / 0 error）、全量 e2e **58 passed / 22 skipped / 0 failed**、`minimal:check` ✅、`pnpm products:check` 六产物门禁 ✅。

**踩坑**：加入数组型偏好字段后应用启动即崩 `DataCloneError: Failed to execute 'structuredClone' on 'Window': [object Object] could not be cloned.`——`normalizePreferenceSnapshot` 用 `structuredClone(value)` 复制偏好值，而 `initializePreferences` 传入的是 Vue 响应式 Proxy（数组字段无法克隆，此前只有标量字段所以没暴露）。改为 `clonePreferenceValue = JSON.parse(JSON.stringify(value))`，并补「响应式快照数组字段」回归用例。

### P3 低优先（2026-11-28 已处理完四条）

| 项 | vben 提交 | 现状 | 判断 |
| --- | --- | --- | --- |
| 面包屑不支持 `activePath` 层级 | `af3d5f0e6` (#8346) | `layout-breadcrumb.vue:53` 只用 `route.matched`（`use-layout-navigation.ts:72` 虽读 `meta.activePath` 但只用于菜单高亮） | ✔ **已修**：新增 `hooks/use-breadcrumb-routes.ts` 的 `resolveBreadcrumbMatches`，`RouteMeta.breadcrumbUseActivePath` 开关 + `activePath` 时用目标路由层级做前缀再接当前层级（按 `name ?? 对象` 去重，父子同 path 的 index 子路由都保留）；`normalizeBackendMeta` 的 `booleanFields` 同步加该字段。单测 6 条（`tests/components/use-breadcrumb-routes.spec.ts`）。默认关闭，不影响现有页面 |
| 布局 `dvh` 无回退 | `522a83b2f` | `qin-layout/index.vue` 240/273/300/423、`layouts/auth/index.vue` 多处用 `dvh`，`src/style.css` 无 `@supports` | **不做**，理由已核实：Vite 8 默认构建目标 `baseline-widely-available` = `chrome111/edge111/firefox114/safari16.4/ios16.4`（`node_modules/vite/dist/node/chunks/logger.js:175-181`）；`dvh` 自 iOS 15.4 / Safari 15.4 起支持，**已落在最低目标内**，`@supports` 回退收益为零 |
| 最大化无 Escape 还原 | `3b479fbe8`（机制不同） | `qin-layout/index.vue` 内容列最大化后唯一还原是同一按钮 | ✔ **已修**：新增 `hooks/use-maximize-escape.ts`（判定逻辑抽成纯函数 `shouldConsumeMaximizeEscape` / `isEscapeOwnedByOverlay`，便于 node 环境单测），`qin-layout` 里 `enabled: computed(() => contentMaximized.value)`。弹窗/抽屉自己处理 Esc 的白名单（reka `[data-slot="dialog-content"][data-state="open"]`、naive `.n-modal`/`.n-drawer`、antd `.ant-modal-root`、element `.el-overlay.is-message-box`、tdesign `.t-dialog__ctx`）直接放行。单测 6 条 + e2e 1 条（`e2e/layout-maximize-escape.spec.ts`）。**踩坑**：第一版按"焦点是否在最大化区域内"过滤，e2e 实测 `Expected: 0 / Received: 1`（导航后焦点落在 `body`）→ 去掉区域判断 |
| 级联层缺失 | `099d612a2` (#8519) | `src/style.css:1-5` 无 `@layer` 顺序声明；产物整包无层引入库 CSS | **不做完整方案**（每产物只装一套库，前提不成立）。实测 70 处"库组件 + class"（element 22、naive 48、antd/antdv-next/tdesign 0）只有 **1 处真冲突**：`templates/element/files/src/views/dashboard/index.vue` 快捷入口的 `justify-start/py-3/h-auto` 被 `.el-button{justify-content:center;padding:8px 15px;height:32px}` 压掉（`<ElButton class="w-full">` **不是**冲突例，`.el-button` 不含 `width`）。✔ 已改用 `.quick-action` 语义类 + `<style scoped>`（scoped 属性选择器优先级高于 `.el-button`，不用 `!important`），并加注释说明"不要给 ElButton 叠布局工具类" |
| `clearLegacyApplicationStorage` 可能误删 | — | `src/utils/storage/storage.ts` 会删**无前缀**的 `/^\d+(?:\.\d+)*-(?:settingStore\|tabbarStore)$/u` 键，且 `legacyKeys` 里有通用名 `'setting'` | ✔ **已修**：删掉泛名 `'setting'`（只留 `qin-` 前缀的两个自研键），sessionStorage 改为先删 `\`${storagePrefix}lock-screen\``、再当 `storagePrefix !== 'qin-admin:'` 时清旧硬编码键。docblock 写明"通用名不能碰，同域其它系统也可能用同名键；残留旧键不会被读取" |

---

## 2. 已等价实现 / 误报

### 2.1 误报（初判命中，实测不成立）

| 项 | 初判依据 | 反证 |
| --- | --- | --- |
| **页签拖拽排序 1 位偏移** | `src/store/modules/tabbar.ts:116-134` `moveTab` 先 `splice(sourceIndex,1)` 再用删除前算出的 `targetIndex` 插入，看起来"向右拖会偏 1" | 仿真 SortableJS 语义（`onEnd` 用 `event.newIndex` 在**旧数组**里取 `targetKey`，随后 `moveTab` 删源再按旧 targetIndex 插入）：5 元素全排列 20 组拖动，**结果与 DOM 顺序 100% 一致**（`/tmp/mvtest2.mjs` "全部一致"）。偏移直觉不成立，因为它恰好抵消了 `newIndex` 的语义（`newIndex` 是目标元素移动后的新下标，而非原下标）。**无需改** |
| **500 页"重试"复用 in-flight 任务假死** | `src/views/exception/500/index.vue:34-39` 的 `resetAccessCheck()`（`src/store/modules/access.ts:67-72`）不动 `sessionVersion`，而 `access-initializer.ts:36-38` 会复用同版本的 in-flight promise | `access-initializer.ts:81-85` 是 `promise.finally(() => { if (initializationTask?.promise === trackedPromise) initializationTask = undefined; })` —— **`finally` 回调先于外层 await 的 catch 执行**。仿真复验（`/tmp/vr6.cjs`）：进入 fetch reject 的 catch 时 `initializationTask === undefined`，即用户看到 500 页的时刻任务已清空，重试**真的会重新发起**。**无需改**（该 `resetAccessCheck` 不清版本也仍然是安全的，因为任务已被 finally 清掉） |

### 2.2 已等价实现（18 条）

| vben 提交 | vben 问题 | 我方为何不命中 |
| --- | --- | --- |
| `53eb0e51a` (#8475) | 刷新 token 排队 + 失败回调拿到空 token 导致二次刷新 | 无队列：`src/utils/request/axios/preset-interceptors.ts:170-184` 用 `refreshPromise` single-flight，失败时**所有**等待者共享同一 rejection |
| `81d550105` (#8491) | 重放请求未置 `__isRetryRequest` | `preset-interceptors.ts:168-180` 重放前先置标记 |
| `c4b36d9d0` (#8462) + `eb47a1e69` (#8476) | StateHandler 单句柄被覆盖 → waiter 永挂 | 无该原语；`access-initializer.ts:11-91` 是**按 `sessionVersion` 分代的共享 promise**，版本一变旧 waiter 拿 `false`，永不悬挂 |
| `9c1c38806` (#8370) | `filterTree` 把过滤结果写回源树 | `access-route-generator.ts:26-49` `filterAccessibleRoutes` 用 `flatMap` 返回新对象，从不写回模块级 `asyncRoutes` |
| `f00a88129` + `e416de329` | 链式 redirect 拼接错、`:id` 被当字面量 | redirect 是**一跳绝对地址**（`:67-89`），且有 `&& !firstChildPath.startsWith(':')` 防护（`:83`） |
| `6f0c2cb11` (#8488) | 页签 key 重复 `decodeURIComponent` | key 直接取 `route.fullPath`，tabbar 相关 `decodeURIComponent` = 0 |
| `8776a4432` (#8500) | 新窗口二次注入 `/#` | 只 `globalThis.open` 绝对外链，站内全走 `router.push` |
| `0f0653da7` / `71dc5ac59` | 下载文件名从 URL 末段派生、base64 无扩展名 | 只解析 `Content-Disposition`（优先 `filename*=UTF-8''` + `decodeURIComponent`），有 try/catch 兜底（`src/api/core/audit-log.ts:47-59,112-130`） |
| `cd86de54e` + `769c970e0` + `2d7087602` | 偏好初始化覆盖用户缓存、reset 顺序错 | `setting.ts:144-171` `normalizePreferenceSnapshot` 现值优先；`resetPreferences()`（`:120-122`）纯状态替换，DOM 由 `flush:'sync'` watch 同 tick 刷新 |
| `7ecacd652` (#8329) | 初始化前读错 key 的缓存 | 读取处与持久化处同用 `generateStorageKey`（`src/utils/storage/storage-config.ts:81-86`，`prefix=q-v` + `version=1.0.0` 构建期注入），`findExistingKey` 只接受三类键 |
| `0b9ecbb6c` (#8244) | 菜单 badge 被父级 `font-size: inherit !important` 污染 | 标题与 badge 是两个独立 span，badge 自带 `max-w-16 truncate`，无全局 `!important` |
| `4634655c6` (#8434) | 双列二级面板宽度与占位宽不同源 | `qin-layout/index.vue:448-459` 与 `qin-sidebar/index.vue:118-124` 同由 `dualExtraFloating` 派生；rail 与二级是 flex 兄弟不重叠 |
| `d27a5b8a0` (#8429) | 取消固定后二级菜单消失 | `use-layout-navigation.ts:296` 起 `toggleExtraFixed` 强制 `dualExtraOpen = true`；`scheduleDualExtraClose` 首行 `if (sidebarExtraFixed) return` |
| `f1c6ff77f` (#8490) | 按渲染序下标索引原始数组 | 只有一套 `v-for="tab in tabs"`，store 序即渲染序 |
| `3b479fbe8` (#8514) | 最大化后上下文菜单入口被白名单过滤 | maximize 是 actions 区独立按钮，不属上下文菜单体系 |
| `bb35b13eb` / `9036bef71` | 页脚/内容尺寸缺 `min-h-0` | 内容 `main` 无 `min-h-0`、内层 `min-h-full`；页脚固定在滚动容器外 |
| `d3dc081b5`（design 部分） | 路由动画双页面/滚动条 | `src/style.css:625-643` 已有 `.page-route-leave-active{position:absolute}` 与 `:has(> .fade-*)` 溢出修复 |
| `522a83b2f`（移动端) | 移动端侧栏 hover/`inert` | `qin-sidebar/index.vue:124` `hidden … md:block`；`:139` 已 `:inert="floating && !visible"` |

---

## 3. 不适用（架构不同，前提不成立）

| vben 提交/方向 | 为什么不做 |
| --- | --- |
| `099d612a2` + `de78a87f3` 级联层插件 | 解决"多库 CSS 同页共存"。每个产物只装一套库，前提不成立；插件 199 行 + `generateBundle` 注入 + `stripCharset`，实测收益只有 1 个页面的 3 个类（见 P3） |
| `0a45cb41f` `StyleProvider layer` | 同上；且模板页未用 `AInputNumber` 等宽度受限组件 |
| `bd888fc77` (#8492) SSE base 前缀 | 走 `client.instance.getUri(axiosConfig)` 复用 axios baseURL，且 SSE 业务零调用 |
| `61c07936c` (#8442) 字典 store | `src/api/core/dict.ts:144-152` 业务调用点为零；等真接后端字典再做（届时必须带 batchToken 陈旧响应丢弃语义） |
| `26706d65c` (#8482) 45 个包补 typecheck | 单包无 workspace，`vue-tsc -b` 已等效（`.tmp/*.tsbuildinfo` 存在） |
| `53b47f8ce` knip 依赖门禁 | 25 个 dependencies 全有真实 import（624 文件扫描）；`templates/**` 47 处库 import 会让 knip 直接报 unlisted。真洞在"注入依赖一致性"，用 `check-deps.mjs` 针对性解决（P2） |
| `81619b609` / `bf8c3d641` / `244254167` eslint↔oxlint 桥接 | 前提是双 linter 漂移，我们只有 oxlint。**代偿项要记住**：`oxlint.config.ts:414-424` 忽略 `**/*.json`/`**/*.md`/`**/*.svg`/`**/*.yaml`/`**/*.yml`/`src/components/ui/**`，这些路径只有 oxfmt 与 `vue-tsc` 兜底 |
| `2c1e643ab` nested-ternary 规则迁移 | 未开这条；可借的是"fix 与 check 两路步骤顺序写死"的纪律（现 `fmt:check` 在 `lint` 前，`lint:fix` 只跑 oxlint） |
| `d8502be98` perfectionist 排序调整 | 无 perfectionist |
| turbo / catalog / pnpm 11 / `^stub` / `^typecheck` | 单包无 workspace |
| CI `paths` filter 分片 | vben 自己 13 个 workflow 里 `grep paths:` = 0。对我方更危险——`templates/minimal/**` 一改必须全跑，**漏跑比慢跑贵** |
| 双 OS matrix / 13 workflow 拆分 / changeset / codeql / stale / publint | 无对应物或成本倒挂 |
| pre-push 全量 typecheck hook | `products:check` 十分钟级，会被 `--no-verify` 绕开，反而削弱门禁可信度 |

---

## 4. 未实现但价值低（记录）

| 项 | 说明 |
| --- | --- |
| 滚动锁（`8c8790265` #8456、`16ebc6779`、`c2a85f4ec`） | ✔ **2026-12-08 已实现轻量版**：`.qin-layout-scroller { scrollbar-gutter: stable }`（滚动条不吃宽度，切换时不横向跳动）+ `src/composables/use-scroll-lock.ts` 的计数式锁（`useLayoutScrollLock(openRef)`，叠层不互相解锁，`scrollbar-gutter: stable` 时补偿为 0）。接入偏好设置 / 移动端抽屉 / 锁屏 / 全局搜索；单测 18 条 |
| 布局 `dvh` 回退 | 见 P3 |
| 最大化 Escape 还原 | 见 P3 |

---

## 5. 建议执行顺序

| 批次 | 内容 | 合计 | 状态 |
| --- | --- | --- | --- |
| **第 1 批（用户可见，1d）** | P0-1 五库主题响应 + P0-2 `--font-size-base` | 0.5d 改 + 0.5d 六产物回归 | ✅ **2026-11-26 完成**：`pnpm check` 0 warning/0 error（17 文件 111 用例）、`bundle:check` 553.0/576 KiB、`check-products.mjs --e2e` 六库全绿；naive/tdesign 的成套刻度变量问题一并修掉 |
| **第 2 批（布局/路由正确性，2d）** | P0-3 父子同 path + P0-4 菜单外页面 + P1-1 loading + P1-2 redirect 环 | 2d | ✅ **2026-11-27 完成**：`pnpm check` 0 warning/0 error（18 文件 127 用例）、`bundle:check` 553.4/576 KiB、e2e **45 passed / 0 failed / 22 skipped**、`check-products.mjs` 六库全绿；新增 `tests/components/layout-menu.spec.ts`（14 用例）与 `e2e/layout-menu-context.spec.ts`（2 用例，已用"回退即红"反证） |
| **第 3 批（工程安全网，1.5d）** | `check-deps.mjs` + minimal 进 CI + `.node-version`/`ci-ok`/setup action | 1.5d | ✅ **2026-11-27 完成**：新增 `check-deps.mjs`（6 类断言）与 `check-minimal.mjs`（5 类静态断言）并挂进 `check`/`release:check`；首次跑抓出 2 个真 bug（漏排除 `check-products.mjs`、新 e2e 未剪枝）；oxc 锁精确版本；抽 composite setup action + `.node-version` + `products-ok` 聚合 job。`pnpm check` EXIT=0（18 文件 127 用例）、`bundle:check` 553.4/576、`minimal:check` ✅、`check-products.mjs --ui shadcn` ✅ |
| **第 4 批（按需）** | oxc 版本锁定（0.5h）→ tsgolint 分批开（1–2d）；`scripts` checkJs（0.5d）；运行时配置 hash 化（2h）；P1-3 KeepAlive 驱逐（0.5–1d）；P3 各项 | 按取 | ✅ 全部完成（2026-11-27 / 28）：tsgolint 9 条转正 + scripts checkJs + hash 化 + P1-3 缓存代次驱逐；P3 四条已修（面包屑 `activePath`、最大化 Esc、element 工具类冲突、存储清理收窄），`dvh` 回退查证后不做 |

每批结束跑 `pnpm check` + `node scripts/check-products.mjs --e2e`（六产物），确保不回归。

---

## 附：本次取证用到的探针

| 文件 | 用途 | 结论 |
| --- | --- | --- |
| `/tmp/mvtest2.mjs` | 仿真 SortableJS `onEnd` → `moveTab` 的 20 组拖动 | 全部一致，**推翻**拖拽偏移 |
| `/tmp/vr5.cjs` | vue-router 5 `push` 各类 redirect 形态 | 自身 redirect + index 子路由 **安全**；两目录互指 **RangeError** |
| `/tmp/vr6.cjs` | 仿真 `promise.finally` 与外层 catch 的执行顺序 | 到达 catch 时任务已清空，**推翻**重试假死 |
| vue-router 源码 | `dist/devtools-*.js:321-370` `scrollToPosition` | 对 `el` 也只 `window.scrollTo`，**确认**内部容器锚点失效 |
