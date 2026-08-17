/**
 * 内容紧凑模式。
 */
const ContentCompactOptions = {
  Compact: 'compact',
  Wide: 'wide',
} as const;

/**
 * 内容区域布局配置。
 */
const ContentDefaults = {
  /** 是否开启内容紧凑模式 */
  compact: ContentCompactOptions.Wide as ContentCompactType,
  /** 内容紧凑宽度 */
  compactWidth: 1200,
  /** 内容内边距 */
  padding: 16,
  /** 内容底部内边距 */
  paddingBottom: 16,
  /** 内容左侧内边距 */
  paddingLeft: 16,
  /** 内容右侧内边距 */
  paddingRight: 16,
  /** 内容顶部内边距 */
  paddingTop: 16,
};

type ContentCompactType =
  (typeof ContentCompactOptions)[keyof typeof ContentCompactOptions];
type ContentType = typeof ContentDefaults;

export { ContentCompactOptions, ContentDefaults };
export type { ContentType, ContentCompactType };
