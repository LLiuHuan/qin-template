type NavigatorWithUserAgentData = Navigator & {
  userAgentData?: { platform?: string };
};

/**
 * 返回当前浏览器适合展示的快捷键修饰符。
 *
 * Chromium 优先使用 UA Client Hints；Safari、Firefox 和旧版 Chromium
 * 回退到 platform/userAgent。iPad 外接键盘同样使用 Command/Option 标识。
 */
export function getShortcutModifierLabels(): {
  alternate: 'Alt' | '⌥';
  primary: 'Ctrl' | '⌘';
} {
  if (typeof navigator === 'undefined') {
    return { alternate: 'Alt', primary: 'Ctrl' };
  }

  const browserNavigator = navigator as NavigatorWithUserAgentData;
  const platform =
    browserNavigator.userAgentData?.platform ||
    browserNavigator.platform ||
    browserNavigator.userAgent;
  const isApplePlatform = /mac|iphone|ipad|ipod/iu.test(platform);

  return isApplePlatform
    ? { alternate: '⌥', primary: '⌘' }
    : { alternate: 'Alt', primary: 'Ctrl' };
}
