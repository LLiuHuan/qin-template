import type { LocaleMessages } from '@/locales/typing';

export default {
  route: {
    login: '登录',
  },
  auth: {
    captchaRetry: '刷新验证码',
    captchaUnavailable: '验证码加载失败，请刷新后重试',
    captchaRequired: '请输入验证码',
    description: '请输入你的账号信息登录。',
    forgotPassword: '忘记密码？',
    loggingIn: '登录中…',
    mobileLogin: '手机号登录',
    noAccount: '还没有账号？',
    otherLogin: '其他登录方式',
    qrcodeLogin: '扫码登录',
    remember: '保持登录状态',
    required: '请输入账号和密码',
    socialGithub: '使用 GitHub 登录',
    socialGoogle: '使用 Google 登录',
    socialQq: '使用 QQ 登录',
    socialWechat: '使用微信登录',
    welcome: '欢迎回来 👋🏻',
  },
} satisfies LocaleMessages;
