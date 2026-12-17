import { describe, expect, it } from 'vitest';

import {
  getContrastRatio,
  getRelativeLuminance,
  pickContrastForeground,
  resolveAccessibleColor,
} from '@/utils/common';

describe('pickContrastForeground', () => {
  it('深色主色使用白色前景', () => {
    expect(pickContrastForeground('#000000')).toBe('#ffffff');
    expect(pickContrastForeground('#006be6')).toBe('#ffffff');
    expect(pickContrastForeground('#1d4ed8')).toBe('#ffffff');
  });

  it('中等亮度主色只要白字达到 2:1 就优先白色前景', () => {
    // 这些预设色过去按「谁对比度更高」会被判成深灰，橙黄/柠檬绿/远峰蓝上
    // 顶着近黑图标观感突兀；白字对比度 ≥ 2:1 时保留白字。
    expect(pickContrastForeground('#f59e0b')).toBe('#ffffff');
    expect(pickContrastForeground('#10b981')).toBe('#ffffff');
    expect(pickContrastForeground('#0ea5e9')).toBe('#ffffff');
    expect(pickContrastForeground('#e84a5f')).toBe('#ffffff');
    expect(pickContrastForeground('#059669')).toBe('#ffffff');
  });

  it('极浅主色（白字不足 2:1）使用深色前景', () => {
    expect(pickContrastForeground('#fbbf24')).toBe('#111111');
    expect(pickContrastForeground('#fde047')).toBe('#111111');
    expect(pickContrastForeground('#ffffff')).toBe('#111111');
    expect(pickContrastForeground('#fef3c7')).toBe('#111111');
    expect(pickContrastForeground('#ffff00')).toBe('#111111');
  });

  it('支持 3/4/6/8 位十六进制颜色', () => {
    expect(pickContrastForeground('#fff')).toBe('#111111');
    expect(pickContrastForeground('#000')).toBe('#ffffff');
    expect(pickContrastForeground('#ffff')).toBe('#111111');
    expect(pickContrastForeground('#112233ff')).toBe('#ffffff');
  });

  it('非法颜色回退默认白字', () => {
    expect(pickContrastForeground('')).toBe('#ffffff');
    expect(pickContrastForeground('#12')).toBe('#ffffff');
    expect(pickContrastForeground('#12345')).toBe('#ffffff');
    expect(pickContrastForeground('red')).toBe('#ffffff');
    expect(pickContrastForeground('javascript:alert(1)')).toBe('#ffffff');
  });
});

describe('getRelativeLuminance', () => {
  it('黑白亮度为 WCAG 定义的极值', () => {
    expect(getRelativeLuminance('#ffffff')).toBeCloseTo(1, 5);
    expect(getRelativeLuminance('#000000')).toBeCloseTo(0, 5);
  });

  it('非法颜色没有亮度', () => {
    expect(getRelativeLuminance('rgb(0 0 0)')).toBeUndefined();
    expect(getRelativeLuminance('#gggggg')).toBeUndefined();
  });
});

describe('getContrastRatio', () => {
  it('黑白对比度为 21，同色对比度为 1', () => {
    expect(getContrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 2);
    expect(getContrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
  });

  it('与参数顺序无关，非法颜色返回 0', () => {
    expect(getContrastRatio('#ffffff', '#000000')).toBeCloseTo(
      getContrastRatio('#000000', '#ffffff'),
      5,
    );
    expect(getContrastRatio('#000000', 'not-a-color')).toBe(0);
  });

  it('浅色主色上深色前景对比度高于白色前景', () => {
    expect(getContrastRatio('#f59e0b', '#111111')).toBeGreaterThan(
      getContrastRatio('#f59e0b', '#ffffff'),
    );
  });
});

describe('resolveAccessibleColor', () => {
  it('已达标时原样返回品牌色', () => {
    expect(resolveAccessibleColor('#006be6', '#ffffff')).toBe('#006be6');
  });

  it('浅色品牌色对白底会自动压暗到 3:1 以上', () => {
    const ring = resolveAccessibleColor('#f59e0b', '#ffffff');
    expect(ring).not.toBe('#f59e0b');
    expect(getContrastRatio('#ffffff', ring)).toBeGreaterThanOrEqual(3);
  });

  it('暗色背景上向亮色方向混合', () => {
    const ring = resolveAccessibleColor('#1d4ed8', '#161618');
    expect(getContrastRatio('#161618', ring)).toBeGreaterThanOrEqual(3);
  });

  it('非法颜色原样返回，由调用方回退', () => {
    expect(resolveAccessibleColor('red', '#ffffff')).toBe('red');
    expect(resolveAccessibleColor('#ffffff', 'red')).toBe('#ffffff');
  });
});
