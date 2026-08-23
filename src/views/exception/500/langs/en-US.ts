import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: { serverError: 'Service unavailable' },
  exception: {
    retry: 'Try again',
    serverErrorDescription:
      'User or menu data cannot be loaded right now. Please try again later.',
    serverErrorTitle: 'Service temporarily unavailable',
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;
