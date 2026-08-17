/**
 * 框架布局
 */
const LayoutOptions = {
  Left: 'left', // 左侧垂直菜单（无顶部通栏）
  LeftDual: 'left-dual', // 左侧双列（悬浮）菜单
  Top: 'top', // 顶部水平菜单（无侧边）
  TopLeft: 'top-left', // 顶部+左侧组合菜单（左侧菜单，顶部通栏）
  // TopLeftDual: 'top-left-dual', // 顶部+左侧双列（悬浮）菜单
  MixTopLeft: 'mix-top-left', // 垂直+水平组合菜单
  MixTopLeftDual: 'mix-top-left-dual', // 双列+水平组合菜单
  Full: 'full', // 内容全屏
} as const;

/**
 * 应用级布局配置，不建议继续放在一个笼统 App 配置里。
 */
const LayoutDefaults = {
  /** 是否移动端 */
  isMobile: false,
  /** 布局方式 */
  layout: LayoutOptions.Left as LayoutOptionsType,
  /** 全局层级基准 */
  zIndex: 200,
};

type LayoutOptionsType = (typeof LayoutOptions)[keyof typeof LayoutOptions];

type LayoutType = typeof LayoutDefaults;

export { LayoutOptions, LayoutDefaults };
export type { LayoutType, LayoutOptionsType };
