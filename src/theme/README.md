# 主题注入（`src/theme/`）

设计 token 的唯一来源是 [`src/style.css`](../style.css) 的 `:root` / `.dark` 变量， `src/theme/` 只负责**把 token 翻译成各 UI 库的主题格式**，不保存第二份色值。字号是唯一需要"换算"的 token：各库默认 14px、外壳 16px，所以库侧只跟随框架的增减量。

| 文件 | 作用 | 何时被使用 |
| --- | --- | --- |
| `tokens.ts` | 运行时读取 CSS 变量（主色、主色前景色、危险色、圆角、框架字号），算出 hover/pressed 变体与库侧字号 | 所有产物 |
| `naive.ts` | `useNaiveThemeOverrides()` → naive 的 `themeOverrides` 对象 | **naive 产物**（页面直接用 naive-ui 时） |
| `element.ts` | `applyElementTheme()` → `--el-*` 变量写入 `:root` | **element 产物** |
| `antd.ts` | `createAntdThemeTokens()` → antd / antdv-next 的 `theme.token` | **antd / antdv-next 产物** |
| `tdesign.ts` | `applyTDesignTheme()` → `--td-*` 变量写入 `:root` | **tdesign 产物** |

平台外壳固定使用 shadcn（`@/components/ui`），它本来就吃 `style.css` 的 token，因此**不需要额外注入**；只有生成"页面对应库"的项目时才需要接上这里的映射。

## 字号跟随策略

库侧**不直接采用** `--font-size-base`，而是 `fontSizeForLibrary(库默认值, tokens.fontSize)`：

| 框架字号   | element / antd | naive（medium） | tdesign（body-medium） |
| ---------- | -------------- | --------------- | ---------------------- |
| 15         | 13             | 13              | 13                     |
| 16（默认） | 14             | 14              | 14                     |
| 17         | 15             | 15              | 15                     |
| 22         | 20             | 20              | 20                     |

整套刻度一起平移：naive 的 mini/tiny/small/medium/large/huge、element 的 `--el-font-size-*` 六档、tdesign 的 body/title/headline 七档，都加同一个增减量，保持各库自己的层级关系；只有外壳跟着根字号按 rem 缩放。

## 主色前景与主色文本

主色是用户可自定义的，所以「压在主色上的文字/图标」和「把主色当文字/图标」是两套颜色，都由 `setting` store 在写入 `--primary` 时一起算好：

| 变量 | 用途 | 算法（`src/utils/common/color.ts`） |
| --- | --- | --- |
| `--primary-foreground` | 实心主色面（主色按钮、开关、选中项）上的前景色 | `pickContrastForeground`：白字对比度 ≥ 2:1 优先白，否则在白 / `#111111` 间取对比度更高者。橙黄 `#f59e0b`、柠檬绿 `#10b981`、远峰蓝 `#0ea5e9` 等中等亮度品牌色保留白字，淡黄 `#fde047` 这类极浅色才切深灰。 |
| `--primary-text` | 把主色用作文本 / 图标色（`text-primary-text`、`--color-primary-text`） | `resolveAccessibleColor(primaryColor, 当前明暗背景, 4.5)`：对当前页面背景（亮 `#ffffff` / 暗 `#161618`）按 10% 步进混黑或混白，直到对比度 ≥ 4.5:1，所以浅主色会自动派生成可读的深色（橙黄亮底 `#935f07`、淡黄亮底 `#7f7024`）。暗色底则按需提亮（默认蓝 `#006be6` → `#3389eb`）。 |
| `--primary-text-on-dark` | 半深色顶栏 / 侧栏（亮色全局主题 + `semiDarkHeader` / `semiDarkSidebar`）里的主色文字 / 图标 | 固定按深底 `#161618` 取 4.5:1。半深色表面是深底而 `--primary-text` 是按全局亮色派生（偏深），直接复用会偏暗；默认蓝 `#006be6` → `#3389eb`，橙黄 `#f59e0b` 原样可用。 |
| `--primary-text-header` | 顶栏水平主菜单专用（`horizontal-menu-item.vue`、`.qin-horizontal-menu-active`） | 亮色全局主题下默认 `var(--primary-text)`；`.qin-layout-header.dark` 内切到 `var(--primary-text-on-dark)`。主菜单项直接读它；顶栏下拉弹层在深色顶栏内由 `style.css` 的 `.qin-layout-header.dark [data-slot='navigation-menu-viewport']` 改成暗色表面（`--sidebar`）并把 `--primary-text` 切到 `--primary-text-on-dark`，所以弹层里的二级菜单仍然可读。 |

- 菜单（`menu-item-button.vue` 纵向 / 折叠 / 子菜单、`horizontal-menu-item.vue` 顶栏、`layout-rail.vue` 窄栏）里主色只用于文字 / 图标 / 徽标文字时用 `text-primary-text` 或 `text-(--primary-text-header)`（顶栏主菜单），填充仍是 `bg-primary`；子菜单项在弹层里继续用 `text-primary-text`。侧栏内的纵向菜单由 `.qin-layout-sidebar.dark { --primary-text: var(--primary-text-on-dark) }` 自动切到深底变体；半深色顶栏（`.qin-layout-header.dark`）也把 `--primary-text` 切到深底派生值，头像首字等顶栏内元素一并可读。
- 水平菜单的悬停 / 聚焦 / 展开文字与底色由 `style.css` 的未分层规则统一（`color: var(--primary-text-header)`、`background-color: var(--header-accent)`）：NavigationMenu 自带的 `hover:text-accent-foreground`、`data-[state=open]:hover:bg-accent-hover` 等分层 utility 会和组件传入的类并存并压过它们；新增顶栏菜单项时不要再靠 utility 覆盖这两项。激活项保持 `--primary/10` 底色（`qin-horizontal-menu-active`），悬停底色规则排除激活项、简洁模式下再由透明规则覆盖。

- **所有把主色当文字 / 图标的地方一律用 `text-primary-text`，不要再直接 `text-primary`**：菜单（纵向 / 折叠 / 顶栏 / 窄栏）、标签栏页签（激活与悬停）、用户头像首字、状态与标签徽章（`StatusBadge` 的 `info` tone）、文本按钮与链接（含 `Button` 的 `link` 变体、登录/注册/忘记密码页）、表头排序 / 筛选激活图标、加载与刷新图标、通知 / 锁屏 / 检查更新对话框、页面占位与图标块、异常页文字，以及各组件库的登录 / 演示 / 异常页覆盖。填充与描边（`bg-primary`、指示条、`after:bg-primary`）保持原色。`style.css` 的 `html.dark .text-primary` 仅作旧类兜底。
- 各组件库把**实心主色按钮**的文字写死成白色，浅主色下白字会看不清。五库适配在各自 `App.vue` 的 `<style>` 里把主色按钮文字接到 `--primary-foreground`（element `--el-button-*text-color`、antd `color`、antdv-next `--ant-btn-text-color`、tdesign `color`）；naive 则在 `themeOverrides.Button` 的 `textColorPrimary` 等五个态上接 `tokens.primaryForeground`。
- 只覆盖实心主色按钮：ghost / plain / text / link / dangerous / 禁用态保持库自身配色；**不要**改 antd 的全局 `colorTextLightSolid` 等「浅色文字」token——tooltip 等深底组件也用它，会一起被改坏。
- 新增 `--primary-text` 后，`style.css` 的 `@theme inline` 里要有 `--color-primary-text: var(--primary-text)`，否则 Tailwind 不生成 `text-primary-text`。

## naive 产物接法

```vue
<!-- App.vue -->
<script setup lang="ts">
import { darkTheme } from 'naive-ui';
import { useNaiveThemeOverrides } from '@/theme/naive';
import { useSettingStore } from '@/store';

const settingStore = useSettingStore();
const themeOverrides = useNaiveThemeOverrides(() => settingStore.isDark);
</script>

<template>
  <NConfigProvider
    :theme="settingStore.isDark ? darkTheme : null"
    :theme-overrides="themeOverrides"
  >
    <RouterView />
  </NConfigProvider>
</template>
```

## element 产物接法

```ts
// main.ts，app.mount() 之前
import { applyElementTheme } from '@/theme/element';
applyElementTheme();
```

## 约束

- token 只从 `style.css` 读，别在 TS 里再写一份 `#006be6`。
- 库不认的颜色格式（如 `oklch()`）由 `readCssColor` 统一兜底，不要在各库主题里各写一份。
- 字号：库侧一律用 `fontSizeForLibrary()`，禁止把 `tokens.fontSize` 直接写进库主题——那会把库默认的 14 拉到框架的 16。
- 暗色态：变量由 `.dark` 覆盖，所以只需要"暗色变化后重新读"，`readDesignTokens()` 不需要入参。
- 主色相关：实心主色面用 `--primary-foreground`，主色文字/图标用 `--primary-text`；不要把主色直接当文字色，也不要把主色上的前景写死成白色。
