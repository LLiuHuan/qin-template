const TransitionPresets = {
  Fade: 'fade',
  FadeDown: 'fade-down',
  FadeScale: 'fade-scale',
  FadeSlide: 'fade-slide',
} as const;

/** 页面切换动画配置。 */
const TransitionDefaults = {
  enable: true,
  loading: true,
  name: TransitionPresets.FadeSlide as TransitionPresetType,
  progress: true,
};

type TransitionPresetType =
  (typeof TransitionPresets)[keyof typeof TransitionPresets];
type TransitionType = typeof TransitionDefaults;

export { TransitionDefaults, TransitionPresets };
export type { TransitionPresetType, TransitionType };
