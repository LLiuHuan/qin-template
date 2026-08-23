import type { LocaleMessages } from '@/locales/typing';

export default {
  route: {
    forgotPassword: '忘记密码',
  },
  auth: {
    forgotDescription: '输入账号或邮箱，我们会向已验证的联系方式发送重置说明。',
    forgotTitle: '找回密码',
    passwordHelp: '账号安全',
    resetAccountRequired: '请输入账号或邮箱',
    resetSubmitted: '如果该账号存在，密码重置说明将发送到已验证的联系方式。',
    sendReset: '发送重置说明',
    sending: '发送中…',
  },
} satisfies LocaleMessages;
