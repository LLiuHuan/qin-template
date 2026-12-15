import type { FrameworkMenu } from '../menu';
import type { FooterCopyright } from '../qin-footer/types';
import type {
  ContentCompactType,
  HeaderMenuAlignType,
  HeaderModeType,
  LayoutOptionsType,
  ThemeModeType,
  TransitionPresetType,
} from '@/utils/preference';

/** QinLayout 对外提供的稳定布局配置。 */
export interface QinLayoutProps {
  menus?: FrameworkMenu[];
  layout?: LayoutOptionsType;
  mobileBreakpoint?: number;
  isMobile?: boolean;
  title?: string;
  logoSrc?: string;
  logoSrcDark?: string;
  headerEnable?: boolean;
  headerHeight?: number;
  headerHidden?: boolean;
  headerMenuAlign?: HeaderMenuAlignType;
  headerMode?: HeaderModeType;
  headerTheme?: ThemeModeType;
  headerToggleSidebarButton?: boolean;
  breadcrumbEnable?: boolean;
  breadcrumbHideOnlyOne?: boolean;
  breadcrumbShowHome?: boolean;
  breadcrumbShowIcon?: boolean;
  breadcrumbStyleType?: 'background' | 'normal';
  sidebarEnable?: boolean;
  sidebarHidden?: boolean;
  sidebarCollapsed?: boolean;
  sidebarExtraCollapsed?: boolean;
  sidebarExtraCollapsedWidth?: number;
  sidebarExtraFixed?: boolean;
  sidebarFixedButton?: boolean;
  sidebarCollapsedButton?: boolean;
  sidebarCollapsedShowTitle?: boolean;
  sidebarDraggable?: boolean;
  sidebarExpandOnHover?: boolean;
  sidebarTheme?: ThemeModeType;
  sidebarThemeSub?: ThemeModeType;
  sidebarWidth?: number;
  sidebarMixedWidth?: number;
  sidebarMixedCollapsed?: boolean;
  sideCollapseWidth?: number;
  navigationAccordion?: boolean;
  navigationStyleType?: 'plain' | 'rounded';
  sidebarAutoActivateChild?: boolean;
  contentInert?: boolean;
  contentCompact?: ContentCompactType;
  contentCompactWidth?: number;
  contentPadding?: number;
  contentPaddingBottom?: number;
  contentPaddingLeft?: number;
  contentPaddingRight?: number;
  contentPaddingTop?: number;
  transitionEnable?: boolean;
  transitionLoading?: boolean;
  transitionName?: TransitionPresetType;
  tabbarEnable?: boolean;
  tabbarDraggable?: boolean;
  tabbarHeight?: number;
  tabbarKeepAlive?: boolean;
  tabbarMaxCount?: number;
  tabbarMiddleClickToClose?: boolean;
  tabbarPersist?: boolean;
  tabbarShowIcon?: boolean;
  tabbarShowMaximize?: boolean;
  tabbarShowMore?: boolean;
  tabbarShowRefresh?: boolean;
  tabbarStyleType?: 'brisk' | 'card' | 'chrome' | 'plain';
  tabbarVisitHistory?: boolean;
  tabbarWheelable?: boolean;
  footerEnable?: boolean;
  footerFixed?: boolean;
  footerHeight?: number;
  /** 结构化页脚版权信息；提供时页脚渲染公司链接与备案号，否则回退 ``footerText``。 */
  footerCopyright?: FooterCopyright | null;
  footerText?: string;
}

export interface QinLayoutEmits {
  menuSelect: [menu: FrameworkMenu];
  'update:sidebarCollapsed': [collapsed: boolean];
  'update:sidebarExtraCollapsed': [collapsed: boolean];
  'update:sidebarExtraFixed': [fixed: boolean];
  'update:sidebarMixedCollapsed': [collapsed: boolean];
  'update:sidebarWidth': [width: number];
}

/** `defineEmits` 与布局组合函数共用的类型安全事件调用器。 */
export type QinLayoutEmit = <Event extends keyof QinLayoutEmits>(
  event: Event,
  ...args: QinLayoutEmits[Event]
) => void;
