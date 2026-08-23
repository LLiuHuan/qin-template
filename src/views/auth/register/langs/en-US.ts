import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: {
    register: 'Create account',
  },
  auth: {
    confirmPassword: 'Confirm password',
    confirmPasswordPlaceholder: 'Enter your password again',
    creating: 'Creating…',
    hasAccount: 'Already have an account?',
    joinUs: 'Create a new account',
    passwordMismatch: 'The passwords do not match',
    registerDescription: 'Enter your details to create an admin account.',
    registerRequired: 'Enter an account and both password fields',
    registerTitle: 'Create account',
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;
