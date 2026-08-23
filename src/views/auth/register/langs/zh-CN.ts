import type { LocaleMessages } from '@/locales/typing';

export default {
  route: {
    register: '创建账号',
  },
  auth: {
    confirmPassword: '确认密码',
    confirmPasswordPlaceholder: '请再次输入密码',
    creating: '创建中…',
    hasAccount: '已经有账号？',
    joinUs: '创建新账号',
    passwordMismatch: '两次输入的密码不一致',
    registerDescription: '填写账号信息，创建你的管理后台账号。',
    registerRequired: '请完整填写账号和密码',
    registerTitle: '创建账号',
  },
} satisfies LocaleMessages;
