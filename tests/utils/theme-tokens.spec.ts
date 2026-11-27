import { describe, expect, it } from 'vitest';

import { readDesignTokens, readRadiusPx } from '@/theme/tokens';

/**
 * `src/theme/tokens.ts` 是"CSS 变量 → 库主题"的唯一读值入口。
 *
 * 这里锁的是**兜底值与外壳默认值的一致性**：外壳根字号默认 16px
 * （`ThemeDefaults.fontSize`，见 `src/utils/preference/theme.ts`），
 * 库侧兜底曾经是 14px，导致"外壳 16、库组件 14"默认就错位。
 * 一旦两侧默认值再被改歪，这条用例会先红。
 */
describe('设计 token 读取', () => {
  it('无 DOM 时正文字号兜底与外壳默认值一致', () => {
    const tokens = readDesignTokens();
    // 外壳默认根字号 16px；库侧兜底必须同值，否则默认观感就错位。
    expect(tokens.fontSize).toBe(16);
  });

  it('无 DOM 时圆角兜底保持 8px', () => {
    expect(readRadiusPx()).toBe(8);
  });

  it('无 DOM 时颜色兜底可用（readCssColor 退回给定色值）', () => {
    const tokens = readDesignTokens();
    expect(tokens.primary).toMatch(/^#[\da-f]{6}$/iu);
    expect(tokens.danger).toMatch(/^#[\da-f]{6}$/iu);
  });
});
