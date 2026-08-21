const TransitionPresets = {
  Fade: 'fade',
  FadeDown: 'fade-down',
  FadeSlide: 'fade-slide',
  FadeUp: 'fade-up',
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

function isTransitionPreset(value: unknown): value is TransitionPresetType {
  return Object.values(TransitionPresets).includes(
    value as TransitionPresetType,
  );
}

export { isTransitionPreset, TransitionDefaults, TransitionPresets };
export type { TransitionPresetType, TransitionType };
