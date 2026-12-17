import { describe, expect, it } from 'vitest';

import { createAntdThemeTokens } from '@/theme/antd';
import { createElementThemeVars } from '@/theme/element';
import { useNaiveThemeOverrides } from '@/theme/naive';
import { createTDesignThemeVars } from '@/theme/tdesign';
import {
  fontSizeForLibrary,
  readDesignTokens,
  readRadiusPx,
} from '@/theme/tokens';
import { ThemeDefaults } from '@/utils/preference/theme';

/**
 * `src/theme/tokens.ts` 是"CSS 变量 → 库主题"的唯一读值入口。
 *
 * 这里锁两件事：
 * ① 无 DOM 时的兜底值必须与外壳默认值一致（16px / 8px）；
 * ② 库侧字号是"库默认值 + 框架增减量"：框架默认 16 时各库保持自己的 14，
 *    调到 17 才变 15——不是把 14 直接拉到框架的 16/17。
 */
describe('设计 token 读取', () => {
  it('无 DOM 时框架正文字号兜底与 ThemeDefaults 一致', () => {
    expect(readDesignTokens().fontSize).toBe(ThemeDefaults.fontSize);
    expect(ThemeDefaults.fontSize).toBe(16);
  });

  it('无 DOM 时圆角兜底保持 8px', () => {
    expect(readRadiusPx()).toBe(8);
  });

  it('无 DOM 时颜色兜底可用（readCssColor 退回给定色值）', () => {
    const tokens = readDesignTokens();
    expect(tokens.primary).toMatch(/^#[\da-f]{6}$/iu);
    expect(tokens.danger).toMatch(/^#[\da-f]{6}$/iu);
    // 实心主色面的前景色兜底与 --primary-foreground 默认值一致。
    expect(tokens.primaryForeground).toBe('#ffffff');
  });
});

describe('库侧字号换算', () => {
  it('框架默认字号下保持库自己的默认值', () => {
    expect(fontSizeForLibrary(14, ThemeDefaults.fontSize)).toBe(14);
  });

  it('只跟随框架的增减量，不直接对齐绝对值', () => {
    expect(fontSizeForLibrary(14, 17)).toBe(15);
    expect(fontSizeForLibrary(14, 15)).toBe(13);
    expect(fontSizeForLibrary(12, 22)).toBe(18);
  });

  it('异常小的框架字号不会算出非正数', () => {
    expect(fontSizeForLibrary(14, 0)).toBe(10);
  });
});

describe('各库默认观感（框架 16px / 无 DOM）', () => {
  it('element 保持 14px 基准，整组字号一起平移', () => {
    const vars = createElementThemeVars();
    expect(vars['--el-font-size-extra-small']).toBe('12px');
    expect(vars['--el-font-size-base']).toBe('14px');
    expect(vars['--el-font-size-extra-large']).toBe('20px');
  });

  it('antd 保持 14px', () => {
    expect(createAntdThemeTokens().fontSize).toBe(14);
  });

  it('naive 保持自己的刻度（medium 14 / large 15）', () => {
    const common = useNaiveThemeOverrides(false).value.common;
    expect(common.fontSize).toBe('14px');
    expect(common.fontSizeMedium).toBe('14px');
    expect(common.fontSizeLarge).toBe('15px');
  });

  it('tdesign 保持自己的刻度（body-medium 14 / title-large 18）', () => {
    const vars = createTDesignThemeVars();
    expect(vars['--td-font-size-body-medium']).toBe('14px');
    expect(vars['--td-font-size-title-large']).toBe('18px');
  });
});
