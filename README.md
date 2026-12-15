# Qin Admin Template

基于 Vue 3、TypeScript、Vite、Pinia、Tailwind CSS 和 shadcn-vue 的后台管理基础框架。布局能力参考 Vben Admin，视觉风格偏向 Art Design Pro；框架层只约束组件接口，不限制业务页面继续引入其他组件库。

工程保持单应用结构，不引入 monorepo。布局内部按展示组件、领域设置和 composable 拆分，在保证职责清晰的同时避免模板使用者承担额外的 workspace 与发包成本。

运行环境要求 Node.js 20.19+（或 22.12+）和 pnpm 10+；具体 pnpm 版本以 `packageManager` 字段为准。

## 用这个模板生成新项目

模板仓库可以直接当生成器用，生成出来的项目只保留最小示例页（登录 / 工作台 / 组件演示 / 个人中心 / 异常页），不会带上仓库里的全部演示页。数据也是静态的——**只有登录会真正请求接口**，方便先看界面再逐个接业务：

```bash
# 在模板仓库内（未发包前的入口）
pnpm run create ./my-admin --ui shadcn      # 默认，业务页面继续用 shadcn-vue
pnpm run create ./my-admin --ui naive       # 业务页面用 naive-ui
pnpm run create ./my-admin --ui element     # 业务页面用 element-plus
pnpm run create ./my-admin --ui antd        # ant-design-vue
pnpm run create ./my-admin --ui antdv-next  # antdv-next
pnpm run create ./my-admin --ui tdesign     # tdesign-vue-next

# 后端语言（当前只有 Go：登录接口 + /api 代理说明，见产物 docs/backend.md）
pnpm run create ./my-admin --ui naive --api go

# 也可以只生成不装依赖，或生成后立刻校验
node scripts/create/index.mjs ./my-admin --ui naive --no-install
node scripts/create/index.mjs ./my-admin --ui naive --verify
```

平台外壳（菜单、布局、标签页、设置面板）始终使用 shadcn-vue，这与 Vben Admin 的做法一致：换库只换业务页面，同时把设计 token 注入目标库的主题（`src/theme/`）。

生成器会顺手建好 git 基线（两个提交：模板快照 + 剪枝后的项目）并配置 `upstream`，所以生成出来的项目是**可以跟进模板更新**的：

```bash
pnpm run upgrade --check        # 看模板有哪些新提交
pnpm run upgrade                # 三方合并（冲突按 git 原生方式解决）
pnpm run upgrade --tag v1.2.0   # 升级到某个版本

# 没有 GitHub 访问、或想钉住版本：用模板包做离线合并
pnpm add -D qin-admin-template@1.2.0
pnpm run upgrade --from-package

# 老项目（生成器支持升级之前创建的）补基线：
node scripts/create/index.mjs ./my-admin --adopt

# 不想让生成器建 git 历史（例如产物要塞进已有仓库）：
node scripts/create/index.mjs ./my-admin --ui naive --no-git
```

升级机制（git 三方合并、剪枝冲突自动保持删除、覆盖层文件保留本地、离线 `--from-package`）见 [`ARCHITECTURE.md` §5.6–§5.7](ARCHITECTURE.md)；模板与清单在 [`templates/`](templates/README.md)。

仓库自身的门禁：`pnpm run check`（fmt → lint → typecheck → scripts 类型检查 → 单测 → 依赖一致性 → 语言 key 一致性），以及 `pnpm run products:check`（六种产物各生成一遍并跑门禁，CI 里按库矩阵并行执行，`.github/workflows/products.yml`）。

发布（两个 npm 包与版本策略）见 [`RELEASING.md`](RELEASING.md)；装好模板包后也可以用 `npm create qin-admin@latest my-admin -- --ui naive`。

## 开始使用

```bash
pnpm install
pnpm dev
```

提交或部署前至少执行：

```bash
pnpm check
pnpm run build
```

运行自动化测试：

```bash
pnpm test
pnpm test:watch
pnpm test:e2e
```

`test:e2e` 会启动本地开发服务并使用 Playwright Chromium 覆盖 23 个 spec（登录/游客跳转、布局交互、偏好设置、返回顶部弹弓按钮、系统管理页、焦点/对比度无障碍、视觉基线 opt-in 等，默认 72 passed / 22 skipped）；只是快速冒烟可以只跑 `e2e/app.smoke.spec.ts`。首次运行前执行 `pnpm exec playwright install chromium`。

## 项目默认偏好

项目通过 `src/preferences.json` 覆盖框架内置偏好：只填写需要替换的字段，其余字段继续采用框架默认值。例如：

```json
{
  "app": {
    "name": "Project Admin"
  },
  "sidebar": {
    "width": 260
  }
}
```

推荐先在偏好面板中完成配置，点击“复制配置”，然后用复制结果完整覆盖 `src/preferences.json`。这是项目默认偏好的唯一配置入口，不需要修改或维护任何 TypeScript 文件。应用会识别项目默认偏好内容的变化，并在下一次启动时自动采用新的偏好基线；仅调整字段顺序不会触发重置。存储版本与兼容迁移由框架内部处理，项目使用者无需维护。

顶栏小部件（`widget` 字段）按同一份偏好启停；其中通知中心默认关闭，需要宿主向 `LayoutHeaderActions` 注入 `:notifications` 与 `@notification-select`/`@notifications-read` 后再开启。

新增 shadcn-vue 组件时使用：

```bash
pnpm dlx shadcn-vue@latest add <component>
```

## 目录职责

```text
src/
├── api/                    # 后端接口适配层，页面不直接拼接请求
├── components/
│   ├── core/               # 与组件库无关的框架组件和布局契约
│   └── ui/                 # shadcn-vue 生成的基础组件
├── composables/            # 应用级可组合逻辑和副作用
├── directives/             # 全局 Vue 指令（如按钮级权限）
├── layouts/                # 路由布局；负责组装框架，不承载业务页面
├── locales/                # 国际化初始化和语言包
├── router/
│   ├── core/               # 动态路由生成、注册和导航基础设施
│   ├── guards/             # 认证、加载反馈和导航异常守卫
│   ├── modules/            # 按业务域拆分的本地动态路由
│   └── routes/             # 静态路由与动态路由聚合入口
├── store/modules/          # 按领域拆分的 Pinia Store
├── utils/                  # 无业务状态的通用工具和偏好模型
└── views/                  # 路由页面
```

关键边界：

- `App.vue` 仅运行应用级初始化并渲染 `RouterView`。
- `layouts/basic` 负责把偏好、菜单、用户会话和后台布局组合起来。
- `QinLayout` 是布局渲染入口；布局模式、滚动行为、菜单工具分别位于对应 hooks 中。
- `components/core` 不直接依赖具体业务；`components/ui` 可由 shadcn-vue 更新或替换。
- `routes/async.ts` 是本地动态路由和菜单的聚合入口，避免维护两份菜单配置。
- `vite/plugins` 只保留运行时配置、首屏加载和部署版本元数据等单应用确实需要的插件。

## 路由与菜单

在 `src/router/modules` 中按业务域维护路由，并通过 `modules/index.ts` 统一导出；`routes/async.ts` 负责按环境组装最终动态路由。菜单由路由元信息自动生成，常用字段包括：

- `title`：菜单、面包屑和页签标题。
- `icon`：Iconify 图标名。
- `order`：同级排序。
- `badge`：菜单徽标。
- `isHide`：从菜单隐藏但保留路由。
- `fixedTab`：固定页签。
- `keepAlive`：是否缓存页面。
- `href` / `openInNewWindow`：外部链接。
- `iframeSrc`：在内容区内嵌的站内绝对路径或 HTTP(S) 地址。
- `iframeAllow` / `iframeSandbox`：按目标系统需要收紧或扩展 iframe 权限。

后端菜单只需要返回 `meta.iframeSrc`，框架会自动挂载统一的 iframe 页面；也兼容后端把 `component` 写成 `IFrameView`。本地路由受 Vue Router 类型约束，需要显式声明统一页面组件：

```ts
{
  path: '/resources/report',
  name: 'EmbeddedReport',
  component: () => import('@/views/shared/iframe/index.vue'),
  meta: {
    title: 'route.embeddedReport',
    iframeSrc: 'https://reports.example.com',
    keepAlive: true,
  },
}
```

iframe 默认启用 sandbox、严格来源 referrer policy、加载反馈、重新加载和外部打开能力，并跟随标签页 KeepAlive。目标站点仍需允许被嵌入；生产环境还应在 Web 服务器的 CSP `frame-src` 中配置可信域名。HTTPS 主站不会加载 HTTP iframe。

多级示例菜单仅用于布局开发。开发模式由 `.env.development` 默认开启，生产环境通过 `VITE_ENABLE_EXAMPLE_ROUTES=false` 排除。

## 国际化

语言包加载能力位于 `src/locales`，框架内置的路由、布局、偏好面板、登录和异常页均使用语言键，默认提供简体中文和英文并开启语言切换入口。新增路由时应把 `meta.title` 配置为语言键；页面私有语言包可以放在对应页面的 `langs` 目录中，加载器会按对象层级递归合并。`pnpm run locales:check` 会扫描 `$t/$te` 字面量并校验中英两侧 key 都存在且数量一致（模板 overlay 只覆盖 `index.vue`、不覆盖 `langs/`，改 key 名后必须同步 overlay）。

页面语言键应以业务域作为顶层命名空间，避免不同页面互相覆盖。简体中文是默认结构，英文语言包通过类型约束在编译阶段保持相同的键；插值参数也必须与默认语言一致。新增或删除公共文案时需同步维护两种语言。页面语言包与公共语言包键相同时以页面配置为准，同一语言下多个页面包按文件路径稳定合并。

## 持续集成

`.github/workflows/quality.yml` 会在主分支推送和 Pull Request 时使用锁文件安装依赖，并执行格式、Lint、类型检查、Vitest 单元测试、生产构建、体积阈值检查和 全量 Playwright e2e（默认约 72 passed / 22 skipped）。`pnpm build:analyze` 可在本地构建后按原始体积和 Gzip 体积列出主要 JS/CSS 资源。

## 登录与用户会话

认证适配边界位于 `src/api/core`：登录请求 `/auth/login`，用户资料请求 `/user/info`，权限码请求 `/auth/codes`。登录响应支持常见的 `accessToken` 或 `token` 字段以及业务 `data` 包装；页面不直接解析后端响应。

所有非核心路由默认要求登录，业务路由在会话恢复后按 `frontend`、`backend` 或 `mixed` 模式动态注册。后端路由组件只能映射到 `src/views` 中构建期已知的 Vue 文件，`system/user` 和 `system/user/index` 两种路径都会匹配对应的 `index.vue`；路由名称、路径、元数据、重复名称、核心路径覆盖、非法重定向或缺少渲染目标都会经过校验，异常时终止权限初始化并进入错误页。混合模式允许后端只返回路由标识和权限信息，再由 `router/modules` 中的同名本地路由补充页面组件。

布局通过 `sessionStore` 读取用户，不在组件内硬编码账号。Token 失效、退出和账号切换都会注销上一会话的动态路由；异步请求返回时也会校验会话版本，避免旧账号的用户信息或菜单写入新会话。

同源浏览器标签页通过 `BroadcastChannel` 同步，并使用 `storage` 事件作为兼容通道。登录、退出和会话失效消息不包含 Token 或用户资料；主题、颜色、布局、语言等偏好会同步完整快照并进行事件去重和顺序收敛。业务标签页列表不会同步，因此不同窗口可以独立处理不同任务。

锁屏会持久保持到成功解锁或退出登录，刷新和重新打开页面不会自动跳过。解锁复用当前账号和 `/auth/login` 重新认证，并使用后端返回结果刷新会话；不会在浏览器中保存明文密码或另设一套前端锁屏密码。历史会话缺少登录账号时，需要先重新登录一次。

## 页面与按钮权限

路由权限通过 `meta.roles` 控制；页面内可使用 `useAccess()`、`AccessControl` 或全局 `v-access` 指令消费用户角色和 `/auth/codes` 返回的权限码：

```vue
<script setup lang="ts">
import { AccessControl } from '@/components/core/base/access-control';
</script>

<AccessControl :codes="['user:create']">
  <Button>新增用户</Button>
</AccessControl>

<Button v-access:role="['super', 'admin']">编辑</Button>
<Button v-access:code.all="['user:update', 'user:audit']">审核</Button>
```

默认数组语义为满足任意一项，`.all` 或 `strategy="all"` 表示必须全部满足。同时传入 `roles` 和 `codes` 时，两组要求都必须满足。前端权限仅用于界面控制，生产后端仍必须对每个接口独立鉴权。

## 接口类型生成

项目通过 `@hey-api/openapi-ts` 从 Apifox 导出的 OpenAPI 文档生成请求与响应类型，但不会生成另一套请求客户端。生成结果位于 `src/api/generated`，业务 API 仍使用现有 Axios 或 Alova 封装：

```bash
# 使用 Apifox 提供的 OpenAPI URL
APIFOX_OPENAPI_URL="https://example.apifox.cn/api/v1/projects/.../export-openapi" pnpm api:generate

# 或使用本地导出的 JSON/YAML 文件
OPENAPI_SCHEMA_PATH="./openapi.json" pnpm api:generate
```

OpenAPI 地址可能包含访问凭证，不要写入 `VITE_*` 环境变量、仓库文件或前端构建产物。生成目录应视为只读依赖，接口变化后重新生成，不要直接修改生成文件。

## 页面离开保护

有编辑状态的业务页面可以使用 `usePageLeaveGuard` 注册 dirty 状态：

```ts
const dirty = computed(() => JSON.stringify(form) !== initialSnapshot);
const { clear } = usePageLeaveGuard(dirty);

async function save() {
  await saveForm(form);
  clear();
}
```

统一保护会覆盖路由跳转、单个或批量关闭标签、内容刷新、整页刷新和退出登录。页面不应自行重复注册 `beforeunload` 或标签关闭弹窗。

## 环境变量

通用配置位于 `.env`：

- `VITE_BASE_URL`：部署基础路径。
- `VITE_BUILD_ID`：可选构建标识，CI 推荐传提交 SHA；省略时使用构建时间。
- `VITE_PORT`：开发服务端口。
- `VITE_API_PROXY_URL`：开发环境 API 代理目标。
- `VITE_ROUTER_HISTORY`：`history` 或 `hash`。
- `VITE_STORAGE_PREFIX`：本地存储命名空间，项目间必须保持唯一。
- `VITE_ENABLE_EXAMPLE_ROUTES`：是否挂载布局开发用示例路由。
- `VITE_DEVTOOLS`：设置为 `true` 时仅在非 production 模式启用 Vue DevTools Vite 插件。

`VITE_PORT`、`VITE_BASE_URL` 和 `VITE_API_PROXY_URL` 会在 Vite 启动时校验，配置错误会直接终止构建，避免无效值进入部署产物。所有 `VITE_*` 变量都会暴露给浏览器，禁止在其中保存密钥、私钥或后端凭据。

生产构建会生成 `_app.config-<version>-<hash>.js` 和 `_app.version.json`。前者用于部署后替换 `VITE_GLOB_*` 运行时配置（文件名带内容 hash，避免 CDN 忽略 query-string 导致配置改动不生效；覆盖配置时直接替换入口页引用的那个文件即可）；后者包含版本与构建标识，偏好设置中的“检查更新”会轮询该文件，避免依赖各类静态服务器表现不一致的 `ETag`。入口页还会在 Vue 启动前恢复缓存的明暗主题并显示轻量加载态，减少白屏和主题闪烁。

应用统一捕获 Vue、脚本、未处理 Promise、静态资源、路由和启动异常，并在上报前执行脱敏、限长和短时间去重。默认使用浏览器原生错误通道或控制台；生产项目可以通过 `configureErrorReporter` 注入 Sentry 或自有监控适配器。后台布局还会在断网和网络恢复时展示状态提示。

通知入口默认关闭。业务项目接入通知接口并向 `LayoutHeaderActions` 传入通知数据、已读和选择事件后，再通过偏好配置开启，避免模板展示没有数据来源的空入口。顶栏和偏好面板共用同一份时区选项；从缓存或业务代码写入的时区仍会通过 `Intl` 校验，非法值自动回退到项目默认时区。

## 本地存储

`src/utils/storage` 统一管理 Web Storage、Pinia 持久化和 IndexedDB 命名空间。工具层只清理当前项目的数据，并对隐私模式、浏览器禁用存储和配额不足进行容错。勾选“保持登录状态”时令牌保存在 localStorage，否则只保存在 sessionStorage；安全要求较高的项目应改用后端签发的 `HttpOnly`、`Secure`、`SameSite` Cookie，并相应调整认证适配器和路由守卫。

## 生产接入清单

1. 修改应用名称、favicon、存储前缀和接口环境变量。
2. 按真实接口调整 `src/api/core` 认证、用户、权限码和菜单适配器。
3. 在 `src/router/modules` 中增加正式业务路由，并从模块入口统一导出。
4. 根据项目要求设置反向代理和 history fallback。
5. 使用真实生产环境变量执行 `pnpm check`、`pnpm run build` 和 `pnpm preview`，确认资源基础路径、接口地址和服务端 history fallback。
