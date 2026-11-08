import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  auth: {
    account: 'Account',
    accountPlaceholder: 'Enter your username or email',
    authentication: 'Authentication',
    backToLogin: 'Back to sign in',
    brandDescription:
      'A unified workspace and a clear experience, so your team can focus on the work that matters.',
    brandEyebrow: 'Modern admin application foundation',
    brandHighlight: 'Make management simpler',
    brandTitle: 'Focus on your business.',
    captcha: 'Verification code',
    captchaPlaceholder: 'Enter the verification code',
    captchaRefresh: 'Click to refresh the verification code',
    createAccount: 'Create account',
    error: {
      invalidResponse: 'The login service returned an invalid response',
      network:
        'Unable to reach the login service. Check your connection and try again.',
      requestFailed: 'Login request failed ({status})',
      timeout: 'The login request timed out. Please try again.',
    },
    failed: 'Sign-in failed. Please try again later.',
    hidePassword: 'Hide password',
    layout: 'Sign-in layout',
    layoutCenter: 'Center',
    layoutLeft: 'Left',
    layoutRight: 'Right',
    login: 'Sign in',
    password: 'Password',
    passwordPlaceholder: 'Enter your password',
    reliable: 'Stable and reliable',
    secure: 'Enterprise security',
    showPassword: 'Show password',
    themeColor: 'Theme color',
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;
