import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: {
    login: 'Sign in',
  },
  auth: {
    captchaRetry: 'Refresh captcha',
    captchaUnavailable: 'Failed to load the captcha. Refresh and try again.',
    captchaRequired: 'Enter the verification code',
    description: 'Enter your account details to sign in.',
    forgotPassword: 'Forgot password?',
    loggingIn: 'Signing in…',
    mobileLogin: 'Mobile sign in',
    noAccount: "Don't have an account?",
    otherLogin: 'Other sign-in methods',
    qrcodeLogin: 'QR code sign in',
    remember: 'Keep me signed in',
    required: 'Enter your account and password',
    socialGithub: 'Sign in with GitHub',
    socialGoogle: 'Sign in with Google',
    socialQq: 'Sign in with QQ',
    socialWechat: 'Sign in with WeChat',
    welcome: 'Welcome back 👋🏻',
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;
