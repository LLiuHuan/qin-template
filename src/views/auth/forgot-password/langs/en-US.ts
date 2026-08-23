import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: {
    forgotPassword: 'Forgot password',
  },
  auth: {
    forgotDescription:
      'Enter your account or email and we will send reset instructions to your verified contact.',
    forgotTitle: 'Reset your password',
    passwordHelp: 'Account security',
    resetAccountRequired: 'Enter your account or email',
    resetSubmitted:
      'If the account exists, reset instructions will be sent to its verified contact.',
    sendReset: 'Send reset instructions',
    sending: 'Sending…',
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;
