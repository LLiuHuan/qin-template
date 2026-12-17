import type { IconNode } from 'morphicons/vue';

/**
 * 展开 / 收起方向箭头的形变图标（chevron-down / up / right / left）。
 *
 * 图形取自 lucide 的 chevron-* 图标，经 `iconToCubics` + `cubicsToPathD` 归一成 canonical
 * 路径（端点、控制点逐字一致），四向共用同一套曲线骨架，因此 90° 旋转也是平滑形变，
 * 取代此前 `rotate-90` / `rotate-180` 的 CSS 瞬间旋转（视觉重心不会跳）。
 */
export type ChevronDirection = 'down' | 'left' | 'right' | 'up';

const asIcon = (d: string): IconNode => [['path', { d }]];

export const chevronDownPath = 'M6 9C8 11 10 13 12 15C14 13 16 11 18 9';
export const chevronUpPath = 'M18 15C16 13 14 11 12 9C10 11 8 13 6 15';
export const chevronRightPath = 'M9 18C11 16 13 14 15 12C13 10 11 8 9 6';
export const chevronLeftPath = 'M15 18C13 16 11 14 9 12C11 10 13 8 15 6';

/** 模块级常量：引用稳定，仅在方向真的改变时 MorphIcon 才会重建形变计划。 */
export const chevronDownIcon = asIcon(chevronDownPath);
export const chevronUpIcon = asIcon(chevronUpPath);
export const chevronRightIcon = asIcon(chevronRightPath);
export const chevronLeftIcon = asIcon(chevronLeftPath);
