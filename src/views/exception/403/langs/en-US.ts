import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: { forbidden: 'Access denied' },
  exception: {
    backHome: 'Back to home',
    forbiddenAccessFailedHint:
      'Failed to load access permissions. Try signing in again.',
    forbiddenDescription:
      'Your current account does not have permission to access this page.',
    forbiddenPermissionHint:
      'Switch to an account with access, or ask the administrator to grant permission.',
    forbiddenTitle: 'Access denied',
    logout: 'Sign out',
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;
