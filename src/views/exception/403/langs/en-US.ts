import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: { forbidden: 'Access denied' },
  exception: {
    backLogin: 'Back to sign in',
    forbiddenDescription:
      'Your current account does not have permission to access this page.',
    forbiddenTitle: 'Access denied',
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;
