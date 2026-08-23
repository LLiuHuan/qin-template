# Qin Admin Template

基于 Vue 3、TypeScript、Vite、Pinia、Tailwind CSS 和 shadcn-vue 的后台管理基础框架。布局能力参考 Vben Admin，视觉风格偏向 Art Design Pro；框架层只约束组件接口，不限制业务页面继续引入其他组件库。

工程保持单应用结构，不引入 monorepo。布局内部按展示组件、领域设置和 composable 拆分，在保证职责清晰的同时避免模板使用者承担额外的 workspace 与发包成本。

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

项目不内置测试代码。新增 shadcn-vue 组件时使用：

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

多级示例菜单仅用于布局开发。开发模式由 `.env.development` 默认开启，生产环境通过 `VITE_ENABLE_EXAMPLE_ROUTES=false` 排除。

## 国际化

语言包加载能力位于 `src/locales`，框架内置的路由、布局、偏好面板、登录和异常页均使用语言键，默认提供简体中文和英文并开启语言切换入口。新增路由时应把 `meta.title` 配置为语言键；页面私有语言包可以放在对应页面的 `langs` 目录中，加载器会按对象层级递归合并。

页面语言键应以业务域作为顶层命名空间，避免不同页面互相覆盖。简体中文是默认结构，英文语言包通过类型约束在编译阶段保持相同的键；插值参数也必须与默认语言一致。新增或删除公共文案时需同步维护两种语言。页面语言包与公共语言包键相同时以页面配置为准，同一语言下多个页面包按文件路径稳定合并。

## 持续集成

`.github/workflows/quality.yml` 会在主分支推送和 Pull Request 时使用锁文件安装依赖，并执行 `pnpm run check` 与生产构建。模板按当前约定不包含测试任务；业务项目增加测试后，可以在同一工作流中追加对应命令。

## 登录与用户会话

认证适配边界位于 `src/api/core`：登录请求 `/auth/login`，用户资料请求 `/user/info`，权限码请求 `/auth/codes`。登录响应支持常见的 `accessToken` 或 `token` 字段以及业务 `data` 包装；页面不直接解析后端响应。

所有非核心路由默认要求登录，业务路由在会话恢复后按 `frontend`、`backend` 或 `mixed` 模式动态注册。后端路由组件只能映射到 `src/views` 中构建期已知的 Vue 文件，重复名称、核心路径覆盖、非法重定向或缺少渲染目标都会终止权限初始化并进入异常页。混合模式允许后端只返回路由标识和权限信息，再由 `router/modules` 中的同名本地路由补充页面组件。

布局通过 `sessionStore` 读取用户，不在组件内硬编码账号。Token 失效、退出和账号切换都会注销上一会话的动态路由；异步请求返回时也会校验会话版本，避免旧账号的用户信息或菜单写入新会话。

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

## 环境变量

通用配置位于 `.env`：

- `VITE_BASE_URL`：部署基础路径。
- `VITE_PORT`：开发服务端口。
- `VITE_API_PROXY_URL`：开发环境 API 代理目标。
- `VITE_ROUTER_HISTORY`：`history` 或 `hash`。
- `VITE_STORAGE_PREFIX`：本地存储命名空间，项目间必须保持唯一。
- `VITE_ENABLE_EXAMPLE_ROUTES`：是否挂载布局开发用示例路由。
- `VITE_DEVTOOLS`：设置为 `true` 时仅在非 production 模式启用 Vue DevTools Vite 插件。

`VITE_PORT`、`VITE_BASE_URL` 和 `VITE_API_PROXY_URL` 会在 Vite 启动时校验，配置错误会直接终止构建，避免无效值进入部署产物。所有 `VITE_*` 变量都会暴露给浏览器，禁止在其中保存密钥、私钥或后端凭据。

## 本地存储

`src/utils/storage` 统一管理 Web Storage、Pinia 持久化和 IndexedDB 命名空间。工具层只清理当前项目的数据，并对隐私模式、浏览器禁用存储和配额不足进行容错。勾选“保持登录状态”时令牌保存在 localStorage，否则只保存在 sessionStorage；安全要求较高的项目应改用后端签发的 `HttpOnly`、`Secure`、`SameSite` Cookie，并相应调整认证适配器和路由守卫。

## 生产接入清单

1. 修改应用名称、favicon、存储前缀和接口环境变量。
2. 按真实接口调整 `src/api/core` 认证、用户、权限码和菜单适配器。
3. 在 `src/router/modules` 中增加正式业务路由，并从模块入口统一导出。
4. 根据项目要求设置反向代理和 history fallback。
5. 使用真实生产环境变量执行 `pnpm check`、`pnpm run build` 和 `pnpm preview`，确认资源基础路径、接口地址和服务端 history fallback。
