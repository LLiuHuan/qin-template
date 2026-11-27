# 主题注入（`src/theme/`）

设计 token 的唯一来源是 [`src/style.css`](../style.css) 的 `:root` / `.dark` 变量， `src/theme/` 只负责**把 token 翻译成各 UI 库的主题格式**，不保存第二份色值。

| 文件 | 作用 | 何时被使用 |
| --- | --- | --- |
| `tokens.ts` | 运行时读取 CSS 变量（主色、危险色、圆角、字号），算出 hover/pressed 变体 | 所有产物 |
| `naive.ts` | `useNaiveThemeOverrides()` → naive 的 `themeOverrides` 对象 | **naive 产物**（页面直接用 naive-ui 时） |
| `element.ts` | `applyElementTheme()` → `--el-*` 变量写入 `:root` | **element 产物** |

平台外壳固定使用 shadcn（`@/components/ui`），它本来就吃 `style.css` 的 token，因此**不需要额外注入**；只有生成"页面对应库"的项目时才需要接上这里的映射。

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
- 暗色态：变量由 `.dark` 覆盖，所以只需要"暗色变化后重新读"，`readDesignTokens()` 不需要入参。
