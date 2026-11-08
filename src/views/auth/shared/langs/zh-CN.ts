import type { LocaleMessages } from '@/locales/typing';

export default {
  auth: {
    account: '账号',
    accountPlaceholder: '请输入用户名或邮箱',
    authentication: '身份认证',
    backToLogin: '返回登录',
    brandDescription:
      '统一的工作入口、清晰的操作体验，让团队更专注于真正重要的业务。',
    brandEyebrow: '现代化中后台基础框架',
    brandHighlight: '让管理更简单',
    brandTitle: '专注业务，',
    captcha: '验证码',
    captchaPlaceholder: '请输入验证码',
    captchaRefresh: '点击刷新验证码',
    createAccount: '创建账号',
    error: {
      invalidResponse: '登录接口返回的数据结构不正确',
      network: '无法连接登录服务，请检查网络后重试',
      requestFailed: '登录请求失败（{status}）',
      timeout: '登录请求超时，请稍后重试',
    },
    failed: '登录失败，请稍后重试',
    hidePassword: '隐藏密码',
    layout: '登录页布局',
    layoutCenter: '居中',
    layoutLeft: '居左',
    layoutRight: '居右',
    login: '登录',
    password: '密码',
    passwordPlaceholder: '请输入密码',
    reliable: '稳定可靠',
    secure: '企业级安全',
    showPassword: '显示密码',
    themeColor: '主题颜色',
  },
} satisfies LocaleMessages;
