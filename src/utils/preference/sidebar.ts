/**
 * 侧栏可见性。
 */
const SidebarVisibilityDefaults = {
  /** 侧边栏是否可见 */
  enable: true,
  /** 侧边栏是否隐藏，css 隐藏 */
  hidden: false,
};

/**
 * 侧栏折叠配置。
 */
const SidebarCollapseDefaults = {
  /** 侧边栏是否折叠 */
  collapsed: false,
  /** 侧边栏折叠按钮是否可见 */
  collapsedButton: true,
  /** 侧边栏折叠时，是否显示 title */
  collapsedShowTitle: false,
  /** 侧边栏折叠宽度 */
  collapseWidth: 60,
  /** 侧边栏扩展区域是否折叠 */
  extraCollapse: false,
  /** 双列菜单第二列是否固定在布局中 */
  extraFixed: true,
  /** 双列菜单第一列是否折叠为纯图标模式 */
  mixedCollapse: false,
  /** 侧边栏扩展区域折叠宽度 */
  extraCollapsedWidth: 60,
};

/**
 * 侧栏尺寸配置。
 */
const SidebarSizeDefaults = {
  /** 混合侧边栏宽度 */
  mixedWidth: 80,
  /** 侧边栏宽度 */
  width: 224,
};

/**
 * 侧栏交互配置。
 */
const SidebarBehaviorDefaults = {
  /** 点击目录时自动激活子菜单 */
  autoActivateChild: false,
  /** 侧边栏菜单拖拽 */
  draggable: true,
  /** 菜单自动展开状态 */
  expandOnHover: false,
  /** 侧边栏固定按钮是否可见 */
  fixedButton: true,
};

/**
 * 侧栏配置聚合。
 */
const SidebarDefaults = {
  ...SidebarBehaviorDefaults,
  ...SidebarCollapseDefaults,
  ...SidebarSizeDefaults,
  ...SidebarVisibilityDefaults,
};

type SidebarVisibilityType = typeof SidebarVisibilityDefaults;
type SidebarCollapseType = typeof SidebarCollapseDefaults;
type SidebarSizeType = typeof SidebarSizeDefaults;
type SidebarBehaviorType = typeof SidebarBehaviorDefaults;
type SidebarType = SidebarBehaviorType &
  SidebarCollapseType &
  SidebarSizeType &
  SidebarVisibilityType;

export {
  SidebarBehaviorDefaults,
  SidebarCollapseDefaults,
  SidebarDefaults,
  SidebarSizeDefaults,
  SidebarVisibilityDefaults,
};

export type {
  SidebarBehaviorType,
  SidebarCollapseType,
  SidebarType,
  SidebarSizeType,
  SidebarVisibilityType,
};
