import type { AppPreferenceType } from './app';
import type { VisualAccessibilityPreferenceType } from './accessibility';
import type { ContentType } from './content';
import type { FooterType } from './footer';
import type { HeaderType } from './header';
import type { LayoutType } from './layout';
import type { NavigationType } from './navigation';
import type { ShortcutType } from './shortcut';
import type { SidebarType } from './sidebar';
import type { ThemeType } from './theme';
import type { TransitionType } from './transition';
import type {
  BreadcrumbType,
  CopyrightType,
  TabbarType,
  WidgetType,
} from './workspace';

import { AppDefaults } from './app';
import { VisualAccessibilityPreferenceDefaults } from './accessibility';
import { ContentDefaults } from './content';
import { FooterDefaults } from './footer';
import { HeaderDefaults } from './header';
import { LayoutDefaults } from './layout';
import { NavigationDefaults } from './navigation';
import { ShortcutDefaults } from './shortcut';
import { SidebarDefaults } from './sidebar';
import { ThemeDefaults } from './theme';
import { TransitionDefaults } from './transition';
import {
  BreadcrumbDefaults,
  CopyrightDefaults,
  TabbarDefaults,
  WidgetDefaults,
} from './workspace';

/**
 * 完整偏好设置默认值，是 Store 重置和初始化的唯一数据源。
 */
const PreferenceDefaults = {
  app: AppDefaults,
  accessibility: VisualAccessibilityPreferenceDefaults,
  breadcrumb: BreadcrumbDefaults,
  content: ContentDefaults,
  copyright: CopyrightDefaults,
  footer: FooterDefaults,
  header: HeaderDefaults,
  layout: LayoutDefaults,
  navigation: NavigationDefaults,
  shortcutKeys: ShortcutDefaults,
  sidebar: SidebarDefaults,
  theme: ThemeDefaults,
  tabbar: TabbarDefaults,
  transition: TransitionDefaults,
  widget: WidgetDefaults,
} satisfies PreferenceType;

interface PreferenceType {
  app: AppPreferenceType;
  accessibility: VisualAccessibilityPreferenceType;
  breadcrumb: BreadcrumbType;
  content: ContentType;
  copyright: CopyrightType;
  footer: FooterType;
  header: HeaderType;
  layout: LayoutType;
  navigation: NavigationType;
  shortcutKeys: ShortcutType;
  sidebar: SidebarType;
  theme: ThemeType;
  tabbar: TabbarType;
  transition: TransitionType;
  widget: WidgetType;
}

type PreferencesKeysType = keyof PreferenceType;

export { PreferenceDefaults };

export type { PreferenceType, PreferencesKeysType };
