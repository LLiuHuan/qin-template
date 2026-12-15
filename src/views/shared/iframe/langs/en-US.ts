import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: { iframeExample: 'Iframe example' },
  iframe: {
    invalidSource: 'The iframe URL is invalid or unsupported',
    loadError: 'The embedded page failed to load or timed out',
    loading: 'Loading embedded page',
    openExternally: 'Open in new window',
    reload: 'Reload',
    title: 'Embedded page',
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;
