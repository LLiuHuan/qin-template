import type { IconNode } from 'morphicons/vue';

/**
 * 表格列排序三态（未排序 / 升序 / 降序）的形变图标。
 *
 * 三个状态刻意共用「同骨架」的两条子路径，避免不同图形之间长距离变形时出现笔画叠压、
 * 变粗的观感：
 * - 升序：向上的箭头（头）+ 竖直箭杆
 * - 降序：向下的箭头（头）+ 竖直箭杆
 * - 未排序：上、下两个小箭头（比 lucide 的 chevrons-up-down 略收紧，与单箭头同骨架）
 *
 * 每一段 canonical 路径都由 `iconToCubics` + `cubicsToPathD` 从 lucide 的
 * ArrowUp / ArrowDown / ChevronsUpDown 归一得到（仅调整子路径先后顺序，让箭头与箭头配对、
 * 箭杆与箭杆配对）。模块级常量保证引用稳定：仅在排序状态真的切换时才会触发形变补间。
 */
export type SortMorphState = 'asc' | 'desc' | 'none';

const asIcon = (d: string): IconNode => [['path', { d }]];

/** 子路径顺序：[箭头, 箭杆]。 */
export const sortAscPath =
  'M5 12C7.3333 9.6667 9.6667 7.3333 12 5C14.3333 7.3333 16.6667 9.6667 19 12M12 19C12 14.3333 12 9.6667 12 5';
/** 子路径顺序：[箭头, 箭杆]（lucide ArrowDown 原始顺序为箭杆在前，这里调整以便与升序配对）。 */
export const sortDescPath =
  'M19 12C16.6667 14.3333 14.3333 16.6667 12 19C9.6667 16.6667 7.3333 14.3333 5 12M12 5C12 9.6667 12 14.3333 12 19';
/** 子路径顺序：[上箭头, 下箭头]。 */
export const sortNonePath =
  'M7 9C8.6667 7.3333 10.3333 5.6667 12 4C13.6667 5.6667 15.3333 7.3333 17 9M7 15C8.6667 16.6667 10.3333 18.3333 12 20C13.6667 18.3333 15.3333 16.6667 17 15';

export const sortNoneIcon = asIcon(sortNonePath);
export const sortAscIcon = asIcon(sortAscPath);
export const sortDescIcon = asIcon(sortDescPath);

/** 按排序状态取模块级常量图标；未知状态回落到「未排序」。 */
export function sortMorphIcon(state: SortMorphState): IconNode {
  if (state === 'asc') return sortAscIcon;
  if (state === 'desc') return sortDescIcon;
  return sortNoneIcon;
}
