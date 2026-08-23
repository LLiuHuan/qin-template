import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  page: {
    currentRoute: 'Current route',
    pageStatus: 'Page status',
    placeholderDescription:
      'The {title} page has its own route and is ready for business features.',
    ready: 'Page ready',
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;
