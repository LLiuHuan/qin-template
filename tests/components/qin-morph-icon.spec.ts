import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronsUpDown,
  Eye,
  EyeOff,
  Maximize,
  Minimize,
} from 'lucide';
import type { IconNode } from 'morphicons/vue';
import { cubicsToPathD, iconToCubics } from 'morphicons';
import { describe, expect, it } from 'vitest';

import {
  eyeIcon,
  eyeOffIcon,
  maximizeIcon,
  minimizeIcon,
} from '@/components/core/base/qin-morph-icon/action-morph-icons';
import {
  chevronDownIcon,
  chevronDownPath,
  chevronLeftIcon,
  chevronLeftPath,
  chevronRightIcon,
  chevronRightPath,
  chevronUpIcon,
  chevronUpPath,
} from '@/components/core/base/qin-morph-icon/chevron-morph-icons';
import { simplifyMorphPath } from '@/components/core/base/qin-morph-icon/simplify-morph-path';
import {
  sortAscIcon,
  sortAscPath,
  sortDescIcon,
  sortDescPath,
  sortMorphIcon,
  sortNoneIcon,
  sortNonePath,
} from '@/components/core/base/qin-morph-icon/sort-morph-icons';

/** lucide 的 IconNode 是值数组；取出每个 path 的 d。 */
function pathsOf(icon: IconNode): string[] {
  return icon.map(([, attrs]) => String(attrs.d));
}

/** 用 morphicons 把源码图标归一成 canonical 子路径，验证常量没有手写偏差。 */
function canonicalOf(icon: readonly unknown[]): string[] {
  return iconToCubics(icon as never).map((cubic) => cubicsToPathD([cubic]));
}

describe('chevron 形变图标', () => {
  it.each([
    ['down', chevronDownIcon, chevronDownPath, ChevronDown],
    ['up', chevronUpIcon, chevronUpPath, ChevronUp],
    ['right', chevronRightIcon, chevronRightPath, ChevronRight],
    ['left', chevronLeftIcon, chevronLeftPath, ChevronLeft],
  ])('%s 与 lucide 归一结果逐字一致', (_name, icon, path, source) => {
    expect(pathsOf(icon)).toEqual([path]);
    expect(pathsOf(icon)).toEqual(canonicalOf(source));
  });
});

describe('排序三态形变图标', () => {
  it('三种状态的 path 分别由 lucide 归一而来（只调整子路径顺序）', () => {
    const up = canonicalOf(ArrowUp);
    const down = canonicalOf(ArrowDown);
    const both = canonicalOf(ChevronsUpDown);

    // 一个 path 里放两条子路径（M…M…），与 morphicons 的展开结果逐字比对。
    expect(pathsOf(sortAscIcon)).toEqual([`${up[0]}${up[1]}`]);
    expect(pathsOf(sortDescIcon)).toEqual([`${down[1]}${down[0]}`]);
    expect(pathsOf(sortNoneIcon)).toEqual([`${both[1]}${both[0]}`]);

    expect(sortAscPath).toBe(`${up[0]}${up[1]}`);
    expect(sortDescPath).toBe(`${down[1]}${down[0]}`);
    expect(sortNonePath).toBe(`${both[1]}${both[0]}`);
  });

  it('返回模块级常量引用，避免无意义地重建形变计划', () => {
    expect(sortMorphIcon('asc')).toBe(sortAscIcon);
    expect(sortMorphIcon('desc')).toBe(sortDescIcon);
    expect(sortMorphIcon('none')).toBe(sortNoneIcon);
    expect(sortMorphIcon('other' as never)).toBe(sortNoneIcon);
  });
});

describe('动作形变图标', () => {
  it('最大化 / 最小化 / 眼睛 / 闭眼与 lucide 归一结果一致', () => {
    expect(pathsOf(maximizeIcon)).toEqual(canonicalOf(Maximize));
    expect(pathsOf(minimizeIcon)).toEqual(canonicalOf(Minimize));
    expect(pathsOf(eyeIcon)).toEqual(canonicalOf(Eye));
    expect(pathsOf(eyeOffIcon)).toEqual(canonicalOf(EyeOff));
    expect(pathsOf(maximizeIcon)).toHaveLength(4);
    expect(pathsOf(minimizeIcon)).toHaveLength(4);
    expect(pathsOf(eyeIcon)).toHaveLength(2);
    expect(pathsOf(eyeOffIcon)).toHaveLength(4);
  });
});

describe('所有形变图标常量', () => {
  it('每个坐标都落在 24 网格内', () => {
    const all = [
      ...[
        chevronDownIcon,
        chevronUpIcon,
        chevronRightIcon,
        chevronLeftIcon,
        sortAscIcon,
        sortDescIcon,
        sortNoneIcon,
        maximizeIcon,
        minimizeIcon,
        eyeIcon,
        eyeOffIcon,
      ].flatMap(pathsOf),
    ];

    for (const d of all) {
      const numbers = (
        d.match(/[-+]?(?:\d*\.?\d+)(?:[eE][-+]?\d+)?/g) ?? []
      ).map(Number);
      expect(numbers.length % 2).toBe(0);
      for (const value of numbers) {
        expect(Number.isFinite(value)).toBe(true);
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(24);
      }
    }
  });
});

describe('simplifyMorphPath', () => {
  it('抽稀共线的中间折点', () => {
    expect(simplifyMorphPath('M0 0L10 0L20 0')).toBe('M0 0L20 0');
  });

  it('保留远离连线的折点', () => {
    expect(simplifyMorphPath('M0 0L10 5L20 0')).toBe('M0 0L10 5L20 0');
  });

  it('容差内的抖动被移除，容差外保留', () => {
    expect(simplifyMorphPath('M0 0L10 0.02L20 0')).toBe('M0 0L20 0');
    expect(simplifyMorphPath('M0 0L10 0.04L20 0')).toBe('M0 0L10 0.04L20 0');
  });

  it('逐子路径独立简化，保留 Z 与多段结构', () => {
    expect(simplifyMorphPath('M0 0L10 0L20 0Z')).toBe('M0 0L20 0Z');
    expect(simplifyMorphPath('M0 0L5 0L10 0M10 10L20 10L30 10')).toBe(
      'M0 0L10 0M10 10L30 10',
    );
  });

  it('只有两点或更少的子路径原样返回', () => {
    expect(simplifyMorphPath('M0 0L20 0')).toBe('M0 0L20 0');
    expect(simplifyMorphPath('M3 4')).toBe('M3 4');
  });

  it('包含贝塞尔等非折线命令时原样返回', () => {
    const curved = 'M0 0C1 1 2 2 3 3L10 10L20 20';
    expect(simplifyMorphPath(curved)).toBe(curved);
    expect(simplifyMorphPath('M6 9a3 3 0 1 1 0 6')).toBe('M6 9a3 3 0 1 1 0 6');
  });

  it('没有 L 命令时直接返回', () => {
    expect(simplifyMorphPath('M0 0M10 10')).toBe('M0 0M10 10');
  });

  it('保持简化后首尾点与子路径不变', () => {
    const source = 'M6 9C8 11 10 13 12 15C14 13 16 11 18 9';
    expect(simplifyMorphPath(source)).toBe(source);

    const dense = `M2 3${Array.from({ length: 40 }, (_, i) => `L${i + 2} 3`).join('')}`;
    const simplified = simplifyMorphPath(dense);
    expect(simplified.startsWith('M2 3')).toBe(true);
    expect(simplified.endsWith('L41 3')).toBe(true);
    expect(simplified.length).toBeLessThan(dense.length);
  });
});
